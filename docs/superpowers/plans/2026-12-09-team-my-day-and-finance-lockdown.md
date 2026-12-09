# Team "My Day" and Admin-only Finance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Finance readable and writable by admins only, and give every non-admin team member a personal `/hub/my-day` landing page.

**Architecture:** One new Supabase migration redefines `hub_has_section` so `'finance'` is admin-only (closing every policy and RPC that already uses it), cleans existing member rows, and lets contributors read wins. The front end drops Finance from the section list, closes `/hub` and `/hub/finance*` to non-admins, and adds a My Day page built from existing task and win queries plus one pure grouping helper.

**Tech Stack:** React 18, TypeScript, Vite, TanStack Query, Tailwind/shadcn, Supabase (Postgres RLS), Vitest with PGlite (`tests/db`).

**Spec:** `docs/superpowers/specs/2026-12-09-team-my-day-and-finance-lockdown-design.md`

## Global Constraints

- New timestamped migration with a paired `.rollback.sql`; never edit already-deployed migrations (`AGENTS.md`).
- Preserve row-level security; verify allowed and denied access, including direct RPC calls. Do not rely on hidden UI.
- The Hub business timezone is `Africa/Nairobi`; "today" and "this month" on My Day use it.
- Finance is admin-only: invoices, payments, expenses, `hub_settings`, Business Funds, finance metrics and targets.
- Client monthly fees and lead estimated values are explicitly out of scope (follow-up).
- Use `@/` imports, existing Hub components (`TaskSheet`, `PageHeader`, `EmptyState`, `SkeletonBlock`, `Pill`) and Hub styling. No new dependencies; npm only.
- The working tree has an unrelated modified file, `supabase/functions/mcp/index.ts`. Never stage it. Stage files by explicit path.
- Do not apply migrations to a real Supabase project; that is the owner's call.

## Review Focus

1. An editor saved as "All work sections" (`sections is null`) before the migration must lose finance after it, and an admin must not (Task 1).
2. Admins and editors see all tasks through row-level security, so My Day must filter to the caller's own `assigned_to`; another person's task never appears (Task 3).
3. A task completed just after midnight in Nairobi on the 1st counts for the new month even though its UTC date is the previous month (Task 3).
4. Finance must not leak through side doors: `hub_achievement_totals`, `hub_monthly_achievement_progress`, `hub_set_achievement_target` and `hub_save_member` called directly (Task 1).
5. Rolling the migration back must never widen anyone's access (Task 1).

---

### Task 0: Branch and docs

**Files:**
- Add: `docs/superpowers/specs/2026-12-09-team-my-day-and-finance-lockdown-design.md`, `docs/superpowers/plans/2026-12-09-team-my-day-and-finance-lockdown.md`

- [ ] **Step 1:** `git switch -c feature/team-my-day-finance` from the current HEAD. The modified `supabase/functions/mcp/index.ts` carries over untouched.
- [ ] **Step 2:** Commit the two docs only: `git add docs/superpowers/specs/2026-12-09-team-my-day-and-finance-lockdown-design.md docs/superpowers/plans/2026-12-09-team-my-day-and-finance-lockdown.md`, message `docs: design and plan for team My Day and admin-only finance`.

---

### Task 1: Database lockdown, wins read access, tests

**Files:**
- Create: `supabase/migrations/20261209000000_hub_finance_admin_only.sql`, `supabase/migrations/20261209000000_hub_finance_admin_only.rollback.sql`
- Create: `tests/db/hub-finance-admin-only.test.ts`
- Modify: `tests/db/harness.ts` (apply the new migration; add `createDb(options?: { skip?: string[] })` so a test can stop before it)
- Modify (as the run demands): `tests/db/hub-sections.test.ts`, `tests/db/hub-achievements.test.ts`, `tests/db/hub-achievement-targets.test.ts`

**Interfaces:**
- Produces: `hub_has_section('finance')` is true only for `is_hub_admin()`; `hub_save_member(..., _sections text[])` rejects `'finance'` with `Invalid hub sections`; `hub_wins` is selectable by active contributors.

- [ ] **Step 1: Extend the harness.** `createDb(options: { skip?: string[] } = {})` skips any migration filename listed in `skip`; append `20261209000000_hub_finance_admin_only.sql` after the achievement-targets migration. Existing callers keep working with no arguments.

- [ ] **Step 2: Write `tests/db/hub-finance-admin-only.test.ts`** with these tests (each seeds users with `db.admin("insert into auth.users...")` and members with `db.as(db.owner, "select public.hub_save_member(...)")`, following `hub-sections.test.ts`):
  - `"denies every finance source to editors, including all-sections editors"`: for an editor saved with `_sections = null`, `select * from` `invoices`, `payments`, `expenses`, `hub_settings` each equal `[]`; inserting into `invoices` rejects `/row-level security/`; the owner still reads the seeded invoice.
  - `"rejects finance in saved sections"`: `hub_save_member(..., '{finance}')` and `'{tasks,finance}'` both reject `/Invalid hub sections/`.
  - `"converts existing members when the migration applies"`: build the db with `createDb({ skip: [FINANCE] })`, seed one editor with `sections null`, one with `{finance,tasks}`, one admin team row, one contributor; run `db.pg.exec(migration(FINANCE))`; assert the null editor now has exactly `tasks,clients,onboarding,pipeline,documents,reports,calendar,achievements`, the second has `{tasks}`, the admin and contributor rows are unchanged, and the admin still reads invoices.
  - `"keeps finance out of achievement functions"`: for the null-sections editor, `hub_achievement_totals()` has no `payments` metric; `hub_monthly_achievement_progress('2026-12-01')` has no `finance` metric; `hub_set_achievement_target('2026-12-01','finance',5)` rejects `/row-level security/` (or the function's own error); the owner's totals include `payments`.
  - `"lets contributors read wins but not change them"`: owner inserts a win; the contributor selects 1 row, insert rejects `/row-level security/`, `update ... returning id` and `delete ... returning id` return `[]`; the contributor reads no tasks that are not assigned to them.
  - `"rollback restores prior code without widening access"`: apply the rollback to a seeded db; the converted editor still reads `[]` from `invoices`, and `hub_save_member` accepts `'{finance}'` again only for admins.

- [ ] **Step 3: Run to confirm failure.** `npm test -- tests/db/hub-finance-admin-only.test.ts` → FAIL (migration file missing).

- [ ] **Step 4: Write the migration.** In one file, in this order:
  1. `update public.hub_team_members set sections = array_remove(sections, 'finance') where 'finance' = any(sections);`
  2. `update public.hub_team_members set sections = array['tasks','clients','onboarding','pipeline','documents','reports','calendar','achievements'] where sections is null and role = 'editor';`
  3. Replace constraint `hub_sections_valid` with the same check minus `'finance'` (drop then add, after the updates).
  4. `create or replace function public.hub_has_section(_section text)`: same body as in `20261208000000_hub_achievements.sql`, but a `case` returns `public.is_hub_admin()` when `_section = 'finance'`.
  5. `create or replace function public.hub_save_member(... _sections text[])`: same as the achievements version with `'finance'` removed from the allowed array.
  6. `create policy "Contributors read wins" on public.hub_wins for select to authenticated using (public.hub_my_access() ->> 'role' = 'contributor' and public.hub_has_section('achievements'));`
  Keep the `revoke`/`grant` statements the replaced functions already have.

- [ ] **Step 5: Write the rollback.** Drop the policy; restore `hub_has_section`, `hub_save_member` and `hub_sections_valid` (with `finance`) to their `20261208000000` definitions. Add a comment: converted member sections are intentionally left as-is so rollback never widens access.

- [ ] **Step 6: Run the new tests.** `npm test -- tests/db/hub-finance-admin-only.test.ts` → PASS.

- [ ] **Step 7: Fix older tests.** `npm test -- tests/db` and update only assertions that assumed a non-admin could hold finance (the "changes access immediately" test in `hub-sections.test.ts` saves `["finance"]`; replace its finance steps with a denial assertion; check `hub-achievements*.test.ts` for `payments`/`finance` metrics for editors). Whole `tests/db` suite → PASS.

- [ ] **Step 8: Commit.** `git add supabase/migrations/20261209000000_hub_finance_admin_only.sql supabase/migrations/20261209000000_hub_finance_admin_only.rollback.sql tests/db`, message `feat(hub): make finance admin-only and let contributors read wins`.

---

### Task 2: Front-end access rules

**Files:**
- Modify: `src/hub/lib/sections.ts`, `src/hub/lib/sections.test.ts`, `src/hub/auth/HubAuthProvider.tsx` (`home`), `src/hub/pages/ClientDetailPage.tsx` (tab filter, ~line 285), `src/hub/components/settings/TeamSettings.tsx` (copy)

**Interfaces:**
- Produces: `HUB_SECTIONS` without `finance` (so `HubSection` has no `"finance"`); `canOpenHubPath(profile, admin, crm, "/hub/my-day")` is true for any non-null profile; `home` is `/hub/my-day` for any non-admin profile, `/hub` for admins, `/hub/crm` for CRM-only users.

- [ ] **Step 1: Update `src/hub/lib/sections.test.ts` first.** Change the assertions to:
  - `/hub` and `/hub/finance` are `false` for an editor with `sections: null`, `true` for admin.
  - `/hub/my-day` is `true` for editor, null-sections editor and contributor, `false` for `null` profile.
  - The "preserves existing full editors" test keeps the CRM membership assertions but no longer expects `/hub` or `/hub/finance` to open.
  Run `npm test -- src/hub/lib/sections.test.ts` → FAIL.

- [ ] **Step 2: Implement in `sections.ts`.** Remove the `finance` entry from `HUB_SECTIONS`; in `canOpenHubPath`, after the admin shortcut, return `!!profile` for `/hub/my-day` and `false` for `/hub`. Delete the "editor with all sections" branch.

- [ ] **Step 3: Fix the compile fallout.** `grep -rn '"finance"' src/hub` and resolve each: the finance tab in `ClientDetailPage` becomes `status === "admin"`; the Dashboard tab (renders `ClientPortal`, which shows fees and invoices) becomes `status === "admin"` (drop the `profile?.sections == null` clause). Run `npx tsc --noEmit -p tsconfig.app.json` (or the project's typecheck script) → no errors.

- [ ] **Step 4: Update `home` in `HubAuthProvider.tsx`:** crm → `/hub/crm`; admin → `/hub`; any other profile → `/hub/my-day`; otherwise crm membership → `/hub/crm`, else `/hub/settings`.

- [ ] **Step 5: Update `TeamSettings.tsx` copy:** the admin role description keeps "business funds"; the editor description and the "Allowed Hub sections" help text say Finance is admin-only; the editor summary line `member.sections == null ? "All work sections"` stays but is now accurate for legacy rows.

- [ ] **Step 6: Run** `npm test -- src/hub/lib/sections.test.ts` → PASS, and `npm run lint`.

- [ ] **Step 7: Commit.** `git add src/hub/lib/sections.ts src/hub/lib/sections.test.ts src/hub/auth/HubAuthProvider.tsx src/hub/pages/ClientDetailPage.tsx src/hub/components/settings/TeamSettings.tsx`, message `feat(hub): close finance and overview to non-admins`.

---

### Task 3: My Day grouping helper

**Files:**
- Create: `src/hub/lib/my-day.ts`, `src/hub/lib/my-day.test.ts`

**Interfaces:**
- Produces:
  - `hubToday(now?: Date): string`, Nairobi date as `yyyy-MM-dd`.
  - `hubDateOf(iso: string): string`, Nairobi date of a timestamp.
  - `type MyDay = { dueNow: Task[]; thisWeek: { date: string; tasks: Task[] }[]; upNext: Task[]; doneThisMonth: number }`
  - `groupMyDay(tasks: Task[], userId: string, today: string): MyDay`
- Consumes: `Task`, `TASK_PRIORITIES` from `src/hub/lib/types.ts`.

- [ ] **Step 1: Write `my-day.test.ts`** with these tests (small `task()` factory with defaults; `today = "2026-12-09"`):
  - `"only includes tasks assigned to the user"`: another person's task and an unassigned task never appear in any group or the count.
  - `"puts overdue and due-today tasks in dueNow, oldest first"`.
  - `"groups the next seven days by date, tomorrow through today+7"`: `2026-12-16` is in `thisWeek`, `2026-12-17` is in `upNext`.
  - `"upNext holds undated and later tasks ordered by priority then position"`.
  - `"excludes done and archived tasks from the lists"`.
  - `"counts done tasks completed this month in Nairobi time"`: `completed_at: "2026-11-30T21:30:00Z"` counts toward December (it is 1 Dec in Nairobi); `"2026-11-30T20:59:59Z"` does not; a done task completed in an earlier month does not.
  - `"returns empty groups for no tasks"`.
  - `hubToday(new Date("2026-12-08T21:30:00Z"))` returns `"2026-12-09"`.
  Run `npm test -- src/hub/lib/my-day.test.ts` → FAIL.

- [ ] **Step 2: Implement `my-day.ts`.** Use `Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" })` for date parts; add days to `yyyy-MM-dd` strings via `Date.UTC` so no local-timezone drift; priority order from `TASK_PRIORITIES`.

- [ ] **Step 3: Run** `npm test -- src/hub/lib/my-day.test.ts` → PASS.

- [ ] **Step 4: Commit.** `git add src/hub/lib/my-day.ts src/hub/lib/my-day.test.ts`, message `feat(hub): add My Day grouping helper`.

---

### Task 4: My Day page, route and navigation

**Files:**
- Create: `src/hub/pages/MyDayPage.tsx`
- Modify: `src/hub/HubApp.tsx` (lazy route `my-day`, wrapped `HubOnly allowContributor`), `src/hub/components/HubShell.tsx` (nav)

**Interfaces:**
- Consumes: `groupMyDay`, `hubToday` (Task 3); `useTasks(assignedOnly)`, `useTeamWins(0)`, `useHubAuth()` (`session`, `status`, `displayName`, `canAccess`); `TaskSheet`, `TaskDueDate`/`PRIORITY_STYLE`/`STATUS_COLOR` from `TaskCard`; `PageHeader`, `EmptyState`, `SkeletonBlock`.

- [ ] **Step 1: Nav.** In `HubShell.tsx` add a `MY_DAY_NAV` item (`/hub/my-day`, label "My Day", icon `Sunrise`): in `WORK_NAV` right after Overview; first in `DOCK_PRIORITY`; first in the contributor mobile list; and prepended to `MOBILE_NAV` for non-admins only (admins reach it from the sidebar). `useVisibleNav` already hides items the user cannot open.

- [ ] **Step 2: Route.** `HubApp.tsx`: `const MyDayPage = lazy(() => import("./pages/MyDayPage"))` and `<Route path="my-day" element={<HubOnly allowContributor>{section(<MyDayPage />)}</HubOnly>} />`.

- [ ] **Step 3: Build `MyDayPage` (default export)** with, top to bottom: greeting (`displayName`, today's date in Nairobi); **Due now** (`dueNow`, overdue tasks flagged); **This week** (`thisWeek`, by day); **In progress / up next** (`upNext`); **Wins**: "N tasks done this month" from `doneThisMonth` plus the five latest from `useTeamWins(0)`, read-only (title, credit, date) with a link to `/hub/achievements`, rendered only when `canAccess("achievements")` and quietly omitted if the wins query errors. Each block has an `EmptyState` line such as "Nothing due today". Tasks come from `useTasks(status === "contributor")` filtered through `groupMyDay(tasks, session.user.id, hubToday())`; clicking a task opens the existing `TaskSheet` (mirror how `TasksPage.tsx` computes `allLabels` and `lastPosition`). Hub styling only, usable at 375px width, headings in order, controls keyboard-reachable.

- [ ] **Step 4: Verify.** `npm run lint` and `npm test` pass. Run `npm run dev` and check as admin, a restricted editor and a contributor (seed or use a local project): each lands correctly (`/hub` for admin, `/hub/my-day` for the others), `/hub` and `/hub/finance` redirect non-admins, nav shows no Finance for non-admins, the Achievements page and monthly targets render with no finance entry, the Dashboard tab and Finance tab on a client are admin-only, and My Day works at desktop and 375px widths. If Playwright captures come out blank when scrolled, capture at scroll 0.

- [ ] **Step 5: Commit.** `git add src/hub/pages/MyDayPage.tsx src/hub/HubApp.tsx src/hub/components/HubShell.tsx`, message `feat(hub): add My Day page for team members`.

---

### Task 5: Full verification

- [ ] **Step 1:** `npm test`, `npm run lint`, `npm run build` all pass. Review any generated blog-summary changes from the npm hooks before including them; leave `supabase/functions/mcp/index.ts` unstaged.
- [ ] **Step 2:** Report what ran, what did not, and that the migration is **not applied** to the real project: the owner must apply `20261209000000_hub_finance_admin_only.sql`, then log in as a real contributor and editor to confirm finance denial and My Day wins. Note the follow-up: client `monthly_fee` and lead `estimated_value` remain visible to editors with Clients/Pipeline.
