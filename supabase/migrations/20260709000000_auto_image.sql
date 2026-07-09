-- "Generate an image with AI" opt-in for auto-written posts.
-- When true, the publish pass generates an AI image alongside the AI-written
-- text (using the free multi-provider image gateway) and attaches it to the post.
--   posts.auto_image      — set on a single scheduled auto-write post
--   post_loops.auto_image — set on a loop; copied onto every post the loop emits

alter table public.posts add column if not exists auto_image boolean not null default false;
alter table public.post_loops add column if not exists auto_image boolean not null default false;
