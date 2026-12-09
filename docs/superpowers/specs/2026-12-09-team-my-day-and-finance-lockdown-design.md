# Team "My Day" screen and admin-only Finance

Status: draft for approval, 2026-12-09. Nothing built yet.

## Intent

The owner assigns work to team members from Hub → Team and does not want them
to see the business's finances. Team members should also get their own home
screen, a personal "My Day", instead of landing on a bare task board or on the
business overview.

## Goals

1. **Finance is admin-only.** Invoices, payments, expenses, business funds,
   business settings and every money figure derived from them are readable and
   writable by admins only. This is enforced in the database, not just hidden in
   the UI.
2. **No existing member keeps finance access by accident.** Editors saved as
   "All work sections" or ticked for Finance lose it when the migration applies.
3. **My Day** at `/hub/my-day`: each signed-in team member sees their own
   assigned tasks, their deadlines and the team's wins. It is the landing page
   for everyone except admins; admins get it as a nav item.

## Non-goals

- No change to Clients, Pipeline, Documents, Reports, Onboarding or Calendar
  section rules.
- No new task fields, no calendar events on My Day, no notifications.
- Contributors cannot log, edit or delete wins from My Day.
- No redesign of the admin Overview. It stays as it is, admin-only.

## Anti-goals (failure even if it technically works)

- A non-admin can still reach a finance figure through a side route: the
  Overview, a client "Dashboard" tab, the achievements totals, monthly targets,
  the client directory function, or a direct API/RPC call.
- Hiding Finance in the UI while the database still allows the read.
- My Day showing another person's tasks to a contributor.

## Constraints

- Follow the project rules in `AGENTS.md`: new timestamped migration with a
  paired `.rollback.sql`, preserve row-level security, extend `tests/db`,
  verify allowed and denied access.
- Use existing queries, `TaskSheet`, `dueState`, win components and `@/` aliases.
  Stay within Hub styling.
- The Hub's business timezone is `Africa/Nairobi`; "today" and "this week" on
  My Day use it.

## Approaches considered

1. **New `/hub/my-day` page built from existing queries. (Chosen.)**
   Smallest change; reuses the row-level rules that already protect tasks;
   admins get the same screen for their own assigned work.
2. Make `/hub` role-aware (admin sees business overview, others My Day at the
   same URL). Simpler routing, but admins lose a personal day view and the page
   becomes two products in one file.
3. A single database function returning the whole day. Tight control and one
   network call, but a second copy of access rules to keep in sync with the
   tables.

## Design

### 1. Finance lockdown (database)

New migration `supabase/migrations/20261209000000_hub_finance_admin_only.sql`
with a `.rollback.sql`.

- Redefine `hub_has_section(_section)` so that `'finance'` is true only for
  `is_hub_admin()`. Editors and contributors never match it. This one change
  closes every policy that already calls `hub_has_section('finance')`:
  `invoices`, `payments`, `expenses`, the restrictive `hub_settings` read, the
  finance metrics in `hub_achievement_totals` and
  `hub_monthly_achievement_progress`, targets for the `finance` metric, and the
  finance clause in `hub_client_directory`.
- Remove `'finance'` from the allowed `sections` values accepted by
  `hub_save_member`, and clean existing rows: for editors with
  `sections is null`, set `sections` to the explicit list of every other
  section; for editors with `finance` in `sections`, remove it. The `sections`
  check constraint is updated to exclude `finance`.
- Business Funds, Time and Website routes are already admin-only; leave them.

### 2. Finance lockdown (UI)

- `HUB_SECTIONS` loses the Finance entry, so the Team form no longer offers it.
  `ALL_HUB_SECTIONS` and `hasHubSection` follow. Update `ROLE_DESCRIPTION` and
  the "Allowed Hub sections" help text to say Finance is admin-only.
- `canOpenHubPath`: `/hub` (the business Overview) and `/hub/finance*` open for
  admins only. Remove the "editor with all sections" special case.
- `ClientDetailPage`: the "Dashboard" tab is currently shown to
  `profile.sections == null`. Builder to confirm what it contains; if it shows
  invoices, payments or fees, restrict it to admins.
- Achievements page: the "Payments recorded" milestone and the finance monthly
  target are admin-only (they disappear automatically once the database stops
  returning them; verify the UI handles the missing metric).

### 3. My Day

- Route `my-day` in `HubApp.tsx`, lazy-loaded, allowed for contributors, editors
  and admins (`HubOnly allowContributor`). `canOpenHubPath` allows `/hub/my-day`
  for any signed-in Hub profile.
- Landing: `home` becomes `/hub/my-day` for contributors and editors, `/hub` for
  admins, `/hub/crm` for CRM-only users (unchanged).
- Navigation: "My Day" appears first in the sidebar and mobile nav for everyone,
  including the contributor mobile nav.
- Page content, top to bottom:
  - Greeting with display name and today's date.
  - **Due now:** overdue and due-today tasks assigned to me, with status and
    checklist progress (reuse `dueState`).
  - **This week:** my tasks due in the next 7 days, grouped by day.
  - **In progress / up next:** my open tasks without an imminent date, by
    priority then position.
  - **Wins:** this month's count of my completed tasks and the latest team wins
    (title, credit, date), read-only, with a link to Achievements.
  - Empty states for each block ("Nothing due today").
- Tasks are filtered to `assigned_to = my user id`. Clicking a task opens the
  existing `TaskSheet`, so contributors keep their limited
  `hub_update_task_progress` access and editors keep full edit.
- "Deadlines" means the due dates on my assigned tasks. Calendar events are not
  included.

### 4. Wins readable by contributors

Today `hub_wins` select requires `hub_can_work()`, which excludes contributors,
even though the nav and `hub_has_section('achievements')` say they have
Achievements. Add a read-only select policy on `hub_wins` for active
contributors. Writes stay as they are. This goes in the same migration.

## Tests

Extend `tests/db` (PGlite harness):

- `hub-sections.test.ts`: an editor with all sections and an editor explicitly
  ticked for Finance both get zero rows from `invoices`, `payments`, `expenses`
  and `hub_settings`, and writes are rejected; an admin still has full access.
  `hub_save_member` rejects `finance` in `_sections`. The migration converts
  `sections is null` and finance-bearing rows as described, and its rollback
  does not widen anyone's access.
- `hub-achievements.test.ts` / `hub-achievement-targets.test.ts`: non-admins
  receive no `payments`/`finance` metric and cannot set a finance target.
- A contributor can read `hub_wins` and cannot insert, update or delete them,
  and still cannot read another person's task.
- `src/hub/lib/sections.test.ts`: `/hub` and `/hub/finance` closed to non-admins,
  `/hub/my-day` open to every Hub role, `home` routing per role.
- A component test for My Day grouping (overdue / today / this week / later) and
  empty states if the project's test setup supports it; otherwise cover the
  grouping logic as a pure function.

Verification before calling it done: `npm test`, `npm run lint`, `npm run build`,
plus a browser check at desktop and mobile widths as admin, editor and
contributor. The PGlite harness stubs Supabase, so the migration also needs
applying to a real project and re-checking with a real contributor login.

## Open for the owner

Client monthly fees (`clients.monthly_fee`) and lead estimated values
(`leads.estimated_value`) are money figures that sit inside the Clients and
Pipeline sections, so editors with those sections can still read them after this
change. Hiding them means splitting fees into an admin-only table and updating
about 15 files plus the client portal. This design leaves that out and treats it
as a separate follow-up. Until then, do not give Clients or Pipeline to anyone
who should not see fees.

## Left to the builder

Component layout and styling of My Day within Hub styles; exact copy;
file/component names; how to split the migration for a clean rollback; whether
the My Day grouping lives in a hook or a pure helper.

## Owner-visible calls (mine, not agreed)

- Wins on My Day are read-only for contributors.
- Admins also get My Day, reached from the nav.
- Finance is removed from the Team form instead of shown as a disabled option.
- Existing "all sections" editors are converted to an explicit list without
  Finance rather than left as "all".
