import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportVibeError } from "../lib/vibe-error-reporting";
import { FinanceProvider } from "../lib/finance/store";
import { MembershipProvider } from "../lib/finance/membership";
import { TourProvider } from "@/components/finance/Tour";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportVibeError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  // A common PWA failure: a stale service worker served a cached HTML shell
  // that references JS chunks that no longer exist on the server. The
  // browser throws a chunk-load error ("Failed to load module script",
  // "error loading dynamically imported module", or a 404 on a .js asset).
  // Detect that, unregister/clear the stale SW cache, and reload once so the
  // latest shell + chunks load cleanly instead of leaving the user stuck.
  const [reloading, setReloading] = useState(false);

  // Always self-heal: clear stale caches + unregister the old service worker,
  // then hard-reload so the latest shell + chunk hashes load cleanly. This
  // handles the common PWA failure where a stale SW served a cached HTML
  // shell referencing JS chunks that no longer exist on the server.
  useEffect(() => {
    if (reloading) return;
    setReloading(true);
    (async () => {
      try {
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch {
        /* ignore — reload anyway */
      }
      window.location.reload();
    })();
  }, [reloading]);

  const manualReload = () => {
    setReloading(true);
    (async () => {
      try {
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch {
        /* ignore */
      }
      window.location.reload();
    })();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {reloading
            ? "Refreshing the app to load the latest version…"
            : "Something went wrong on our end. You can try refreshing or head back home."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={manualReload}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Reload app
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "RocketLedger — Personal Finance Manager" },
      {
        name: "description",
        content:
          "Manage your money, budget, bills, debt, savings, taxes and forecasts in one private dashboard.",
      },
      { name: "author", content: "RocketLedger" },
      { property: "og:title", content: "RocketLedger — Personal Finance Manager" },
      {
        property: "og:description",
        content:
          "Manage your money, budget, bills, debt, savings, taxes and forecasts in one private dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "RocketLedger" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "application-name", content: "RocketLedger" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.json" },
      {
        rel: "apple-touch-icon",
        href: "https://vibe.filesafe.space/1794182658360137575/attachments/27f8abec-b6e5-46b0-a737-ccaf8237b8fa.webp",
      },
      {
        rel: "icon",
        type: "image/webp",
        href: "https://vibe.filesafe.space/1794182658360137575/attachments/27f8abec-b6e5-46b0-a737-ccaf8237b8fa.webp",
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  // Register the service worker so the PWA meets `beforeinstallprompt`
  // installability criteria (needs a registered SW + valid manifest). When
  // the browser detects a new SW version, force it to activate immediately
  // (SKIP_WAITING) and reload so a stale installed app can never keep
  // serving the previous version's cached shell (e.g. the old "Create
  // account" sign-in page).
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const reg = navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* registration failed — non-fatal, app still works */
    });
    let reloaded = false;
    const onControllerChange = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      void reg;
    };
  }, []);

  // React to auth state changes (sign-in / sign-out / session refresh).
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event === "SIGNED_IN") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <MembershipProvider>
        <FinanceProvider>
          <TourProvider>
            <Outlet />
            <Toaster richColors position="top-right" />
          </TourProvider>
        </FinanceProvider>
      </MembershipProvider>
    </QueryClientProvider>
  );
}
