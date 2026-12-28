// Dashboard cash-flow forecast widget.
//
// Shows the daily projected balance for the selected window with the reserve and
// zero thresholds drawn in, plus the upcoming income and bill dates that drive
// it. Backed by the same forecast engine as the affordability simulator.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CalendarClock, TrendingDown, Wallet } from "lucide-react";
import { money, shortDate } from "@/lib/finance/money";
import { useFinance } from "@/lib/finance/store";
import { safeToSpend } from "@/lib/finance/forecast-metrics";
import { SectionCard } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const DAYS = [7, 14, 30, 60, 90];

export function DashboardForecastWidget() {
  const { state, setState } = useFinance();
  const prefs = state.dashboardPrefs ?? {};
  const days = prefs.forecastDays ?? 30;
  const accountId = prefs.accountId && prefs.accountId !== "all" ? prefs.accountId : null;

  const forecast = useMemo(
    () =>
      safeToSpend(state, {
        accountId,
        allAccounts: accountId === null,
        horizonDays: days,
      }),
    [state, accountId, days],
  );

  const chartData = forecast.series.map((p) => ({
    label: p.date.slice(5),
    date: p.date,
    balance: p.baseline / 100,
  }));

  const inflows = forecast.series.flatMap((p) =>
    p.events.filter((e) => e.amount > 0).map((e) => ({ ...e, date: p.date })),
  );
  const outflows = forecast.series.flatMap((p) =>
    p.events.filter((e) => e.amount < 0).map((e) => ({ ...e, date: p.date })),
  );
  const negativeDays = forecast.series.filter((p) => p.baseline < 0);

  return (
    <SectionCard
      title="Cash Flow Forecast"
      action={
        <div className="flex items-center gap-1">
          {DAYS.map((d) => (
            <Button
              key={d}
              size="sm"
              variant={days === d ? "secondary" : "ghost"}
              className="h-7 px-2 text-xs"
              onClick={() =>
                setState((s) => ({
                  ...s,
                  dashboardPrefs: { ...(s.dashboardPrefs ?? {}), forecastDays: d },
                }))
              }
            >
              {d}d
            </Button>
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Current</div>
          <div className="text-sm font-semibold tabular-nums text-foreground">
            {money(forecast.starting)}
          </div>
        </div>
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Lowest</div>
          <div
            className={`text-sm font-semibold tabular-nums ${
              forecast.lowest < 0
                ? "text-destructive"
                : forecast.lowest < forecast.minReserve
                  ? "text-warning"
                  : "text-success"
            }`}
          >
            {money(forecast.lowest)}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {forecast.lowestDate ? shortDate(forecast.lowestDate) : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Ending</div>
          <div className="text-sm font-semibold tabular-nums text-foreground">
            {money(forecast.ending)}
          </div>
        </div>
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Reserve</div>
          <div className="text-sm font-semibold tabular-nums text-foreground">
            {money(forecast.minReserve)}
          </div>
        </div>
      </div>

      <div className="mt-3 h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="dashForecastFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
              tickLine={false}
              axisLine={{ stroke: "var(--color-border)" }}
              minTickGap={20}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(v: number) => `$${Math.round(v).toLocaleString("en-US")}`}
            />
            <Tooltip
              contentStyle={{
                background: "var(--color-popover)",
                border: "1px solid var(--color-border)",
                borderRadius: 8,
                fontSize: 12,
              }}
              labelStyle={{ color: "var(--color-muted-foreground)" }}
              formatter={(v: number) => [money(v * 100), "Balance"]}
            />
            <ReferenceLine y={0} stroke="var(--color-destructive)" strokeDasharray="4 4" />
            <ReferenceLine
              y={forecast.minReserve / 100}
              stroke="var(--color-warning)"
              strokeDasharray="4 4"
            />
            <Area
              type="monotone"
              dataKey="balance"
              stroke="var(--color-primary)"
              strokeWidth={2}
              fill="url(#dashForecastFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {negativeDays.length > 0 && (
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Projected negative on {negativeDays.length} day{negativeDays.length === 1 ? "" : "s"},
            starting {shortDate(negativeDays[0]?.date ?? "")}.
          </span>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <TrendingDown className="h-3 w-3 rotate-180" /> Upcoming income
          </div>
          {inflows.length === 0 ? (
            <p className="text-xs text-muted-foreground">No expected income in this window.</p>
          ) : (
            <ul className="space-y-1">
              {inflows.slice(0, 4).map((e) => (
                <li key={e.id} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                  <span className="shrink-0 text-muted-foreground">{shortDate(e.date)}</span>
                  <span className="shrink-0 tabular-nums text-success">{money(e.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <CalendarClock className="h-3 w-3" /> Upcoming bills
          </div>
          {outflows.length === 0 ? (
            <p className="text-xs text-muted-foreground">No scheduled outflows in this window.</p>
          ) : (
            <ul className="space-y-1">
              {outflows.slice(0, 4).map((e) => (
                <li key={e.id} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-foreground">{e.label}</span>
                  <span className="shrink-0 text-muted-foreground">{shortDate(e.date)}</span>
                  <span className="shrink-0 tabular-nums text-destructive">{money(-e.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Badge variant="secondary" className="text-[10px]">
          <Wallet className="mr-1 h-3 w-3" /> {forecast.accountName ?? "All accounts"}
        </Badge>
        <div className="flex-1" />
        <Button size="sm" variant="ghost" className="h-7 text-xs" asChild>
          <Link to="/forecast">Open full forecast</Link>
        </Button>
      </div>
    </SectionCard>
  );
}
