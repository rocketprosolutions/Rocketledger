import { useEffect, useState } from "react";
import { Download, Share2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const onInstall = async () => {
    if (!deferred) {
      toast.info("To install: tap the Share button in your browser, then 'Add to Home Screen'.");
      return;
    }
    setInstalling(true);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "accepted") toast.success("RocketLedger installed");
      setDeferred(null);
    } finally {
      setInstalling(false);
    }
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
        onClick={deferred ? onInstall : onShare}
        disabled={installing}
        aria-label="Install app"
        title={deferred ? "Install RocketLedger app" : "Share install link"}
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
        {showLabel ? (deferred ? "Install App" : "Get App") : null}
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
