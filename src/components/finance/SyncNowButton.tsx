// Manual "Sync now" control.
//
// The app syncs automatically (realtime + a 15s poll + flush on hide), but a
// phone that was offline or backgrounded for a while can still be showing an
// older copy. This gives the user an explicit recovery action: push anything
// pending, then pull the newest cloud state. Nothing is lost either way —
// pending local edits are saved before the pull.
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useFinance } from "@/lib/finance/store";
import { cn } from "@/lib/utils";

export function SyncNowButton({
  variant = "outline",
  size = "sm",
  showLabel = true,
  className,
}: {
  variant?: "outline" | "ghost" | "secondary" | "default";
  size?: "sm" | "default" | "icon";
  showLabel?: boolean;
  className?: string;
}) {
  const { syncNow } = useFinance();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await syncNow();
      if (ok) toast.success("Synced with the cloud.");
      else toast.error("Couldn't reach the cloud — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      onClick={run}
      disabled={busy}
      title="Sync now"
      aria-label="Sync now"
      className={cn("shrink-0", className)}
    >
      <RefreshCw className={cn("h-4 w-4", busy && "animate-spin")} />
      {showLabel && <span>{busy ? "Syncing…" : "Sync now"}</span>}
    </Button>
  );
}
