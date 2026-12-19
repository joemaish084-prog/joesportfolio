import { supabase } from "@/integrations/supabase/client";
import { functionError } from "../crm/lib/queries";

export async function hubPushRequest<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>("hub-push-settings", { body, signal });
  if (error) throw new Error(await functionError(error, "hub-push-settings"));
  return data as T;
}

export async function hubWorker() {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/hub");
  return registration?.scope === new URL("/hub", location.origin).href ? registration : null;
}

export async function removeHubPushDevice() {
  const registration = await hubWorker();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  const detach = navigator.onLine
    ? hubPushRequest({ action: "remove", endpoint: subscription.endpoint }, AbortSignal.timeout(2_500))
    : Promise.resolve();
  const [server, browser] = await Promise.allSettled([
    detach,
    subscription.unsubscribe(),
    registration?.getNotifications().then((notifications) => notifications.forEach((notification) => notification.close())),
  ]);
  if (browser.status === "rejected" && server.status === "rejected") throw new Error("Could not disable notifications.");
}
