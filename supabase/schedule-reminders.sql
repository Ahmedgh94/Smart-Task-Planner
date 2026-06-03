-- Run this after deploying the `send-due-reminders` Edge Function and setting Vault secrets.
-- Required Vault secrets:
--   project_url: https://your-project-ref.supabase.co
--   service_role_key: your Supabase service role key
-- Optional request header secret:
--   reminder_cron_secret: same value as REMINDER_CRON_SECRET

create extension if not exists pg_cron;
create extension if not exists pg_net;
create extension if not exists supabase_vault with schema vault;

select cron.unschedule(jobid)
from cron.job
where jobname = 'send-due-reminders-every-5-minutes';

select cron.schedule(
  'send-due-reminders-every-5-minutes',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
      || '/functions/v1/send-due-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key'
      ),
      'x-cron-secret', coalesce((
        select decrypted_secret from vault.decrypted_secrets where name = 'reminder_cron_secret'
      ), '')
    ),
    body := '{"source":"pg_cron"}'::jsonb
  ) as request_id;
  $$
);
