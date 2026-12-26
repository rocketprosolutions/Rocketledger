import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { AlertTriangle, TrendingDown, TrendingUp, DollarSign } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, moneyShort, shortDate, todayISO, daysBetween } from "@/lib/finance/money";
import { availableCash, cashFlowForecast, lowestProjectedCash } from "@/lib/finance/selectors";
import { dashboardCash } from "@/lib/finance/dashboard-cash";
import { AppLayout } from "@/components/finance/AppLayout";
import { AffordabilityButton } from "@/components/finance/AffordabilityDialog";
import { StatCard, SectionCard } from "@/components/finance/widgets";
import { CashFlowArea } from "@/components/finance/charts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/forecast")({
  head: () => ({
    meta: [
      { title: "Cash Flow Forecast — RocketLedger" },
      {
        name: "description",
        content: "Project your cash balance over 7-90 days and model financial scenarios.",
      },
      { property: "og:title", content: "Cash Flow Forecast — RocketLedger" },
      { property: "og:description", content: "Project your cash flow and model scenarios." },
    ],
  }),
  component: ForecastPage,
});

const PERIODS = [
  { label: "7 Days", days: 7 },
  { label: "14 Days", days: 14 },
  { label: "30 Days", days: 30 },
  { label: "60 Days", days: 60 },
  { label: "90 Days", days: 90 },
];

function ForecastPage() {
  const { state } = useFinance();
  const [days, setDays] = useState(30);
  const [extraIncome, setExtraIncome] = useState(0);
  const [extraExpense, setExtraExpense] = useState(0);
  const [extraDebt, setExtraDebt] = useState(0);

  const startCash = dashboardCash(state);
  const baseForecast = useMemo(() => cashFlowForecast(state, days), [state, days]);
  const scenarioForecast = useMemo(() => {
    return baseForecast.map((d) => {
      const dayIdx = daysBetween(todayISO(), d.date);
      // spread scenario adjustments across the period
      const incAdj = extraIncome > 0 ? Math.round(extraIncome / days) : 0;
      const expAdj = extraExpense > 0 ? Math.round(extraExpense / days) : 0;
      const debtAdj = extraDebt > 0 ? Math.round(extraDebt / days) : 0;
      return { ...d, balance: d.balance + (incAdj - expAdj - debtAdj) * (dayIdx + 1) };
    });
  }, [baseForecast, extraIncome, extraExpense, extraDebt, days]);

  const totalInflow = baseForecast.reduce((s, d) => s + d.inflow, 0);
  const totalOutflow = baseForecast.reduce((s, d) => s + d.outflow, 0);
  const endingCash = baseForecast.length
    ? baseForecast[baseForecast.length - 1]!.balance
    : startCash;
  const lowest = lowestProjectedCash(state, days);
  const shortfallDates = baseForecast.filter((d) => d.balance < 0);

  const chartData = scenarioForecast
    .filter((_, i) => i % Math.max(1, Math.floor(days / 12)) === 0)
    .map((d) => ({
      label: shortDate(d.date).slice(0, 6),
      balance: d.balance,
    }));

  return (
    <AppLayout title="Cash Flow Forecast" description="Project your cash position">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Button
            key={p.days}
            size="sm"
            variant={days === p.days ? "default" : "outline"}
            onClick={() => setDays(p.days)}
          >
            {p.label}
          </Button>
        ))}
        <div className="flex-1" />
        <AffordabilityButton label="Can I Afford It?" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Starting Cash"
          value={money(startCash)}
          tone="info"
          icon={<DollarSign className="h-5 w-5" />}
        />
        <StatCard
          label="Expected Inflows"
          value={money(totalInflow)}
          tone="positive"
          icon={<TrendingUp className="h-5 w-5" />}
          sub="Income & deposits"
        />
        <StatCard
          label="Expected Outflows"
          value={money(totalOutflow)}
          tone="negative"
          icon={<TrendingDown className="h-5 w-5" />}
          sub="Bills & payments"
        />
        <StatCard
          label="Projected Ending"
          value={money(endingCash)}
          tone={endingCash >= 0 ? "positive" : "negative"}
          sub={shortDate(baseForecast[baseForecast.length - 1]?.date || todayISO())}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard
            title={`${days}-Day Cash Balance Projection`}
            action={<Badge variant="secondary">Forecast</Badge>}
          >
            <CashFlowArea data={chartData} />
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
              {lowest.amount < 0 ? (
                <AlertTriangle className="h-4 w-4 text-destructive" />
              ) : (
                <DollarSign className="h-4 w-4 text-info" />
              )}
              <span className="text-muted-foreground">
                Lowest projected:{" "}
                <span
                  className={
                    lowest.amount < 0
                      ? "font-semibold text-destructive"
                      : "font-semibold text-foreground"
                  }
                >
                  {money(lowest.amount)}
                </span>
                {lowest.date && ` around ${shortDate(lowest.date)}`}
              </span>
            </div>
            {shortfallDates.length > 0 && (
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4" /> Potential shortfall on {shortfallDates.length}{" "}
                day{shortfallDates.length > 1 ? "s" : ""}.
              </div>
            )}
          </SectionCard>
        </div>
        <SectionCard title="Scenario Modeler">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Extra income (+)</Label>
              <Input
                type="number"
                step="50"
                value={extraIncome ? extraIncome / 100 : ""}
                onChange={(e) =>
                  setExtraIncome(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Extra expense (−)</Label>
              <Input
                type="number"
                step="50"
                value={extraExpense ? extraExpense / 100 : ""}
                onChange={(e) =>
                  setExtraExpense(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Extra debt payments (−)</Label>
              <Input
                type="number"
                step="50"
                value={extraDebt ? extraDebt / 100 : ""}
                onChange={(e) => setExtraDebt(Math.round((parseFloat(e.target.value) || 0) * 100))}
                placeholder="0.00"
              />
            </div>
            <div className="rounded-lg bg-muted p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Scenario ending</span>
                <span className="font-semibold">
                  {money(scenarioForecast[scenarioForecast.length - 1]?.balance || 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Δ vs base</span>
                <span
                  className={`font-semibold ${(scenarioForecast[scenarioForecast.length - 1]?.balance || 0) - endingCash >= 0 ? "text-success" : "text-destructive"}`}
                >
                  {money(
                    (scenarioForecast[scenarioForecast.length - 1]?.balance || 0) - endingCash,
                  )}
                </span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Forecasts are estimates based on scheduled income and bills — not guaranteed.
            </p>
          </div>
        </SectionCard>
      </div>

      <div className="mt-4">
        <SectionCard title="Daily Breakdown">
          <div className="max-h-64 space-y-1 overflow-y-auto scrollbar-thin">
            {baseForecast
              .filter((d) => d.inflow > 0 || d.outflow > 0)
              .map((d) => (
                <div
                  key={d.date}
                  className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-border px-3 py-2 text-sm"
                >
                  <span className="text-muted-foreground">{shortDate(d.date)}</span>
                  <div className="flex flex-wrap justify-end gap-2 sm:gap-4">
                    {d.inflow > 0 && <span className="text-success">+{moneyShort(d.inflow)}</span>}
                    {d.outflow > 0 && (
                      <span className="text-destructive">−{moneyShort(d.outflow)}</span>
                    )}
                    <span className="font-medium tabular-nums text-foreground">
                      {money(d.balance)}
                    </span>
                  </div>
                </div>
              ))}
            {!baseForecast.some((d) => d.inflow > 0 || d.outflow > 0) && (
              <div className="py-4 text-center text-sm text-muted-foreground">
                No scheduled events in this period.
              </div>
            )}
          </div>
        </SectionCard>
      </div>
    </AppLayout>
  );
}
