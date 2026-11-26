// Global command palette (Cmd/Ctrl+K) — jump to any page or run a quick
// action from anywhere in the app. Uses cmdk (already installed).
import { useEffect, useMemo, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "@tanstack/react-router";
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
  Search,
  CornerDownLeft,
  Plus,
  ArrowLeftRight,
  Sun,
  Download,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";

const PAGES = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, hint: "Overview" },
  { to: "/accounts", label: "My Accounts", icon: Wallet, hint: "Accounts & net worth" },
  { to: "/ledger", label: "Transaction Ledger", icon: BookOpen, hint: "Unified ledger" },
  { to: "/income", label: "Income Manager", icon: TrendingUp, hint: "Income sources" },
  { to: "/expenses", label: "Expense Tracker", icon: TrendingDown, hint: "Spending" },
  { to: "/budget", label: "Monthly Budget", icon: PiggyBank, hint: "Budgeting" },
  { to: "/bills", label: "Bills", icon: Receipt, hint: "Bills & due dates" },
  { to: "/debt", label: "Debt Manager", icon: CreditCard, hint: "Payoff planning" },
  { to: "/savings", label: "Savings & Goals", icon: PiggyBank, hint: "Goals" },
  { to: "/calendar", label: "Financial Calendar", icon: Calendar, hint: "Calendar" },
  { to: "/forecast", label: "Cash Flow Forecast", icon: LineChart, hint: "Forecasting" },
  { to: "/tax", label: "Tax Planning", icon: Landmark, hint: "Tax reserve" },
  { to: "/reports", label: "Reports & Analytics", icon: FileBarChart, hint: "Reports" },
  { to: "/insights", label: "Financial Insights", icon: Lightbulb, hint: "Insights" },
  { to: "/settings", label: "Settings", icon: Settings, hint: "Preferences" },
] as const;

export function CommandPalette({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const navigate = useNavigate();
  const { state, updatePreferences, exportData } = useFinance();
  const [query, setQuery] = useState("");

  // Global hotkey
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const go = async (to: string) => {
    setOpen(false);
    await navigate({ to });
  };

  const actions = useMemo(
    () => [
      {
        id: "add-income",
        label: "Add Income",
        icon: TrendingUp,
        hint: "Quick add",
        run: () => go("/income"),
      },
      {
        id: "add-expense",
        label: "Add Expense",
        icon: TrendingDown,
        hint: "Quick add",
        run: () => go("/expenses"),
      },
      {
        id: "add-bill",
        label: "Add Bill",
        icon: Receipt,
        hint: "Quick add",
        run: () => go("/bills"),
      },
      {
        id: "transfer",
        label: "Transfer Money",
        icon: ArrowLeftRight,
        hint: "Between accounts",
        run: () => go("/accounts"),
      },
      {
        id: "toggle-theme",
        label: "Toggle Theme",
        icon: Sun,
        hint: state.preferences.theme === "dark" ? "Switch to light" : "Switch to dark",
        run: () =>
          updatePreferences({ theme: state.preferences.theme === "dark" ? "light" : "dark" }),
      },
      {
        id: "export-backup",
        label: "Export Backup (JSON)",
        icon: Download,
        hint: "Download all data",
        run: () => {
          const data = exportData();
          const blob = new Blob([data], { type: "application/json" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `rocketledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(a.href);
          setOpen(false);
        },
      },
    ],
    [state.preferences.theme, updatePreferences, exportData],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 p-4 pt-[15vh] backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command
          label="Command Palette"
          shouldFilter
          loop
          value={query}
          onValueChange={setQuery}
          className="flex flex-col"
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Command.Input
              autoFocus
              placeholder="Search pages and actions…"
              className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className="hidden shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[50vh] overflow-y-auto p-2">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
              No results found.
            </Command.Empty>
            <Command.Group
              heading="Pages"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              {PAGES.map((p) => {
                const Icon = p.icon;
                return (
                  <Command.Item
                    key={p.to}
                    value={`${p.label} ${p.hint}`}
                    onSelect={() => go(p.to)}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-foreground aria-selected:bg-primary/10"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="flex-1">{p.label}</span>
                    <span className="text-xs text-muted-foreground">{p.hint}</span>
                    <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground opacity-0 aria-selected:opacity-100" />
                  </Command.Item>
                );
              })}
            </Command.Group>
            <Command.Group
              heading="Quick Actions"
              className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              {actions.map((a) => {
                const Icon = a.icon;
                return (
                  <Command.Item
                    key={a.id}
                    value={a.label}
                    onSelect={() => a.run()}
                    className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2.5 text-sm text-foreground aria-selected:bg-primary/10"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="flex-1">{a.label}</span>
                    <span className="text-xs text-muted-foreground">{a.hint}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>
          </Command.List>
          <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Plus className="h-3 w-3" /> Quick actions
            </span>
            <span>
              <kbd className="rounded border border-border px-1 py-0.5">↑↓</kbd> navigate ·{" "}
              <kbd className="rounded border border-border px-1 py-0.5">↵</kbd> select
            </span>
          </div>
        </Command>
      </div>
    </div>
  );
}
