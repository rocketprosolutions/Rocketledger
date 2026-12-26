// Dashboard reporting date range.
//
// One control that scopes every reporting figure on the dashboard: the command
// center's income / expense / net-flow cards and the spending-by-category
// breakdown. Presets cover the common windows and "Custom" exposes explicit
// from/to date inputs, so the dashboard can report on any range the user wants.
//
// The selection lives in FinanceState.dashboardPrefs, so it syncs to the cloud
// with the rest of the data and follows the user across devices.
import { useMemo } from "react";
import { CalendarRange, RotateCcw } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import {
  PERIOD_OPTIONS,
  resolvePeriod,
  type DashboardPeriod,
  type PeriodRange,
} from "@/lib/finance/dashboard-metrics";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Presets shown as chips. The full list (incl. forward-looking windows) is
 *  still available from the command center's own selector. */
const QUICK_PERIODS: { value: DashboardPeriod; label: string }[] = [
  { value: "this-week", label: "This week" },
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "this-quarter", label: "This quarter" },
  { value: "this-year", label: "This year" },
  { value: "custom", label: "Custom" },
];

/** The reporting range currently selected on the dashboard. */
export function useDashboardRange(): PeriodRange {
  const { state } = useFinance();
  const prefs = state.dashboardPrefs ?? {};
  const period = (prefs.period as DashboardPeriod) || "this-month";
  const from = prefs.customFrom;
  const to = prefs.customTo;
  return useMemo(() => resolvePeriod(period, { from, to }), [period, from, to]);
}

export function DashboardPeriodBar({ className }: { className?: string }) {
  const { state, setState } = useFinance();
  const prefs = state.dashboardPrefs ?? {};
  const period = (prefs.period as DashboardPeriod) || "this-month";
  const range = useDashboardRange();

  const setPrefs = (patch: Partial<{ period: string; customFrom: string; customTo: string }>) =>
    setState((s) => ({ ...s, dashboardPrefs: { ...(s.dashboardPrefs ?? {}), ...patch } }));

  const pick = (next: DashboardPeriod) => {
    if (next === "custom") {
      // Seed the inputs from whatever range is showing so the picker opens on
      // something meaningful instead of two empty fields.
      setPrefs({
        period: "custom",
        customFrom: prefs.customFrom || range.from,
        customTo: prefs.customTo || range.to,
      });
      return;
    }
    setPrefs({ period: next });
  };

  const reset = () => setPrefs({ period: "this-month", customFrom: "", customTo: "" });

  return (
    <section
      className={cn("mb-4 rounded-xl border border-border bg-card px-3 py-2.5 sm:px-4", className)}
      aria-label="Reporting date range"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <CalendarRange className="h-3.5 w-3.5 text-primary" />
          Reporting period
        </div>
        <div className="flex-1" />
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {range.from} → {range.to}
          <span className="ml-1.5 text-muted-foreground/70">({range.days}d)</span>
        </span>
        <button
          type="button"
          onClick={reset}
          title="Reset to this month"
          aria-label="Reset reporting period"
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-0.5 touch-scroll">
        {QUICK_PERIODS.map((p) => {
          const active = period === p.value;
          return (
            <button
              key={p.value}
              type="button"
              onClick={() => pick(p.value)}
              aria-pressed={active}
              className={cn(
                "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {period === "custom" && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">From</span>
            <Input
              type="date"
              value={prefs.customFrom ?? ""}
              max={prefs.customTo || undefined}
              onChange={(e) => setPrefs({ customFrom: e.target.value })}
              className="h-8 w-[150px] text-xs"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">To</span>
            <Input
              type="date"
              value={prefs.customTo ?? ""}
              min={prefs.customFrom || undefined}
              onChange={(e) => setPrefs({ customTo: e.target.value })}
              className="h-8 w-[150px] text-xs"
            />
          </label>
          <span className="pb-1.5 text-[11px] text-muted-foreground">
            {range.future ? "Includes future dates" : "Historical reporting"} · {range.days} days
          </span>
        </div>
      )}
    </section>
  );
}

/** Full period list (including forward-looking windows) for the command center. */
export const ALL_PERIOD_OPTIONS = PERIOD_OPTIONS;
