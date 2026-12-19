# JM Hub: Google Calendar and notifications — audit and plan

Date: 2026-12-16. Status: **draft, awaiting approval**. Nothing in this plan has been built or applied by its author.

## Goal

Automate agency scheduling, task reminders, team notifications and finance alerts inside JM Hub, with no new monthly cost.

Not included: client-portal notifications, email or SMS notifications, paid notification or automation services.

## Audit (2026-12-16)

### What already exists

| Area | State |
|---|---|
| PWA (install, offline page, update prompt) | Built, **uncommitted** on `design/finance-centre-polish`. The service worker has no push handling yet. |
| Calendar page | Month view, plus a week strip on Tasks. Create, edit and delete Google events. Tasks shown on due dates. No day view. |
| Google OAuth | Server-side, signed `state`, tokens in a table only the service role can read. Scope `calendar.events`, `primary` calendar only. |
| Production backend | `google-calendar` function is deployed, but the `google_calendar_connections` table and the `google-oauth-callback` function are **missing**, so connecting cannot work. |
| Sync model | Live pass-through: nothing is stored, so the server cannot schedule meeting reminders. |
| Time zone | Uses the browser's zone, not `Africa/Nairobi`. |
| Meetings and shoots | No table or event type for them. |
| Scheduler | `pg_cron`, `pg_net` and Vault are enabled. No jobs, no secrets yet. |
| Push and notification centre | None in production. A draft migration (`20261216000000_hub_push`) appeared in the working tree during this audit. |
| Roles | Admin, editor (with allowed sections), contributor (tasks and achievements). Finance is admin-only. 2 active team rows plus 1 original admin. |

### Infrastructure problems to fix first

1. `supabase/config.toml` names a different project from the one the site uses (`sttcbslohatvjezjgadc`). Every deploy command must pass `--project-ref`, or the file must be corrected.
2. Production's migration history lists only a fraction of the migrations whose tables exist. Do not run `supabase db push`; apply each new migration on its own.
3. The free plan has no automatic backups. Export the database before the first migration.
4. Vercel sets the Supabase variables for Production only, so preview builds have no backend.
5. `.env` holds a secret key named `VITE_SUPABASE_SECRET_KEY`. No source file reads it and Vercel does not have it, but the `VITE_` prefix means any future reference would ship it to browsers. Rename it.

### Free-tier limits

| Service | Limit that matters | Effect here |
|---|---|---|
| Supabase Free | 500 MB database (32 MB used), 5 GB egress, 500,000 function calls a month | Ample. Prune notification and cron logs. |
| Supabase Free | Projects pause after a week of inactivity; 2 active projects (both used) | No spare project for staging. |
| Edge Functions | 2 s CPU and 150 s per request | Send pushes in small batches. |
| Google Calendar API, Standard Tier | Never billed; 600 requests a minute per user | Ample. Stay on Standard; do not enrol in Scaled. |
| Google OAuth | In "Testing", refresh tokens expire after 7 days | Publish the app to "In production". Unverified apps show a warning screen and are capped at 100 users. |
| Web Push (Apple, Google, Mozilla) | Free. iPhone needs iOS 16.4+, the app on the Home Screen, and a tap to allow | Onboarding step in the Hub. |
| Vercel Hobby | Restricted to non-commercial use | This is a business site, so Vercel could act on it. Pro is paid; this plan does not require it. |

## Approaches

### Notification model

- **A. One notification table that feeds the bell, the history and push (chosen).** One record per person per event, with a unique key to stop duplicates.
- B. Work out what to send at send time (the draft migration). Smaller, but it keeps no history, so the bell and unread count need a second system anyway.
- C. A hosted push service. Rejected: sends agency data to a third party and adds a dependency with paid tiers.

### Scheduler

- **A. Supabase `pg_cron` + `pg_net` (chosen).** Already enabled, free, next to the data. Kenya has no daylight saving, so fixed UTC times are safe.
- B. Google Apps Script. A second codebase holding a secret, with less precise triggers.
- C. Vercel Cron. On Hobby it runs at most once a day.

### Agency calendar

- **A. One "JM Marketing" calendar, written by the Hub through the owner's Google account (recommended).** The Hub holds the schedule; teammates are added as guests so events show in their own Google Calendar. Each person may also connect their own account to see personal events, visible only to them. One writer means no duplicate copies.
- B. Every person connects and each gets copies. No dependence on one account, but more sync states and more ways to duplicate or drift.

## Design

### Calendar

- New `hub_events` table: meetings, content shoots and business events, with client, attendees, status and the Google event id.
- Task due dates go Hub → Google as all-day events. Invoice due dates stay out of the shared calendar, because everyone with access to it would see them.
- **No duplicates:** the Google event id is derived from the Hub row id, so a retried create fails harmlessly instead of adding a second event.
- **Two-way:** Hub changes are queued and pushed at once. Google changes are pulled every 5 minutes with a sync token (full resync if Google expires it). The newer edit wins; cancellations carry both ways.
- Events created directly in the JM Marketing calendar appear in the Hub.
- Scopes: add `calendar.app.created` (create the agency calendar) and `calendar.calendarlist.readonly` (choose one); keep `calendar.events`. Choosing an existing calendar or creating one happens at connect time.
- Encrypt refresh tokens with a key held in function secrets.
- UI: day, week and month views; **Settings → Integrations** (visible to anyone with Calendar access); default zone `Africa/Nairobi`.
- Later, optional: Google push channels for near-instant pull.

### Notifications

Tables: `hub_notifications` (history, unread, send queue), `hub_push_subscriptions` (one per device), `hub_push_deliveries` (one claim per notification per device), `hub_notification_preferences`.

Flow: a database trigger or scheduled SQL job inserts notifications → `pg_net` calls the `hub-push` function at once for new events → a one-minute sweep handles quiet-hour releases and retries, and calls the function only when something is waiting.

| Category | When (Nairobi) | Who | Lock-screen text |
|---|---|---|---|
| Task assigned | Immediately | Assignee | "New task for you" + title |
| Task due / overdue | 08:00 the day before and the day of; overdue once, then in the briefing | Assignee; admins for unassigned | Task title |
| Meeting / shoot | Lead time chosen by the user (default 1 day and 1 hour) | Attendees | Title and time |
| Invoice due / overdue | 3 days before, on the day, and once when overdue | Admins only | "A payment is due" (no client or amount) |
| Team activity | Immediately: task sent for review or completed, new client, win | People who may see that record, never the person who did it | Short description |
| Daily briefing | 08:00 | Each person, own items | "Your day is ready" |
| Weekly performance | Monday 08:00 | Admins | "Last week's summary is ready" |
| Monthly finance | 1st, 08:30 | Admins | "Your monthly summary is ready" |

- **Centre:** bell with unread count, history panel with category filters, mark one or all as read, device list, test button, installed-app badge where supported.
- **Preferences:** category switches, reminder lead times, quiet hours (default 21:00–07:00). Quiet hours delay the push; the item still appears in the bell.
- **Deep links:** each notification opens its task, client, event or invoice. Add the open-by-id links that are missing. Sign-in already returns you to the requested page.

### Security and reliability

- Row-level security: each person reads only their own notifications and changes only their read state. Subscriptions and tokens are service-role only.
- Access is rechecked **at send time**, so a removed or restricted team member stops receiving immediately.
- The VAPID private key and the cron shared secret never reach the browser.
- Devices: remove on sign-out; delete when the push service returns 404 or 410; re-register on app open; users can remove devices.
- Duplicates: unique key on (user, event) and on (notification, device).
- Retention: notifications 90 days; cron run logs 7 days.

## Delivery, in order

0. **Settle the working tree.** One author at a time, commit the PWA work, export the database.
1. **Make the existing calendar connect.** Google OAuth client published to production, secrets, apply `20261029000000`, deploy both functions. Proves OAuth before building on it.
2. **Notifications and push.** First a short test that the chosen push library runs on Supabase's Deno runtime, then the tables, bell, task-assigned push, and a real iPhone and Android check.
3. **Calendar upgrade.** `hub_events`, agency calendar, two-way sync, day/week views, Integrations settings.
4. **Scheduled work.** Reminders, briefing, summaries, preferences and quiet hours.

Each stage: database tests for allowed and denied access, unit tests for timing and dedupe rules, lint, build, and a phone and desktop check before production.

## Preview testing

Preferred: a **staging Supabase project** with its own secrets, Vercel preview variables scoped to the feature branch, and its callback URL added to the Google client. It needs a free project slot, which means pausing `joe-crm` if it is unused (two queries against it timed out, so its contents are unchecked).

Fallback: a local Supabase in Docker (Docker is installed; the Supabase CLI is not). It covers the database and functions, but phone push still needs a public HTTPS address.

Production rollout: export, migrate, deploy functions, set secrets, merge, then check the live domain points at the new build.

## Open decisions

1. Agency calendar model: A or B above.
2. May `joe-crm` be paused to free a staging slot?
