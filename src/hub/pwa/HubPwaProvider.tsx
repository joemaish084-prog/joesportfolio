import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useHubConnection } from "./useHubConnection";

type InstallPromptEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };
type HubNavigator = Navigator & { standalone?: boolean; install?: () => Promise<unknown> };

const InstallContext = createContext<{
  installed: boolean;
  canPrompt: boolean;
  install: () => Promise<boolean>;
} | null>(null);

export function useHubInstall() {
  return useContext(InstallContext);
}

function standalone() {
  return (navigator as HubNavigator).standalone === true || ["standalone", "fullscreen", "window-controls-overlay"]
    .some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches);
}

function setHubHead() {
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  const defaultViewport = viewport?.content.replace(/,\s*viewport-fit=cover/, "");
  if (viewport) viewport.content = `${defaultViewport}, viewport-fit=cover`;

  const outsideHubIcons = [...document.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]:not([data-jm-hub])')];
  outsideHubIcons.forEach((link) => link.remove());
  if (!document.querySelector('link[rel="manifest"][data-jm-hub]')) {
    const manifest = document.createElement("link");
    manifest.rel = "manifest";
    manifest.href = "/jm-hub.webmanifest";
    manifest.dataset.jmHub = "";
    document.head.append(manifest);
    for (const size of [180, 167, 152, 120]) {
      const link = document.createElement("link");
      link.rel = "apple-touch-icon";
      link.sizes.add(`${size}x${size}`);
      link.href = `/jm-hub-icons/apple-touch-${size}.png`;
      link.dataset.jmHub = "";
      document.head.append(link);
    }
    for (const [name, content] of Object.entries({
      "theme-color": "#0a0908",
      "apple-mobile-web-app-capable": "yes",
      "apple-mobile-web-app-status-bar-style": "black-translucent",
    })) {
      const meta = document.createElement("meta");
      meta.name = name;
      meta.content = content;
      meta.dataset.jmHub = "";
      document.head.append(meta);
    }
  }
  return () => {
    if (viewport && defaultViewport) viewport.content = defaultViewport;
    document.querySelectorAll("[data-jm-hub]").forEach((tag) => tag.remove());
    document.head.append(...outsideHubIcons);
  };
}

export function HubPwaProvider({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(standalone);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [updated, setUpdated] = useState(false);
  const [activating, setActivating] = useState(false);
  const reloadRequested = useRef(false);
  const online = useHubConnection();
  const saving = useIsMutating() > 0;

  useEffect(() => {
    const removeHead = setHubHead();
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstall = () => {
      setPrompt(null);
      setInstalled(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstall);
      removeHead();
    };
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    let previousController = workers.controller;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null = null;
    let active = true;
    let lastChecked = Date.now();

    const onStateChange = () => {
      if (registration?.waiting && workers.controller) setWaiting(registration.waiting);
    };
    const onUpdateFound = () => {
      installing?.removeEventListener("statechange", onStateChange);
      installing = registration?.installing ?? null;
      installing?.addEventListener("statechange", onStateChange);
      onStateChange();
    };
    const onControllerChange = () => {
      if (reloadRequested.current) window.location.reload();
      else if (previousController) setUpdated(true);
      previousController = workers.controller;
      setWaiting(null);
    };
    const checkForUpdate = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine || Date.now() - lastChecked < 60_000) return;
      lastChecked = Date.now();
      void registration?.update().catch(() => {});
    };
    const onChunkError = () => setUpdated(true);

    void workers.register("/jm-hub-worker.js", { scope: "/hub", updateViaCache: "none" }).then((next) => {
      if (!active) return;
      registration = next;
      registration.addEventListener("updatefound", onUpdateFound);
      onUpdateFound();
    }).catch(() => {
      // Install instructions and the online Hub remain usable without a worker.
    });
    workers.addEventListener("controllerchange", onControllerChange);
    document.addEventListener("visibilitychange", checkForUpdate);
    window.addEventListener("online", checkForUpdate);
    window.addEventListener("vite:preloadError", onChunkError);
    const updateTimer = window.setInterval(checkForUpdate, 30 * 60_000);
    return () => {
      active = false;
      registration?.removeEventListener("updatefound", onUpdateFound);
      installing?.removeEventListener("statechange", onStateChange);
      workers.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", checkForUpdate);
      window.removeEventListener("online", checkForUpdate);
      window.removeEventListener("vite:preloadError", onChunkError);
      window.clearInterval(updateTimer);
    };
  }, []);

  const install = async () => {
    const browser = navigator as HubNavigator;
    try {
      if (browser.install) {
        await browser.install();
        setInstalled(true);
        return true;
      }
      if (prompt) {
        setPrompt(null);
        const result = await prompt.prompt();
        if (result.outcome === "accepted") setInstalled(true);
        return result.outcome === "accepted";
      }
    } catch {
      return false;
    }
    return false;
  };

  return (
    <InstallContext.Provider value={{ installed, canPrompt: Boolean(prompt || (navigator as HubNavigator).install), install }}>
      {children}
      {(!online || waiting || updated) && (
        <aside className="hub-connection-status border border-border bg-card text-card-foreground shadow-hub-lg print:hidden" aria-label="Hub connection">
          {!online && <p role="status">Offline. Changes require a connection.</p>}
          {online && (waiting || updated) && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="status">Save your work before refreshing JM Hub.</p>
              <Button type="button" size="sm" disabled={saving || activating} onClick={() => {
                if (waiting?.state !== "installed") {
                  window.location.reload();
                  return;
                }
                reloadRequested.current = true;
                setActivating(true);
                waiting.postMessage({ type: "JM_HUB_ACTIVATE_UPDATE" });
              }}>Refresh app</Button>
            </div>
          )}
        </aside>
      )}
    </InstallContext.Provider>
  );
}
