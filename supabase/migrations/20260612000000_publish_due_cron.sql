-- Always-on scheduled-publish trigger via pg_cron + pg_net.
-- Equivalent of supabase/cron-setup.sql, applied as a migration so it is
-- reproducible with `supabase db push`. Plan-independent — does not rely on
-- Vercel Cron (which only runs minute schedules on the Pro plan).
--
-- If you rotate CRON_SECRET or change the deploy URL, update the values below
-- (and the matching env var in Vercel) and re-run.

create extension if not exists pg_cron;
create extension if not exists pg_net;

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
