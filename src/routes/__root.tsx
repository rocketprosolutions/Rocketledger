import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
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

function isStaleChunkError(err: unknown): boolean {
  // A stale service worker served a cached HTML shell that references JS
  // chunks that no longer exist on the server. The browser throws a chunk-
  // load error: "Failed to load module script", "error loading dynamically
  // imported module", or a 404 on a .js asset. Those are safe to self-heal
  // (clear caches + reload). Everything else (a transient 401 during the
  // sign-in race, a server fn timeout, a membership resolution blip) must
  // NOT auto-reload — that creates a visible "glitch" / reload loop.
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return (
    /Failed to load module script/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /ChunkLoadError/i.test(msg) ||
    /\.js(?:\?|$)/i.test(msg)
  );
}

// "useFinance must be used within FinanceProvider" (and the same for the
// membership/tour providers) means a page component was evaluated against a
// different copy of the context module than the mounted provider — what a hot
// reload or a re-deployed chunk does to an already-open tab. The contexts are
// now shared through globalThis so this should not happen, but if an older
// bundle is still open, one reload lands the tab on a consistent set of
// modules. Guarded so it can never become a reload loop.
const AUTO_HEAL_KEY = "rocketledger-autoheal-at";

function isOrphanedProviderError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /must be used within \w*Provider/i.test(msg);
}

function healedRecently(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(AUTO_HEAL_KEY) ?? 0) < 15_000;
  } catch {
    return false;
  }
}

function markHealed() {
  try {
    sessionStorage.setItem(AUTO_HEAL_KEY, String(Date.now()));
  } catch {
    /* private mode — the reload still happens, just without the guard */
  }
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  // The router types `error` as `unknown`, so narrow it before reading
  // `.name` / `.message` or passing it to the error reporter.
  const normalized = error instanceof Error ? error : new Error(String(error));
  console.error(normalized);
  const router = useRouter();
  useEffect(() => {
    reportVibeError(normalized, { boundary: "tanstack_root_error_component" });
  }, [normalized]);

  // Only self-heal for the real stale-SWA chunk-load symptom, plus the
  // orphaned-provider symptom (a page evaluated against a different copy of
  // the context module than the mounted provider — one reload fixes it). For
  // all other errors (including the transient 401/timeout race right after
  // sign-in) we show the manual retry UI so the user isn't caught in a reload
  // loop.
  const staleChunk = isStaleChunkError(normalized);
  const orphanedProvider = isOrphanedProviderError(normalized);
  const autoHeal = staleChunk || (orphanedProvider && !healedRecently());
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (!autoHeal || reloading) return;
    setReloading(true);
    markHealed();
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
  }, [autoHeal, reloading]);

  const manualReload = () => {
    setReloading(true);
    window.location.reload();
  };

  if (autoHeal) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            This page didn't load
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {reloading
              ? "Refreshing the app to load the latest version…"
              : "A cached version is out of date. Reloading the latest version…"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A temporary error occurred while loading your data. Try again — if it keeps happening,
          sign out and back in.
        </p>
        <p className="mt-3 break-words rounded-md bg-muted/50 px-3 py-2 text-left font-mono text-[11px] leading-relaxed text-muted-foreground">
          {normalized.name}: {normalized.message || "unknown error"}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              reset();
              manualReload();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              router.invalidate();
            }}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Sign out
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
    // Only force a reload on a GENUINE service-worker update: when the page
    // already had a controlling SW and it swaps to a different one. The very
    // first activation (controller going from null → SW) must NOT reload —
    // that reload races with a fresh sign-in session and lands on the error
    // boundary ("Something went wrong") for family members opening the
    // installed PWA for the first time.
    let reloaded = false;
    const hadController = !!navigator.serviceWorker.controller;
    const onControllerChange = () => {
      if (reloaded || !hadController) return;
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
