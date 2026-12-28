// Dashboard command center — the primary financial summary cards plus the
// global reporting filters that scope them.
//
// Every figure is computed by the shared engines (ledger, forecast, dashboard
// metrics), so the dashboard, ledger, forecast page and reports always agree.
// Cards are clickable and navigate to the module that owns the number.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CreditCard,
  Info,
  PiggyBank,
  Receipt,
  Scale,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { money, todayISO } from "@/lib/finance/money";
import { useFinance } from "@/lib/finance/store";
import { netWorth, totalDebt, totalSavings } from "@/lib/finance/selectors";
import {
  flowTotals,
  obligationsSummary,
  previousPeriod,
  resolvePeriod,
  type DashboardPeriod,
} from "@/lib/finance/dashboard-metrics";
import { netPendingMovement, safeToSpend } from "@/lib/finance/forecast-metrics";
import { defaultAccountId } from "@/lib/finance/forecast-events";
import { StatCard } from "@/components/finance/widgets";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const FORECAST_DAYS = [7, 14, 30, 60, 90];

function Comparison({ current, previous }: { current: number; previous: number }) {
  const diff = current - previous;
  if (previous === 0 && current === 0) return null;
  const up = diff >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn("inline-flex items-center gap-0.5", up ? "text-success" : "text-destructive")}
    >
      <Icon className="h-3 w-3" />
      {money(Math.abs(diff))} vs prev
    </span>
  );
}

function MetricCard({
  to,
  label,
  value,
  tone,
  icon,
  sub,
  tooltip,
  period,
}: {
  to: string;
  label: string;
  value: string;
  tone?: "default" | "positive" | "negative" | "warning" | "info";
  icon: React.ReactNode;
  sub?: React.ReactNode;
  tooltip: string;
  period?: string;
}) {
  return (
    <Link
      to={to}
      title={tooltip}
      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <StatCard
        label={label}
        value={value}
        tone={tone ?? "default"}
        icon={icon}
        sub={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {period && <span className="text-[10px] uppercase tracking-wide">{period}</span>}
            {sub}
          </span>
        }
      />
    </Link>
  );
}

export function DashboardCommandCenter() {
  const { state, setState } = useFinance();
  const prefs = state.dashboardPrefs ?? {};
  const period = (prefs.period as DashboardPeriod) || "this-month";
  const accountId = prefs.accountId ?? "all";
  const forecastDays = prefs.forecastDays ?? 30;

  const scopedAccount = accountId === "all" ? null : accountId;

  const setPrefs = (
    patch: Partial<{
      period: string;
      customFrom: string;
      customTo: string;
      accountId: string | null;
      forecastDays: number;
    }>,
  ) => setState((s) => ({ ...s, dashboardPrefs: { ...(s.dashboardPrefs ?? {}), ...patch } }));

  const range = useMemo(
    () => resolvePeriod(period, { from: prefs.customFrom, to: prefs.customTo }),
    [period, prefs.customFrom, prefs.customTo],
  );
  const prevRange = useMemo(() => previousPeriod(range), [range]);
  // A window that starts after today has no actual flow yet, so its cards show
  // the PROJECTED flows for that window rather than a wall of $0. Historical and
  // current windows count only money that has actually moved (settled and dated
  // on or before today), which is what the ledger's running balance reflects.
  const futureOnly = range.from > todayISO();
  const flowOpts = futureOnly ? { pending: true } : {};
  const flowPeriod = futureOnly ? `Projected · ${range.label}` : range.label;
  const flows = useMemo(
    () => flowTotals(state, range, flowOpts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, range, futureOnly],
  );
  const prevFlows = useMemo(
    () => flowTotals(state, prevRange, flowOpts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, prevRange, futureOnly],
  );

  const safe = useMemo(
    () =>
      safeToSpend(state, {
        accountId: scopedAccount,
        allAccounts: scopedAccount === null,
        horizonDays: forecastDays,
      }),
    [state, scopedAccount, forecastDays],
  );
  const pending = useMemo(
    () =>
      netPendingMovement(state, {
        accountId: scopedAccount,
        allAccounts: scopedAccount === null,
        horizonDays: forecastDays,
      }),
    [state, scopedAccount, forecastDays],
  );
  const obligations = useMemo(() => obligationsSummary(state), [state]);

  // Both cards read the SAME forecast result, so the projected balance can
  // never start from a different figure than the running balance beside it.
  // It used to: the running card read the ledger while the projected card
  // started from the account's stale `currentBalance`, which is how a positive
  // ledger ended up next to a -$528 projection.
  const running = pending.running;
  const projected = pending.projected;

  const accountLabel =
    scopedAccount === null
      ? "All accounts"
      : (state.accounts.find((a) => a.id === scopedAccount)?.name ?? "Account");

  return (
    <section data-tour="dash-command-center">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          <Scale className="h-3.5 w-3.5 text-primary" /> Scope
        </div>
        <Badge variant="secondary" className="text-[10px]">
          {range.future ? "Forecast" : "Reporting"} · {range.from} → {range.to}
        </Badge>
        <div className="flex-1" />
        <Select value={accountId} onValueChange={(v) => setPrefs({ accountId: v })}>
          <SelectTrigger className="h-8 w-[150px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All accounts</SelectItem>
            {state.accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={String(forecastDays)}
          onValueChange={(v) => setPrefs({ forecastDays: Number(v) })}
        >
          <SelectTrigger className="h-8 w-[130px] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FORECAST_DAYS.map((d) => (
              <SelectItem key={d} value={String(d)}>
                Forecast {d}d
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <Badge variant="secondary" className="text-[10px]">
          {accountLabel}
        </Badge>
        <span className="inline-flex items-center gap-1">
          <Info className="h-3 w-3" /> Hover a card for its definition
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          to="/ledger"
          label="Running Balance"
          value={money(running)}
          tone={running >= 0 ? "info" : "negative"}
          icon={<Wallet className="h-5 w-5" />}
          tooltip="Opening balances plus every settled transaction, per the ledger. Pending rows do not move it."
          period="As of today"
        />
        <MetricCard
          to="/forecast"
          label="Projected Balance"
          value={money(projected)}
          tone={projected >= 0 ? "positive" : "negative"}
          icon={<CalendarClock className="h-5 w-5" />}
          tooltip="Running balance plus expected income minus scheduled bills, debt payments, transfers and other pending outflows through the forecast end date."
          period={`In ${forecastDays} days`}
        />
        <MetricCard
          to="/forecast"
          label="Safe to Spend"
          value={money(safe.amount)}
          tone={safe.amount > 0 ? "positive" : "warning"}
          icon={<ShieldCheck className="h-5 w-5" />}
          tooltip="The largest extra expense you can make today and still stay above your cash reserve on every day of the forecast window."
          period={`Next ${forecastDays} days`}
          sub={`Reserve ${money(safe.minReserve)}`}
        />
        <MetricCard
          to="/forecast"
          label="Lowest Projected"
          value={money(safe.lowest)}
          tone={
            safe.lowest < 0 ? "negative" : safe.lowest < safe.minReserve ? "warning" : "positive"
          }
          icon={<TrendingDown className="h-5 w-5" />}
          tooltip="The lowest balance the forecast reaches, and the date it happens. This is what affordability is judged on — not the ending balance."
          period={safe.lowestDate ?? `Next ${forecastDays} days`}
        />
        <MetricCard
          to="/ledger"
          label="Net Pending Movement"
          value={`${pending.net >= 0 ? "+" : ""}${money(pending.net)}`}
          tone={pending.net >= 0 ? "positive" : "negative"}
          icon={<Scale className="h-5 w-5" />}
          tooltip="Expected inflows minus scheduled outflows inside the forecast window — the gap between your running balance and your projected balance."
          period={`Next ${forecastDays} days`}
          sub={`${money(pending.inflow)} in / ${money(pending.outflow)} out`}
        />
        <MetricCard
          to="/income"
          label="Total Income"
          value={money(flows.income)}
          tone="positive"
          icon={<TrendingUp className="h-5 w-5" />}
          tooltip={
            futureOnly
              ? "Expected income scheduled inside this future window, net of taxes and deductions."
              : "Settled income recorded in the selected reporting period, net of taxes and deductions."
          }
          period={flowPeriod}
          sub={<Comparison current={flows.income} previous={prevFlows.income} />}
        />
        <MetricCard
          to="/expenses"
          label="Total Expenses"
          value={money(flows.expenses)}
          tone="negative"
          icon={<TrendingDown className="h-5 w-5" />}
          tooltip={
            futureOnly
              ? "Scheduled spending inside this future window — bills, expenses, debt payments, savings contributions and tax payments, net of refunds. Transfers between your own accounts are excluded."
              : "Settled spending in the period — bills, expenses, debt payments, savings contributions and tax payments, net of refunds. Transfers between your own accounts are excluded."
          }
          period={flowPeriod}
          sub={<Comparison current={flows.expenses} previous={prevFlows.expenses} />}
        />
        <MetricCard
          to="/reports"
          label="Net Cash Flow"
          value={money(flows.net)}
          tone={flows.net >= 0 ? "positive" : "negative"}
          icon={<Scale className="h-5 w-5" />}
          tooltip={
            futureOnly
              ? "Projected income minus projected expenses for this future window."
              : "Income minus expenses for the period. Savings rate is shown alongside."
          }
          period={flowPeriod}
          sub={
            <span className="flex flex-wrap items-center gap-x-2">
              <Comparison current={flows.net} previous={prevFlows.net} />
              <span>{flows.savingsRate.toFixed(0)}% saved</span>
            </span>
          }
        />
        <MetricCard
          to="/debt"
          label="Outstanding Debt"
          value={money(totalDebt(state))}
          tone="negative"
          icon={<CreditCard className="h-5 w-5" />}
          tooltip="Total balance across every debt you track. Point-in-time, not period-scoped."
          period="As of today"
        />
        <MetricCard
          to="/savings"
          label="Total Savings"
          value={money(totalSavings(state))}
          tone="positive"
          icon={<PiggyBank className="h-5 w-5" />}
          tooltip="Money allocated to savings goals. Restricted savings are not counted as spendable cash."
          period="As of today"
        />
        <MetricCard
          to="/accounts"
          label="Net Worth"
          value={money(netWorth(state))}
          tone={netWorth(state) >= 0 ? "positive" : "negative"}
          icon={<Wallet className="h-5 w-5" />}
          tooltip="Assets minus liabilities across every account included in net worth."
          period="As of today"
        />
        <MetricCard
          to="/bills"
          label="Upcoming Bills"
          value={money(obligations.due30)}
          tone="warning"
          icon={<Receipt className="h-5 w-5" />}
          tooltip="Unpaid bills due in the next 30 days, including anything already overdue."
          period="Next 30 days"
          sub={
            obligations.overdueCount > 0 ? (
              <span className="text-destructive">
                {obligations.overdueCount} overdue ({money(obligations.overdue)})
              </span>
            ) : undefined
          }
        />
      </div>
    </section>
  );
}

/** Default account for the simulator, exported so pages can prefill it. */
export function useDefaultAccountId(): string | null {
  const { state } = useFinance();
  return defaultAccountId(state);
}
