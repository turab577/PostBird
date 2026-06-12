-- Automated scheduled-publish trigger via Supabase pg_cron + pg_net.
-- Runs every minute INSIDE your Supabase project and POSTs the deployed
-- publish-due hook, which publishes any posts whose scheduled_at has passed.
--
-- WHY THIS EXISTS: Vercel Cron (vercel.json) only runs every-minute schedules
-- on the PRO plan. On Hobby/free it is silently ignored, so scheduled posts
-- never publish. pg_cron is plan-independent, always-on, and needs no Vercel
-- Pro and no locally-running script. This is the production trigger.
--
-- ONE-TIME SETUP — paste into Supabase Dashboard → SQL Editor → Run.
-- Values below are already filled in from .env (production URL + CRON_SECRET).
-- If you rotate CRON_SECRET or change the deploy URL, update both spots and
-- also set the same CRON_SECRET in Vercel → Project → Settings → Environment
-- Variables (so the deployed hook accepts the Bearer token).

-- 1) Enable the scheduler + outbound HTTP extensions.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 2) (Re)schedule the every-minute job. Unschedule first so re-running is safe.
do $$
begin
  perform cron.unschedule('publish-due-every-minute');
exception when others then
  null; -- job didn't exist yet
end $$;

select cron.schedule(
  'publish-due-every-minute',
  '* * * * *',
  $$
    select net.http_post(
      url     := 'https://post-bird-lemon.vercel.app/api/public/hooks/publish-due',
      headers := jsonb_build_object(
                   'Content-Type', 'application/json',
                   'Authorization', 'Bearer CronSecret - set a long random string here for security!'
                 ),
      body    := '{}'::jsonb
    );
  $$
);

-- Inspect / manage:
--   select * from cron.job;                       -- list jobs
--   select * from cron.job_run_details             -- recent runs (check for failures)
--     order by start_time desc limit 20;
--   select cron.unschedule('publish-due-every-minute');  -- stop it
