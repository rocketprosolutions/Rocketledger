import { useEffect, useRef, useState } from "react";
import { Download, Share2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function detectPlatform() {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isStandaloneIOS = (navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandaloneIOS) return "installed";
  if (isIOS) return "ios";
  if (isAndroid) return "android";
  return "desktop";
}

export function InstallAppButton({
  variant = "ghost",
  size = "sm",
  showLabel = true,
}: {
  variant?: "ghost" | "outline" | "default";
  size?: "icon" | "sm" | "default";
  showLabel?: boolean;
}) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [platform, setPlatform] = useState("other");
  // If the user clicked before the prompt was ready, we queue it and fire
  // the instant `beforeinstallprompt` arrives.
  const pendingInstall = useRef(false);
  const pendingInstallTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deferredRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    setPlatform(detectPlatform());

    const onPrompt = (e: Event) => {
      e.preventDefault();
      const ev = e as BeforeInstallPromptEvent;
      deferredRef.current = ev;
      setDeferred(ev);
      // User already clicked "Install" while we were waiting — fire now.
      if (pendingInstall.current) {
        pendingInstall.current = false;
        if (pendingInstallTimer.current) {
          clearTimeout(pendingInstallTimer.current);
          pendingInstallTimer.current = null;
        }
        void runInstall(ev);
      }
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (pendingInstallTimer.current) clearTimeout(pendingInstallTimer.current);
    };
  }, []);

  const runInstall = async (ev: BeforeInstallPromptEvent) => {
    setInstalling(true);
    try {
      await ev.prompt();
      const choice = await ev.userChoice;
      if (choice.outcome === "accepted") toast.success("RocketLedger installed");
      deferredRef.current = null;
      setDeferred(null);
    } catch {
      toast.error("Install was interrupted");
    } finally {
      setInstalling(false);
    }
  };

  const onInstall = async () => {
    // iOS Safari has no beforeinstallprompt API. The closest we can get is
    // opening the native Share sheet (which includes "Add to Home Screen")
    // via navigator.share(). Fall back to instructions if sharing is blocked.
    if (platform === "ios") {
      const url = typeof window !== "undefined" ? window.location.href : "";
      if (navigator.share) {
        try {
          await navigator.share({
            title: "RocketLedger — Personal Finance Manager",
            text: "Install RocketLedger: tap “Add to Home Screen” below.",
            url,
          });
          return;
        } catch {
          /* dismissed — fall through to toast */
        }
      }
      toast.info(
        "Tap the Share button (square with up arrow) or the ••• button at the bottom → “Add to Home Screen” to install RocketLedger as an app.",
        { duration: 10000 },
      );
      return;
    }
    // Android: use the correct menu label ("Install and create shortcut").
    if (platform === "android") {
      const inIframe = typeof window !== "undefined" && window.top !== window.self;
      if (inIframe) {
        const url = typeof window !== "undefined" ? window.location.href : "";
        let opened = false;
        try {
          const win = window.open(url, "_blank");
          opened = Boolean(win);
        } catch {
          opened = false;
        }
        if (opened) {
          toast.info(
            "Opened RocketLedger in a new tab — tap the browser menu (⋮) → “Install and create shortcut”.",
            { duration: 10000 },
          );
        } else {
          toast.info(
            "Open RocketLedger directly in a new tab, then tap the browser menu (⋮) → “Install and create shortcut”.",
            { duration: 10000 },
          );
        }
        return;
      }
      if (deferredRef.current) {
        await runInstall(deferredRef.current);
        return;
      }
      pendingInstall.current = true;
      setInstalling(true);
      toast.info("Preparing install…");
      const timer = setTimeout(() => {
        if (!pendingInstall.current) return;
        pendingInstall.current = false;
        setInstalling(false);
        toast.info(
          "Tap the browser menu (⋮) → “Install and create shortcut” to add RocketLedger.",
          { duration: 10000 },
        );
      }, 6000);
      pendingInstallTimer.current = timer;
      return;
    }
    // Android/Chrome: we have the native prompt — fire it immediately.
    if (deferredRef.current) {
      await runInstall(deferredRef.current);
      return;
    }
    const inIframe = typeof window !== "undefined" && window.top !== window.self;
    if (inIframe) {
      // Chrome blocks `beforeinstallprompt` inside cross-origin iframes, so
      // open the app in a real top-level tab where the native install prompt
      // can fire. The service worker registers there and the browser shows
      // its own "Install" / "Add to Home Screen" action.
      const url = typeof window !== "undefined" ? window.location.href : "";
      let opened = false;
      try {
        const win = window.open(url, "_blank");
        opened = Boolean(win);
      } catch {
        opened = false;
      }
      if (opened) {
        toast.info(
          "Opened RocketLedger in a new tab — tap the browser menu (⋮ or •••) → “Install app” or “Add to Home Screen”.",
          { duration: 10000 },
        );
      } else {
        toast.info(
          "Open RocketLedger directly in a new tab, then tap the browser menu (⋮ or •••) → “Install app” / “Add to Home Screen”.",
          { duration: 10000 },
        );
      }
      return;
    }
    // Top-level tab but the SW hasn't registered yet — queue the install so
    // it auto-fires the moment `beforeinstallprompt` arrives.
    pendingInstall.current = true;
    setInstalling(true);
    toast.info("Preparing install…");
    const timer = setTimeout(() => {
      if (!pendingInstall.current) return;
      pendingInstall.current = false;
      setInstalling(false);
      toast.info(
        "Tap the browser menu (⋮ or •••) → “Install RocketLedger” or “Add to Home Screen”.",
        { duration: 10000 },
      );
    }, 6000);
    pendingInstallTimer.current = timer;
  };

  const onShare = async () => {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    const shareData = {
      title: "RocketLedger — Personal Finance Manager",
      text: "Track your money, budget, bills, debt, savings & forecasts in one private app.",
      url,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        /* dismissed */
      }
    } else {
      try {
        await navigator.clipboard.writeText(url);
        toast.success("Install link copied to clipboard");
      } catch {
        toast.info(`Share this link: ${url}`);
      }
    }
  };

  if (isStandalone) return null;

  if (size === "icon") {
    return (
      <Button
        variant={variant}
        size="icon"
        onClick={deferred ? onInstall : onInstall}
        disabled={installing}
        aria-label="Install app"
        title={deferred ? "Install RocketLedger app" : "Get RocketLedger app"}
      >
        {installing ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Download className="h-5 w-5" />
        )}
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant={variant}
        size={size}
        onClick={onInstall}
        disabled={installing}
        className="gap-2"
      >
        {installing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Download className="h-4 w-4" />
        )}
        {showLabel ? (installing ? "Installing…" : "Install App") : null}
      </Button>
      {showLabel && (
        <Button
          variant={variant}
          size={size}
          onClick={onShare}
          className="gap-2"
          aria-label="Share install link"
        >
          <Share2 className="h-4 w-4" />
          <span className="hidden sm:inline">Share</span>
        </Button>
      )}
    </div>
  );
}
