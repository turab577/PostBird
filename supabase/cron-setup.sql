-- Automated scheduled-publish trigger via Supabase pg_cron + pg_net.
-- Runs every minute INSIDE your Supabase project and POSTs the deployed
-- publish-due hook, which publishes any posts whose scheduled_at has passed.
-- This is plan-independent (no Vercel Pro needed) and needs no external service.
--
-- ONE-TIME SETUP — paste into Supabase Dashboard → SQL Editor → Run.
-- Replace the two ALL-CAPS placeholders first.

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
      url     := 'https://YOUR-APP.vercel.app/api/public/hooks/publish-due',
      headers := jsonb_build_object(
                   'Content-Type', 'application/json',
                   'Authorization', 'Bearer YOUR_CRON_SECRET'
                 ),
      body    := '{}'::jsonb
    );
  $$
);

-- Inspect / manage:
--   select * from cron.job;                       -- list jobs
--   select * from cron.job_run_details             -- recent runs
--     order by start_time desc limit 20;
--   select cron.unschedule('publish-due-every-minute');  -- stop it
