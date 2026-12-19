import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHubInstall } from "./HubPwaProvider";

function installInstructions() {
  const agent = navigator.userAgent;
  const appleMobile = /iPad|iPhone|iPod/.test(agent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (appleMobile) return "Open the Hub in Safari. Tap Share, choose Add to Home Screen, then tap Add. Turn on Open as Web App if Safari offers it.";
  if (/Android/.test(agent)) return "In Chrome, open the browser menu, choose Add to Home screen, then select Install if prompted.";
  if (/Macintosh/.test(agent) && /Safari/.test(agent) && !/Chrome|Chromium|Edg/.test(agent)) {
    return "In Safari, choose File → Add to Dock. You can then open JM Hub from the Dock.";
  }
  return "In Chrome or Edge, look for the install icon in the address bar or the app installation option in the browser menu.";
}

export function HubInstallDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (value: boolean) => void }) {
  const pwa = useHubInstall();
  const [promptFailed, setPromptFailed] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="hub-dialog-viewport rounded-2xl border-border/70 bg-card">
        <DialogHeader>
          <DialogTitle>Install JM Hub</DialogTitle>
          <DialogDescription>
            {pwa?.installed ? "JM Hub is installed on this device." : "Open the Hub in its own window from your Home Screen, Dock, or app launcher."}
          </DialogDescription>
        </DialogHeader>
        {!pwa?.installed && (
          <>
            {pwa?.canPrompt && !promptFailed && (
              <Button type="button" className="min-h-11 justify-self-start" onClick={async () => {
                if (await pwa.install()) onOpenChange(false);
                else setPromptFailed(true);
              }}>Install on this device</Button>
            )}
            <p className="text-sm leading-relaxed text-muted-foreground">{installInstructions()}</p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
