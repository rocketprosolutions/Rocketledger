import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  BookOpen,
  Calculator,
  ChevronRight,
  Command as CommandIcon,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  RefreshCw,
  Sun,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CalculatorDialog } from "@/components/finance/CalculatorDialog";
import { cn } from "@/lib/utils";
import { useFinance } from "@/lib/finance/store";
import { useMembership } from "@/lib/finance/membership";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/finance/NotificationBell";
import { GlobalSearch } from "@/components/finance/GlobalSearch";
import { CommandPalette } from "@/components/finance/CommandPalette";
import { MobileBottomNav } from "@/components/finance/MobileBottomNav";
import { ManualDialog } from "@/components/finance/ManualDialog";
import { WhatsNewBanner } from "@/components/finance/WhatsNewBanner";
import { MobileTestBanner } from "@/components/finance/MobileTestBanner";
import { InstallAppButton } from "@/components/finance/InstallAppButton";
import { SyncNowButton } from "@/components/finance/SyncNowButton";
import { NAV_GROUPS, activeGroupId, isNavActive } from "@/components/finance/nav-config";

const NAV_COLLAPSE_KEY = "rocketledger-nav-collapsed";

function loadCollapsed(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(NAV_COLLAPSE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function AppLayout({
  children,
  title,
  description,
  actions,
}: {
  children: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(loadCollapsed);
  const { state, updatePreferences, syncNow } = useFinance();
  const { membership } = useMembership();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const router = useRouter();

  const activeGroup = useMemo(() => activeGroupId(pathname), [pathname]);

  // Collapsing a group is allowed, but navigating into it re-opens it so the
  // page you are on is never hidden inside a closed section.
  useEffect(() => {
    if (!activeGroup) return;
    setCollapsed((prev) => {
      if (!prev[activeGroup]) return prev;
      const next = { ...prev, [activeGroup]: false };
      try {
        window.localStorage.setItem(NAV_COLLAPSE_KEY, JSON.stringify(next));
      } catch {
        /* private mode — collapse state just won't persist */
      }
      return next;
    });
  }, [activeGroup]);

  const toggleGroup = (id: string) => {
    setCollapsed((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(NAV_COLLAPSE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const toggleTheme = () => {
    updatePreferences({ theme: state.preferences.theme === "dark" ? "light" : "dark" });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    router.invalidate();
  };

  const runSync = async () => {
    const ok = await syncNow();
    if (ok) toast.success("Synced with the cloud.");
    else toast.error("Couldn't reach the cloud — check your connection and try again.");
  };

  const email = membership?.email ?? "";
  const initial = email ? email[0]?.toUpperCase() : "R";
  const roleLabel =
    membership?.role === "member"
      ? membership.access === "viewer"
        ? "Family · viewer"
        : "Family · editor"
      : "Owner";

  const sidebar = (
    <>
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-3 sm:h-16 sm:px-4">
        <div className="relative shrink-0">
          <div className="absolute -inset-1 rounded-lg bg-primary/20 blur-md" />
          <img
            src="https://vibe.filesafe.space/1794182658360137575/attachments/27f8abec-b6e5-46b0-a737-ccaf8237b8fa.webp"
            alt="RocketLedger Logo"
            className="relative h-9 w-9 rounded-lg border border-sidebar-border bg-black object-contain p-0.5 shadow-sm"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-bold leading-tight text-sidebar-foreground">
            RocketLedger
          </div>
          <div className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
            Personal Finance
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 scrollbar-thin" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const open = !collapsed[group.id];
          const groupActive = group.id === activeGroup;
          return (
            <div key={group.id} className="mb-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={open}
                className={cn(
                  "group flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider transition-colors",
                  groupActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-sidebar-foreground",
                )}
              >
                <ChevronRight
                  className={cn(
                    "h-3 w-3 shrink-0 transition-transform duration-150",
                    open && "rotate-90",
                  )}
                />
                <span className="truncate">{group.label}</span>
              </button>
              {open && (
                <div className="mt-0.5 space-y-0.5">
                  {group.items.map((item) => {
                    const active = isNavActive(item.to, pathname);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        data-tour={item.tour}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex items-center gap-2.5 rounded-lg py-2 pl-3 pr-2 text-sm transition-colors",
                          active
                            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                            : "font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary" />
                        )}
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active ? "text-primary" : "text-muted-foreground",
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-1.5 border-t border-sidebar-border p-2 pb-20 lg:pb-2">
        <div className="flex items-center gap-2 rounded-lg px-1.5 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-sidebar-foreground">
              {email || "Signed in"}
            </div>
            <div className="truncate text-[10px] text-muted-foreground">{roleLabel}</div>
          </div>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5 lg:hidden">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setMobileOpen(false);
              setCalcOpen(true);
            }}
            className="w-full"
          >
            <Calculator className="h-4 w-4" /> Calculator
          </Button>
          <InstallAppButton variant="outline" size="sm" showLabel />
        </div>
        <SyncNowButton variant="ghost" size="sm" className="w-full justify-start" />
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar — fixed on desktop, slide-over drawer on mobile */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 transform flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {sidebar}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-foreground/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="lg:pl-60">
        <header className="safe-top sticky top-0 z-20 flex h-14 items-center gap-1 border-b border-border bg-background/85 px-2 backdrop-blur-md sm:h-16 sm:gap-2 sm:px-4 lg:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-sm font-bold leading-tight text-foreground sm:text-lg lg:text-xl">
              {title}
            </h1>
            {description && (
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {description}
              </p>
            )}
          </div>

          {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}

          <div className="mx-0.5 hidden h-6 w-px shrink-0 bg-border sm:block" />

          <GlobalSearch />
          <NotificationBell />
          {/* The drawer carries the labelled install button on phones, so the
              header only needs the icon from sm upwards. */}
          <span className="hidden shrink-0 sm:inline-flex">
            <InstallAppButton variant="ghost" size="icon" showLabel={false} />
          </span>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="More tools"
                title="More tools"
                className="shrink-0"
              >
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Tools
              </DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setPaletteOpen(true)}>
                <CommandIcon className="h-4 w-4" /> Command palette
                <span className="ml-auto text-[10px] text-muted-foreground">⌘K</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setCalcOpen(true)}>
                <Calculator className="h-4 w-4" /> Calculator
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setManualOpen(true)}>
                <BookOpen className="h-4 w-4" /> System guide
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void runSync()}>
                <RefreshCw className="h-4 w-4" /> Sync now
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={toggleTheme}>
                {state.preferences.theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
                {state.preferences.theme === "dark" ? "Light theme" : "Dark theme"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void signOut()} className="text-destructive">
                <LogOut className="h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-3 py-4 pb-24 sm:px-5 sm:py-6 sm:pb-8 lg:px-6 lg:py-7">
          <WhatsNewBanner />
          <MobileTestBanner />
          {children}
        </main>
      </div>

      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} />
      <CalculatorDialog open={calcOpen} onOpenChange={setCalcOpen} />
      <ManualDialog open={manualOpen} setOpen={setManualOpen} />
      <MobileBottomNav />
    </div>
  );
}

export function PageContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("mx-auto w-full max-w-[1500px]", className)}>{children}</div>;
}
