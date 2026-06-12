-- Safepay billing: track checkout sessions and tie subscriptions to Safepay.
--
-- Flow: createCheckout inserts a payment_sessions row (status 'pending') keyed by
-- the Safepay tracker token, redirects to hosted checkout. The webhook (or the
-- return verification) looks the row up by tracker, marks it 'paid', and upgrades
-- the user's subscription.

CREATE TABLE IF NOT EXISTS public.payment_sessions (
  tracker     TEXT PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan        public.subscription_plan NOT NULL,
  amount      NUMERIC NOT NULL,
  currency    TEXT NOT NULL DEFAULT 'PKR',
  status      TEXT NOT NULL DEFAULT 'pending', -- pending | paid | failed
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users read own payment sessions" ON public.payment_sessions;
CREATE POLICY "users read own payment sessions"
  ON public.payment_sessions FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users insert own payment sessions" ON public.payment_sessions;
CREATE POLICY "users insert own payment sessions"
  ON public.payment_sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS payment_sessions_user_idx
  ON public.payment_sessions (user_id);

-- Tie a subscription to its payment provider (alongside the legacy stripe_* cols).
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS provider TEXT,
  ADD COLUMN IF NOT EXISTS provider_tracker TEXT;
