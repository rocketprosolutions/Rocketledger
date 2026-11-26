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
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { generateInsights } from "@/lib/finance/selectors";
import { AppLayout } from "@/components/finance/AppLayout";
import { SectionCard, EmptyState } from "@/components/finance/widgets";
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
  const cats = [...new Set(insights.map((i) => i.category))];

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
      ) : (
        <EmptyState
          title="No insights yet"
          description="Add income, expenses, bills, and debt records to generate personalized insights from your data."
        />
      )}

      <div className="mt-6">
        <SectionCard title="Insight Categories">
          {cats.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {cats.map((c) => {
                const count = insights.filter((i) => i.category === c).length;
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
