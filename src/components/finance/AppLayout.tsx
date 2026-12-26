import { useState, type ReactNode } from "react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard,
  Wallet,
  BookOpen,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Receipt,
  CreditCard,
  Calendar,
  LineChart,
  Landmark,
  FileBarChart,
  Lightbulb,
  Settings,
  Menu,
  X,
  Moon,
  Sun,
  Sparkles,
  Baby,
  Command as CommandIcon,
  LogOut,
  Calculator,
  Bot,
  ClipboardCheck,
} from "lucide-react";
import { CalculatorDialog } from "@/components/finance/CalculatorDialog";
import { cn } from "@/lib/utils";
import { useFinance } from "@/lib/finance/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NotificationBell } from "@/components/finance/NotificationBell";
import { GlobalSearch } from "@/components/finance/GlobalSearch";
import { LaunchTrail } from "@/components/finance/LaunchTrail";
import { CommandPalette } from "@/components/finance/CommandPalette";
import { MobileBottomNav } from "@/components/finance/MobileBottomNav";
import { ManualButton } from "@/components/finance/ManualDialog";
import { WhatsNewBanner } from "@/components/finance/WhatsNewBanner";
import { MobileTestBanner } from "@/components/finance/MobileTestBanner";
import { InstallAppButton } from "@/components/finance/InstallAppButton";
import { SyncNowButton } from "@/components/finance/SyncNowButton";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, tour: "nav-dashboard" },
  { to: "/close", label: "Monthly Close", icon: ClipboardCheck, tour: "nav-close" },
  { to: "/ask", label: "Ask My Money", icon: Bot, tour: "nav-ask" },
  { to: "/accounts", label: "My Accounts", icon: Wallet, tour: "nav-accounts" },
  { to: "/ledger", label: "Transaction Ledger", icon: BookOpen, tour: "nav-ledger" },
  { to: "/income", label: "Income Manager", icon: TrendingUp, tour: "nav-income" },
  { to: "/expenses", label: "Expense Tracker", icon: TrendingDown, tour: "nav-expenses" },
  { to: "/budget", label: "Monthly Budget", icon: PiggyBank, tour: "nav-budget" },
  { to: "/bills", label: "Bills", icon: Receipt, tour: "nav-bills" },
  { to: "/debt", label: "Debt Manager", icon: CreditCard, tour: "nav-debt" },
  { to: "/savings", label: "Savings & Goals", icon: PiggyBank, tour: "nav-savings" },
  { to: "/allowance", label: "Kids Allowance", icon: Baby, tour: "nav-allowance" },
  { to: "/calendar", label: "Financial Calendar", icon: Calendar, tour: "nav-calendar" },
  { to: "/forecast", label: "Cash Flow Forecast", icon: LineChart, tour: "nav-forecast" },
  { to: "/tax", label: "Tax Planning", icon: Landmark, tour: "nav-tax" },
  { to: "/reports", label: "Reports & Analytics", icon: FileBarChart, tour: "nav-reports" },
  { to: "/year-review", label: "Year in Review", icon: Sparkles, tour: "nav-year-review" },
  { to: "/insights", label: "Financial Insights", icon: Lightbulb, tour: "nav-insights" },
  { to: "/settings", label: "Settings", icon: Settings, tour: "nav-settings" },
];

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
  const { state, updatePreferences } = useFinance();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const router = useRouter();

  const toggleTheme = () => {
    updatePreferences({ theme: state.preferences.theme === "dark" ? "light" : "dark" });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    router.invalidate();
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 transform flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-4">
          <div className="orbit-pulse relative shrink-0">
            <div className="absolute -inset-1 rounded-lg bg-primary/20 blur-md" />
            <img
              src="https://vibe.filesafe.space/1794182658360137575/attachments/27f8abec-b6e5-46b0-a737-ccaf8237b8fa.webp"
              alt="RocketLedger Logo"
              className="relative h-10 w-10 rounded-lg object-contain bg-black p-0.5 shadow-sm border border-sidebar-border"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-base font-bold leading-tight text-sidebar-foreground">
              RocketLedger
            </div>
            <div className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
              Personal Finance
            </div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto scrollbar-thin px-3 py-4">
          {NAV.map((item) => {
            const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                data-tour={item.tour}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="shrink-0 space-y-2 border-t border-sidebar-border p-3 pb-20 lg:hidden">
          <Button
            variant="outline"
            size="default"
            onClick={() => setCalcOpen(true)}
            className="w-full"
          >
            <Calculator className="h-4 w-4" />
            Calculator
          </Button>
          <SyncNowButton variant="outline" size="default" className="w-full" />
          <InstallAppButton variant="outline" size="default" showLabel />
          <Button variant="outline" size="default" onClick={signOut} className="w-full">
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Main */}
      <div className="lg:pl-64">
        <header className="safe-top sticky top-0 z-20 flex h-14 items-center gap-1.5 border-b border-border bg-background/80 px-2 backdrop-blur-md sm:h-16 sm:gap-2 sm:px-4 lg:px-8">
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
          <GlobalSearch />
          <ManualButton />
          <InstallAppButton variant="ghost" size="icon" showLabel={false} />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCalcOpen(true)}
            aria-label="Calculator"
            title="Calculator"
            className="shrink-0"
          >
            <Calculator className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setPaletteOpen(true)}
            aria-label="Command palette"
            title="Command palette (Ctrl+K)"
            className="hidden shrink-0 sm:inline-flex"
          >
            <CommandIcon className="h-5 w-5" />
          </Button>
          <NotificationBell />
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="shrink-0"
          >
            {state.preferences.theme === "dark" ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={signOut}
            aria-label="Sign out"
            title="Sign out"
            className="shrink-0"
          >
            <LogOut className="h-5 w-5" />
          </Button>
          {actions}
        </header>
        <main className="px-3 py-4 pb-24 sm:px-4 sm:py-6 sm:pb-8 lg:px-8 lg:pb-8 lg:py-8">
          <WhatsNewBanner />
          <MobileTestBanner />
          {children}
        </main>
      </div>

      {/* Mobile close button when open */}
      {mobileOpen && (
        <button
          className="fixed right-4 top-4 z-50 rounded-md bg-background p-2 shadow-md lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <X className="h-5 w-5" />
        </button>
      )}

      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} />
      <CalculatorDialog open={calcOpen} onOpenChange={setCalcOpen} />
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
  return <div className={cn("mx-auto max-w-7xl", className)}>{children}</div>;
}
