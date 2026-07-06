-- Multi-account LinkedIn support.
--
-- Previously each user could connect exactly one account per platform (a UNIQUE
-- (user_id, platform) constraint). Pro users can now connect up to three LinkedIn
-- accounts; the per-plan cap (Free = 1, Pro = 3) is enforced in application code
-- at connect time (see linkedin/callback.ts). Here we relax the DB constraint and
-- give posts/loops an optional reference to the account they publish from.

-- 1) Drop the old one-account-per-platform constraint.
ALTER TABLE public.social_accounts
  DROP CONSTRAINT IF EXISTS social_accounts_user_id_platform_key;

-- 2) Prevent connecting the SAME LinkedIn identity twice, while allowing several
--    distinct accounts per user. NULL platform_user_id (legacy stubs) are treated
--    as distinct by Postgres, so this doesn't block them.
CREATE UNIQUE INDEX IF NOT EXISTS social_accounts_user_platform_account_key
  ON public.social_accounts (user_id, platform, platform_user_id);

-- Speed up "list a user's accounts".
CREATE INDEX IF NOT EXISTS social_accounts_user_platform_idx
  ON public.social_accounts (user_id, platform);

-- 3) Tie a post to the account it should publish from. NULL = fall back to the
--    user's primary (most recently connected) account at publish time.
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS social_account_id UUID
    REFERENCES public.social_accounts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS posts_social_account_idx
  ON public.posts (social_account_id);

-- 4) Same for auto-loops, so a loop's generated posts inherit its target account.
ALTER TABLE public.post_loops
  ADD COLUMN IF NOT EXISTS social_account_id UUID
    REFERENCES public.social_accounts(id) ON DELETE SET NULL;
