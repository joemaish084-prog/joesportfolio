import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: allowed, error: denied } = await caller.rpc("is_hub_admin");
    if (denied || allowed !== true) return json({ error: "Only admins can add team members" }, 403);

    // Check the migration before sending an email that could not grant access.
    const { data: team, error: setupError } = await caller.rpc("hub_team_list");
    if (setupError) return json({ error: "Team management is not set up yet" }, 503);
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const name = typeof body?.full_name === "string" ? body.full_name.trim() : "";
    const title = typeof body?.job_title === "string" ? body.job_title.trim() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const role = body?.role;
    // Older frontend deployments still send invitation requests without a mode.
    const mode = body?.mode ?? "invite";
    const password = body?.password;
    const sections = body?.sections;
    const allowedSections = ["tasks", "clients", "onboarding", "pipeline", "documents", "reports", "finance", "calendar", "achievements"];
    if (sections != null && (!Array.isArray(sections) || !sections.every(section => allowedSections.includes(section)))) {
      return json({ error: "Invalid Hub sections" }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200 ||
      !name || name.length > 120 || title.length > 120 || phone.length > 40 ||
      !["admin", "editor", "contributor"].includes(role) || body?.active !== true) return json({ error: "Invalid member details" }, 400);
    if (!["create", "link", "invite"].includes(mode)) return json({ error: "Invalid login setup" }, 400);
    if (mode === "create" && (typeof password !== "string" || password.length < 12 || password.length > 128)) {
      return json({ error: "Choose a password with 12–128 characters" }, 400);
    }
    if (team.some((member: { email: string | null }) => member.email?.toLowerCase() === email)) {
      return json({ error: "This person is already on your team. Edit their access from the team list." }, 409);
    }
    if (role === "contributor") {
      const { error } = await caller.rpc("hub_task_assignees");
      if (error) return json({ error: "Task contributor access is not set up yet" }, 503);
    }
    if (sections != null) {
      const { error } = await caller.rpc("hub_has_section", { _section: "tasks" });
      if (error) return json({ error: "Section permissions need to be set up before adding this login." }, 503);
    }

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    let found = false;
    let complete = false;
    for (let page = 1; page <= 100; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      found = data.users.some((u) => u.email?.toLowerCase() === email);
      if (found || data.users.length < 200) { complete = true; break; }
    }
    if (!complete) return json({ error: "Could not look up this account" }, 503);
    if (found && mode === "create") return json({ error: "An account with this email already exists. Choose Use an existing account to grant Hub access." }, 409);
    if (!found && mode === "link") return json({ error: "This email has no account yet. Choose Create email and password login." }, 400);
    if (!found) {
      if (mode === "create") {
        const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
        if (error?.code === "weak_password") return json({ error: "Choose a stronger password that meets the account password rules." }, 400);
        if (error) return json({ error: "Could not create this login. The email may already have an account. Check and try again." }, 400);
      } else {
        const redirectTo = Deno.env.get("HUB_INVITE_URL") ?? "https://www.josephmaina.co.ke/hub/reset-password";
        const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
        if (error) return json({ error: "Could not send the invitation" }, 502);
      }
    }
    // The caller's JWT grants membership; service-role credentials never decide
    // who may administer the hub. An invite by itself grants no database access.
    const { error } = await caller.rpc("hub_save_member", {
      _email: email, _full_name: name, _job_title: title, _phone: phone, _role: role, _active: true,
      ...(sections === undefined ? {} : { _sections: sections }),
    });
    if (error) return json({ error: "The login exists, but Hub access was not saved. Choose Use an existing account and retry with this email." }, 400);
    return json({ status: found ? "linked" : mode === "create" ? "created" : "invited" });
  } catch {
    return json({ error: "Could not add this team member" }, 500);
  }
});
