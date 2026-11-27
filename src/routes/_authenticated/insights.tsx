import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Lightbulb,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Info,
  CheckCircle2,
  Target,
  CreditCard,
  Sparkles,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { generateInsights } from "@/lib/finance/selectors";
import { generateAdvisoryInsights } from "@/lib/finance/advisory-insights";
import { generateSmartInsights, lastYearComparison } from "@/lib/finance/smart-insights";
import { money } from "@/lib/finance/money";
import { AppLayout } from "@/components/finance/AppLayout";
import { SectionCard, EmptyState, StatCard } from "@/components/finance/widgets";
import { WeeklySummaryCard } from "@/components/finance/WeeklySummaryCard";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/insights")({
  head: () => ({
    meta: [
      { title: "Financial Insights — RocketLedger" },
      {
        name: "description",
        content:
          "AI-assisted insights generated from your real financial data, clearly labeled as estimates.",
      },
      { property: "og:title", content: "Financial Insights — RocketLedger" },
      { property: "og:description", content: "Insights from your financial data." },
    ],
  }),
  component: InsightsPage,
});

const SEVERITY = {
  critical: {
    icon: AlertTriangle,
    color: "text-destructive",
    bg: "bg-destructive/10 border-destructive/30",
    label: "Critical",
  },
  warning: {
    icon: TrendingDown,
    color: "text-warning",
    bg: "bg-warning/10 border-warning/30",
    label: "Warning",
  },
  info: { icon: Info, color: "text-info", bg: "bg-info/10 border-info/30", label: "Info" },
  positive: {
    icon: CheckCircle2,
    color: "text-success",
    bg: "bg-success/10 border-success/30",
    label: "Positive",
  },
};

function InsightsPage() {
  const { state } = useFinance();
  const insights = useMemo(() => generateInsights(state), [state]);
  const advisory = useMemo(() => generateAdvisoryInsights(state), [state]);
  const smart = useMemo(() => generateSmartInsights(state), [state]);
  const yoy = useMemo(() => lastYearComparison(state), [state]);
  const allInsights = [...insights, ...advisory];
  const cats = [...new Set(allInsights.map((i) => i.category))];

  return (
    <AppLayout title="Financial Insights" description="AI-assisted analysis of your data">
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <WeeklySummaryCard />
        </div>
        <div className="rounded-lg border border-info/30 bg-info/5 px-4 py-3 text-sm text-muted-foreground">
          <Lightbulb className="mr-2 inline h-4 w-4 text-info" />
          Insights are generated from your actual stored data. Calculations are factual; suggestions
          are estimates, not financial advice or guarantees.
        </div>
      </div>

      {/* This time last year comparison */}
      <div className="mb-6 grid gap-4 lg:grid-cols-4">
        <StatCard
          label={`Income vs ${yoy.label}`}
          value={money(yoy.thisIncome)}
          tone={yoy.incomeDiffPct >= 0 ? "positive" : "negative"}
          sub={
            yoy.lastIncome > 0
              ? `${yoy.incomeDiffPct >= 0 ? "+" : ""}${yoy.incomeDiffPct.toFixed(0)}% vs last year`
              : "no prior-year data"
          }
        />
        <StatCard
          label={`Spending vs ${yoy.label}`}
          value={money(yoy.thisExpenses)}
          tone={yoy.expenseDiffPct <= 0 ? "positive" : "negative"}
          sub={
            yoy.lastExpenses > 0
              ? `${yoy.expenseDiffPct >= 0 ? "+" : ""}${yoy.expenseDiffPct.toFixed(0)}% vs last year`
              : "no prior-year data"
          }
        />
        <StatCard
          label="Net this month"
          value={money(yoy.thisIncome - yoy.thisExpenses)}
          tone={yoy.thisIncome - yoy.thisExpenses >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Smart alerts"
          value={String(smart.length)}
          tone={smart.length > 0 ? "warning" : "positive"}
          sub={
            smart.length
              ? `${smart.filter((s) => s.severity === "warning").length} need attention`
              : "all clear"
          }
        />
      </div>

      {/* Smart insights — anomaly detection, YoY, trends */}
      {smart.length > 0 && (
        <div className="mb-6">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-semibold text-foreground">Smart Insights</h2>
            <Badge variant="secondary" className="text-[10px]">
              auto-detected
            </Badge>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {smart.map((ins) => {
              const s = SEVERITY[ins.severity];
              const Icon = s.icon;
              return (
                <div key={ins.id} className={`rounded-xl border p-4 ${s.bg}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-5 w-5 ${s.color}`} />
                      <h3 className="font-display text-sm font-semibold text-foreground">
                        {ins.title}
                      </h3>
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {ins.category}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{ins.detail}</p>
                  {ins.metric && (
                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <span className="font-semibold tabular-nums text-foreground">
                        {ins.metric.value}
                      </span>
                      {ins.metric.trend !== undefined && (
                        <span
                          className={`flex items-center gap-0.5 ${ins.metric.trend >= 0 ? "text-destructive" : "text-success"}`}
                        >
                          {ins.metric.trend >= 0 ? (
                            <TrendingUp className="h-3 w-3" />
                          ) : (
                            <TrendingDown className="h-3 w-3" />
                          )}
                          {Math.abs(ins.metric.trend)}%
                        </span>
                      )}
                      <span className="text-muted-foreground">· {ins.metric.label}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Advisory & knowledge — savings rate, debt health, cash runway, net worth, tax, education */}
      {advisory.length > 0 && (
        <div className="mb-6">
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-semibold text-foreground">
              Advisory &amp; Knowledge
            </h2>
            <Badge variant="secondary" className="text-[10px]">
              from your data
            </Badge>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {advisory.map((ins) => {
              const s = SEVERITY[ins.severity];
              const Icon = s.icon;
              return (
                <div key={ins.id} className={`rounded-xl border p-4 ${s.bg}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-5 w-5 ${s.color}`} />
                      <h3 className="font-display text-sm font-semibold text-foreground">
                        {ins.title}
                      </h3>
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {ins.category}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{ins.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {insights.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {insights.map((ins) => {
            const s = SEVERITY[ins.severity];
            const Icon = s.icon;
            return (
              <div key={ins.id} className={`rounded-xl border p-4 ${s.bg}`}>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-5 w-5 ${s.color}`} />
                    <h3 className="font-display text-sm font-semibold text-foreground">
                      {ins.title}
                    </h3>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    {ins.category}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{ins.detail}</p>
              </div>
            );
          })}
        </div>
      ) : advisory.length === 0 ? (
        <EmptyState
          title="No insights yet"
          description="Add income, expenses, bills, and debt records to generate personalized insights from your data."
        />
      ) : null}

      <div className="mt-6">
        <SectionCard title="Insight Categories">
          {cats.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {cats.map((c) => {
                const count = allInsights.filter((i) => i.category === c).length;
                return (
                  <div key={c} className="rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2">
                      {c.includes("Budget") ? (
                        <Target className="h-4 w-4 text-warning" />
                      ) : c.includes("Debt") ? (
                        <CreditCard className="h-4 w-4 text-destructive" />
                      ) : c.includes("Savings") ? (
                        <TrendingUp className="h-4 w-4 text-success" />
                      ) : (
                        <Info className="h-4 w-4 text-info" />
                      )}
                      <span className="text-sm font-medium text-foreground">{c}</span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {count} insight{count > 1 ? "s" : ""}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No categories yet.</div>
          )}
        </SectionCard>
      </div>
    </AppLayout>
  );
}
