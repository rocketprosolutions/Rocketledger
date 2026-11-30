import { useEffect, useState } from "react";
import { Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "rl-mobile-test-banner-dismissed";

function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

export function MobileTestBanner() {
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      dismissed = false;
    }
    setOpen(!dismissed);
  }, [hydrated]);

  function dismiss() {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  }

  if (!open) return null;

  return (
    <div className="mb-4 px-3 sm:hidden">
      <div className="relative overflow-hidden rounded-lg border border-warning/40 bg-gradient-to-br from-warning/15 via-card to-card p-3 shadow-sm">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-warning/20 text-warning-foreground">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-semibold text-foreground">Mobile test banner</h4>
            <p className="mt-0.5 text-xs text-muted-foreground">
              This banner only appears on the mobile/PWA view. Dismiss it to hide it on this device.
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={dismiss}>
                Got it
              </Button>
            </div>
          </div>
        </div>
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="absolute right-1.5 top-1.5 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
