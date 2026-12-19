import { corsHeaders, json, userClient } from "../_shared/crm/http.ts";
import { serviceClient } from "../_shared/google/oauth.ts";
import { isCategory, pushSettings, validatedEndpoint } from "../_shared/hub/push.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const caller = userClient(req);
    const { data: identity, error: identityError } = await caller.auth.getUser();
    const userId = identity.user?.id;
    if (identityError || !userId) return json({ error: "Sign in to manage notifications." }, 401);
    const body = await req.json().catch(() => null);
    const action = body?.action;
    const admin = serviceClient();
    if (action === "remove") {
      // Let a signed-in user remove their device even after losing Hub access.
      const endpoint = validatedEndpoint(body.endpoint);
      if (!endpoint) return json({ error: "Invalid subscription." }, 400);
      const { error } = await admin.from("hub_push_subscriptions").delete().eq("user_id", userId).eq("endpoint", endpoint);
      if (error) throw error;
      return json({ removed: true });
    }

    const [access, assurance, tasks, calendar, finance] = await Promise.all([
      caller.rpc("hub_my_access"),
      caller.auth.mfa.getAuthenticatorAssuranceLevel(req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "")),
      caller.rpc("hub_has_section", { _section: "tasks" }),
      caller.rpc("hub_has_section", { _section: "calendar" }),
      caller.rpc("hub_has_section", { _section: "finance" }),
    ]);
    if (access.error || !access.data || assurance.error || (assurance.data.nextLevel === "aal2" && assurance.data.currentLevel !== "aal2")) {
      return json({ error: "Verify your Hub access to manage notifications." }, 403);
    }
    const allowed = [
      "briefing",
      ...(tasks.data === true ? ["task_due", "task_overdue", "task_assigned"] : []),
      ...(calendar.data === true ? ["meeting"] : []),
      ...(finance.data === true ? ["invoice_due", "invoice_outstanding"] : []),
    ];
    const settings = pushSettings();

    if (action === "status") {
      const endpoint = validatedEndpoint(body.endpoint);
      const [{ data: preferences, error: preferenceError }, device] = await Promise.all([
        admin.from("hub_push_preferences").select("categories").eq("user_id", userId).maybeSingle(),
        endpoint && settings ? admin.from("hub_push_subscriptions").select("id").eq("user_id", userId)
          .eq("endpoint", endpoint).eq("vapid_key", settings.publicKey).maybeSingle() : null,
      ]);
      if (preferenceError || device?.error) throw preferenceError ?? device?.error;
      return json({ publicKey: settings?.publicKey ?? null, enabled: !!device?.data, allowed, categories: (preferences?.categories ?? []).filter((category: string) => allowed.includes(category)) });
    }

    if (action === "preferences") {
      if (!isCategory(body.category) || !allowed.includes(body.category) || typeof body.enabled !== "boolean") {
        return json({ error: "Invalid notification preferences." }, 400);
      }
      const { error } = await admin.rpc("hub_push_set_preference", { p_user_id: userId, p_category: body.category, p_enabled: body.enabled });
      if (error) throw error;
      return json({ saved: true });
    }

    if (action === "subscribe") {
      if (!settings) return json({ error: "Notifications are unavailable." }, 503);
      const { endpoint: rawEndpoint, keys } = body.subscription ?? {};
      const endpoint = validatedEndpoint(rawEndpoint);
      if (!endpoint || !/^[\w-]{87}$/.test(keys?.p256dh ?? "") || !/^[\w-]{22}$/.test(keys?.auth ?? "")) {
        return json({ error: "Invalid subscription." }, 400);
      }
      const { count, error: countError } = await admin.from("hub_push_subscriptions").select("id", { count: "exact", head: true })
        .eq("user_id", userId).neq("endpoint", endpoint);
      if (countError) throw countError;
      if ((count ?? 0) >= 10) return json({ error: "Remove notifications from another device before enabling this one." }, 409);
      const { error } = await admin.from("hub_push_subscriptions").upsert({
        user_id: userId, endpoint, p256dh: keys.p256dh, auth_key: keys.auth, vapid_key: settings.publicKey,
      }, { onConflict: "endpoint" });
      if (error) throw error;
      return json({ enabled: true });
    }
    return json({ error: "Unknown action." }, 400);
  } catch {
    console.error("hub-push-settings: unable to handle request");
    return json({ error: "Notification settings are temporarily unavailable." }, 500);
  }
});
