import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useHubAuth } from "../auth/HubAuthProvider";
import { useHubConnection } from "./useHubConnection";
import { hubPushRequest, hubWorker, removeHubPushDevice } from "./pushDevice";

const categories = [
  ["task_due", "Upcoming task deadlines"],
  ["task_overdue", "Overdue tasks"],
  ["task_assigned", "New task assignments"],
  ["meeting", "Scheduled meetings"],
  ["invoice_due", "Upcoming invoice payments"],
  ["invoice_outstanding", "Outstanding payments"],
  ["briefing", "Daily business briefing"],
] as const;

type Settings = { publicKey: string | null; enabled: boolean; allowed: string[]; categories: string[] };

export default function HubNotificationSettings() {
  const { session } = useHubAuth();
  const online = useHubConnection();
  const client = useQueryClient();
  const supported = window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const homeScreen = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const key = ["hub", "push-preferences", session?.user.id] as const;
  const settings = useQuery({
    queryKey: key,
    queryFn: async () => {
      const subscription = await (await hubWorker())?.pushManager?.getSubscription();
      return hubPushRequest<Settings>({ action: "status", endpoint: subscription?.endpoint });
    },
    retry: false,
  });

  const enable = useMutation({
    mutationFn: async (permission: Promise<NotificationPermission>) => {
      if (await permission !== "granted") throw new Error("Allow JM Hub notifications in your browser or device settings first.");
      const registration = await hubWorker();
      if (!registration?.active || !settings.data?.publicKey) throw new Error("Refresh JM Hub and try again once it is ready.");
      const applicationServerKey = Uint8Array.from(atob(settings.data.publicKey.replace(/-/g, "+").replace(/_/g, "/") + "="), (char) => char.charCodeAt(0));
      let subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const previousKey = new Uint8Array(subscription.options.applicationServerKey ?? new ArrayBuffer(0));
        if (previousKey.length !== applicationServerKey.length || !previousKey.every((byte, index) => byte === applicationServerKey[index])) {
          await removeHubPushDevice();
          subscription = null;
        }
      }
      subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      return hubPushRequest({ action: "subscribe", subscription: subscription.toJSON() });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });

  const disable = useMutation({
    mutationFn: removeHubPushDevice,
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });

  const preferences = useMutation({
    mutationFn: ({ category, enabled }: { category: string; enabled: boolean }) => hubPushRequest({ action: "preferences", category, enabled }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });

  const blocked = supported && Notification.permission === "denied";
  const busy = enable.isPending || disable.isPending || preferences.isPending;
  const error = enable.error ?? disable.error ?? preferences.error ?? settings.error;

  return (
    <section className="hub-card max-w-xl space-y-5 p-4 sm:p-6" aria-labelledby="hub-push-title">
      <div className="space-y-2">
        <h2 id="hub-push-title" className="flex items-center gap-2 font-semibold"><Bell className="size-4" /> Push notifications</h2>
        <p className="text-sm text-muted-foreground">Choose which updates you receive. Details open in the Hub after you sign in.</p>
      </div>
      {ios && !homeScreen && <p className="text-sm text-muted-foreground">Add JM Hub to your Home Screen in Safari and open it there to enable notifications.</p>}
      {!ios && !supported && <p className="text-sm text-muted-foreground">This browser does not support Hub notifications.</p>}
      {blocked && <p className="text-sm text-muted-foreground">Allow notifications for JM Hub in your browser or device settings.</p>}
      {settings.isSuccess && !settings.data.publicKey && <p className="text-sm text-muted-foreground">Push notifications are unavailable in this environment.</p>}
      {settings.data?.enabled ? (
        <Button type="button" variant="outline" className="min-h-11" disabled={!online || busy} onClick={() => disable.mutate()}>
          Disable on this device
        </Button>
      ) : (
        <Button type="button" className="min-h-11" disabled={!online || !supported || !settings.data?.publicKey || blocked || busy || (ios && !homeScreen)} onClick={() => {
          // Safari requires this call to happen directly in the click handler.
          enable.mutate(Notification.requestPermission());
        }}>
          Enable on this device
        </Button>
      )}
      {settings.data && (
        <div className="divide-y divide-border/70 border-y border-border/70">
          {categories.filter(([id]) => settings.data.allowed.includes(id)).map(([id, label]) => {
            const selected = settings.data.categories;
            return (
              <label key={id} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2 text-sm">
                <span>{label}</span>
                <Switch className="shrink-0" checked={selected.includes(id)} disabled={!online || busy} onCheckedChange={(checked) => {
                  preferences.mutate({ category: id, enabled: checked });
                }} />
              </label>
            );
          })}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
    </section>
  );
}
