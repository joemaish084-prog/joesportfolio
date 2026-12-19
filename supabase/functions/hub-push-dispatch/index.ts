import webPush from "npm:web-push@3.6.7";
import { timingSafeEqual } from "node:crypto";
import { accessToken, googleConfig, serviceClient, type Connection } from "../_shared/google/oauth.ts";
import { type Category, pushSettings, validatedEndpoint } from "../_shared/hub/push.ts";

type Candidate = { subscription_id: string; user_id: string; category: Category; event_key: string };
type Target = { subscription_id: string; user_id: string; categories: Category[]; tasks: boolean; calendar: boolean; finance: boolean };
type ServiceClient = ReturnType<typeof serviceClient>;

const json = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function authorized(req: Request) {
  const secret = Deno.env.get("HUB_PUSH_DISPATCH_SECRET");
  if (!secret || secret.length < 32) return false;
  const enc = new TextEncoder();
  const expected = enc.encode(`Bearer ${secret}`);
  const supplied = enc.encode(req.headers.get("Authorization") ?? "");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function tagFor(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function meetingCandidates(admin: ServiceClient, now: Date, vapidKey: string) {
  const config = googleConfig();
  if (!config) return [];
  const { data, error } = await admin.from("hub_push_targets").select("subscription_id,user_id,categories,calendar")
    .eq("calendar", true).eq("vapid_key", vapidKey).contains("categories", ["meeting"]);
  if (error) throw error;
  const targets = data as Target[];
  if (!targets.length) return [];

  const { data: connections, error: connectionError } = await admin.from("google_calendar_connections")
    .select("user_id,google_email,refresh_token,calendar_id,access_token,access_token_expires_at")
    .in("user_id", [...new Set(targets.map(({ user_id }) => user_id))]);
  if (connectionError) throw connectionError;
  const horizon = new Date(now.getTime() + 15 * 60_000);
  const candidates: Candidate[] = [];
  for (const connection of connections as Connection[]) {
    try {
      const token = await accessToken(admin, config, connection);
      const calendar = encodeURIComponent(connection.calendar_id);
      const query = new URLSearchParams({ timeMin: now.toISOString(), timeMax: horizon.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250", fields: "items(id,status,start(dateTime),eventType,attendees(self,responseStatus))" });
      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendar}/events?${query}`, {
        headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) continue;
      const { items } = await response.json();
      for (const event of items ?? []) {
        const starts = Date.parse(event.start?.dateTime);
        if (!Number.isFinite(starts) || starts <= now.getTime() || starts > horizon.getTime() ||
          event.status === "cancelled" || (event.eventType && event.eventType !== "default") ||
          event.attendees?.some((attendee: { self?: boolean; responseStatus?: string }) => attendee.self && attendee.responseStatus === "declined")) continue;
        const key = `meeting:${await tagFor(`${connection.calendar_id}:${event.id}:${starts}`)}`;
        for (const target of targets.filter(({ user_id }) => user_id === connection.user_id)) {
          candidates.push({ subscription_id: target.subscription_id, user_id: target.user_id, category: "meeting", event_key: key });
        }
      }
    } catch {
      console.warn("hub-push: calendar lookup unavailable");
    }
  }
  return candidates;
}

async function deliver(admin: ServiceClient, candidate: Candidate, vapid: NonNullable<ReturnType<typeof pushSettings>>) {
  const { subscription_id, category, event_key } = candidate;
  const { data: target, error: targetError } = await admin.from("hub_push_targets").select("user_id,categories,tasks,calendar,finance")
    .eq("subscription_id", subscription_id).eq("user_id", candidate.user_id).eq("vapid_key", vapid.publicKey).maybeSingle<Target>();
  if (targetError) throw targetError;
  if (!target?.categories.includes(category) || (category.startsWith("task_") && !target.tasks) ||
      (category.startsWith("invoice_") && !target.finance) || (category === "meeting" && !target.calendar)) return "skipped";

  const { data: device, error: deviceError } = await admin.from("hub_push_subscriptions").select("endpoint,p256dh,auth_key")
    .eq("id", subscription_id).eq("user_id", target.user_id).eq("vapid_key", vapid.publicKey).maybeSingle();
  if (deviceError) throw deviceError;
  const endpoint = validatedEndpoint(device?.endpoint);
  if (!device || !endpoint) return "skipped";

  const tag = await tagFor(event_key);
  const request = webPush.generateRequestDetails({ endpoint, keys: { p256dh: device.p256dh, auth: device.auth_key } },
    JSON.stringify({ category, tag }), { vapidDetails: vapid, TTL: category === "meeting" ? 300 : 1800, topic: tag });
  const { data: claimed, error: claimError } = await admin.rpc("hub_push_claim", {
    p_subscription_id: subscription_id, p_user_id: target.user_id, p_event_key: event_key,
    p_category: category, p_vapid_key: vapid.publicKey,
  });
  if (claimError) throw claimError;
  if (!claimed) return "skipped";

  const response = await fetch(endpoint, {
    method: request.method,
    headers: request.headers as Record<string, string>,
    body: request.body ? new Uint8Array(request.body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
  if (response.status === 404 || response.status === 410) {
    await admin.from("hub_push_subscriptions").delete().eq("id", subscription_id)
      .eq("user_id", target.user_id).eq("endpoint", endpoint).eq("vapid_key", vapid.publicKey);
  }
  if (response.status === 429) {
    // The push service explicitly rejected the request. The next scheduler tick may claim it again.
    await admin.from("hub_push_deliveries").delete().eq("subscription_id", subscription_id).eq("event_key", event_key);
  }
  return response.ok ? "sent" : "failed";
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!authorized(req)) return json({ error: "Not allowed" }, 403);
  const vapid = pushSettings();
  if (!vapid) return json({ error: "Notifications are unavailable" }, 503);

  try {
    const admin = serviceClient();
    const now = new Date();
    const [{ data, error }, meetings] = await Promise.all([
      admin.rpc("hub_push_candidates", { p_now: now.toISOString(), p_vapid_key: vapid.publicKey }),
      meetingCandidates(admin, now, vapid.publicKey).catch(() => []),
    ]);
    if (error) throw error;
    const events = [...meetings, ...(data as Candidate[])];
    const counts = { sent: 0, failed: 0, skipped: 0 };
    for (let index = 0; index < events.length; index += 10) {
      const results = await Promise.allSettled(events.slice(index, index + 10).map((event) => deliver(admin, event, vapid)));
      for (const result of results) counts[result.status === "fulfilled" ? result.value : "failed"]++;
    }
    await Promise.all([
      admin.from("hub_push_assignments").delete().lt("created_at", new Date(now.getTime() - 2 * 86_400_000).toISOString()),
      admin.from("hub_push_deliveries").delete().lt("attempted_at", new Date(now.getTime() - 45 * 86_400_000).toISOString()),
    ]);
    if (counts.failed) console.warn("hub-push: dispatch failures", counts.failed);
    return json(counts);
  } catch {
    console.error("hub-push: dispatch unavailable");
    return json({ error: "Dispatch unavailable" }, 500);
  }
});
