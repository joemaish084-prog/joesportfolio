export const categories = [
  "task_due", "task_overdue", "task_assigned", "meeting", "invoice_due", "invoice_outstanding", "briefing",
] as const;
export type Category = typeof categories[number];

export const isCategory = (value: unknown): value is Category => categories.some((category) => category === value);

export function validatedEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
    const host = url.hostname;
    if (host === "fcm.googleapis.com" || host === "web.push.apple.com" || host.endsWith(".push.apple.com") ||
        host.endsWith(".push.services.mozilla.com") || host.endsWith(".notify.windows.com")) return url.href;
  } catch {
    return null;
  }
  return null;
}

export function pushSettings() {
  const publicKey = Deno.env.get("HUB_VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("HUB_VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("HUB_VAPID_SUBJECT");
  if (!publicKey || !/^[\w-]{87}$/.test(publicKey) || !privateKey || !/^[\w-]{43}$/.test(privateKey) || !subject) return null;
  return { publicKey, privateKey, subject };
}
