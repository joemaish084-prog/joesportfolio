# JM Hub PWA release checklist

The Hub uses the existing Vite site, Supabase Auth, and Hub roles. The PWA installs from `/hub` on its current origin. Local and preview installations have their own service worker and push subscriptions.

## Preview setup

1. Use an isolated Supabase project or branch with synthetic Hub data and test users. Confirm the project ref explicitly before any migration or function deployment. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_SUPABASE_PROJECT_ID` for the Vercel preview and allow its auth redirect URLs. Review the preview build for the correct project ref.
2. Apply `20261216000000_hub_push.sql` after the existing Hub, team, Google Calendar, and finance migrations. Deploy `hub-push-settings` and `hub-push-dispatch` using `--project-ref` for the chosen environment.
3. Generate a VAPID key pair for the environment. Set `HUB_VAPID_PUBLIC_KEY`, `HUB_VAPID_PRIVATE_KEY`, `HUB_VAPID_SUBJECT` (a `mailto:` contact URI), and a random `HUB_PUSH_DISPATCH_SECRET` of at least 32 characters in the Edge Function environment. Store the matching dispatch secret and project URL in Vault as `hub_push_dispatch_secret` and `hub_push_project_url`. Use the Supabase secrets and Vault interfaces and keep values out of repository files and shell output.
4. Confirm the preview Google OAuth callback, Calendar connection table, and refresh flow with a test calendar. Meeting pushes use the recipient’s connected primary calendar and current Calendar access.
5. Deploy a protected Vercel preview. Log in as an admin, an editor with limited sections, and an assigned-task contributor. Check authentication and MFA, task creation and reassignment, client forms, finance access, payment retry, online recovery, sign-out and account switching, and installed app update. Confirm the site and client portal have no Hub install prompt.
6. On iOS Safari, Android Chrome, and desktop, check Hub routes at narrow and wide viewports. Install on iOS via Add to Home Screen, launch into the app window, and test the notification permission button and alert delivery while the app is backgrounded. Repeat install and delivery on Android and desktop. Test portrait, landscape, the software keyboard, safe areas, and navigation from an alert.

## Delivery schedule

Run in the selected environment after confirming `pg_cron`, `pg_net`, and Vault are enabled. Verify from `cron.job_run_details` and Edge Function logs that the job runs and alerts arrive. Reserve production job activation for the approved release.

```sql
select cron.schedule('jm-hub-push', '* * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'hub_push_project_url')
      || '/functions/v1/hub-push-dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'hub_push_dispatch_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$job$);
```

Task and invoice reminders are deduplicated by device, record, due date and category. New assignments are eligible on the next sweep. Meetings enter the window 15 minutes before the start. The daily briefing links to My Day from 08:00 to 10:00 Nairobi time. Every category starts disabled. Pushes contain generic copy and identifiers used only for deduplication. If a provider explicitly rate-limits a send, the next sweep can retry. The dispatcher retains the attempt on ambiguous delivery failures to limit duplicate alerts.

## Production and rollback

Obtain approval after preview verification. Check the canonical domain and Supabase project ref, migration history, backups, and the matching deployment commit. Apply the additive migration and deploy the Edge Functions before releasing the Hub assets. Verify install, authorisation, and the dispatch job against a controlled account before enabling wider use.

For a push incident, run `select cron.unschedule('jm-hub-push');` and revoke the dispatch secret. For a UI incident, roll back the Vercel deployment and verify the service worker receives the restored build. Before any schema rollback, export notification preferences and device registrations if they need to be preserved. Use the paired rollback SQL to remove the push schema. Hub records are independent of the push schema.
