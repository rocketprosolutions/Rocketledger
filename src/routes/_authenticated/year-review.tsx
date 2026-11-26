import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, monthLabel } from "@/lib/finance/money";
import { yearInReview } from "@/lib/finance/year-review";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { IncomeExpenseBar } from "@/components/finance/charts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/year-review")({
  head: () => ({
    meta: [
      { title: "Year in Review — RocketLedger" },
      {
        name: "description",
        content: "An animated annual recap of your income, spending, savings and debt progress.",
      },
      { property: "og:title", content: "Year in Review — RocketLedger" },
      { property: "og:description", content: "Your financial year at a glance." },
    ],
  }),
  component: YearReviewPage,
});

function YearReviewPage() {
  const { state } = useFinance();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const r = yearInReview(state, year);

  const fade = (i: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: i * 0.08, duration: 0.4 },
  });

  return (
    <AppLayout
      title="Year in Review"
      description={`${year} — your financial year at a glance`}
      actions={
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" onClick={() => setYear((y) => y - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-display text-lg font-bold">{year}</span>
          <Button
            size="icon"
            variant="outline"
            onClick={() => setYear((y) => y + 1)}
            disabled={year >= now.getFullYear()}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      {!r.hasData ? (
        <EmptyState
          title={`No data for ${year}`}
          description="Add income and expenses to see your year in review."
          action={
            <Button asChild>
              <Link to="/">Go to Dashboard</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <motion.div {...fade(0)}>
              <StatCard
                label="Total Earned"
                value={money(r.totalIncome)}
                tone="positive"
                icon={<TrendingUp className="h-5 w-5" />}
              />
            </motion.div>
            <motion.div {...fade(1)}>
              <StatCard
                label="Total Spent"
                value={money(r.totalExpenses)}
                tone="negative"
                icon={<TrendingDown className="h-5 w-5" />}
              />
            </motion.div>
            <motion.div {...fade(2)}>
              <StatCard
                label="Saved"
                value={money(r.totalSaved)}
                tone="info"
                icon={<PiggyBank className="h-5 w-5" />}
              />
            </motion.div>
            <motion.div {...fade(3)}>
              <StatCard
                label="Debt Paid Down"
                value={money(r.debtPaid)}
                tone="positive"
                icon={<Trophy className="h-5 w-5" />}
              />
            </motion.div>
          </div>

          <motion.div {...fade(4)} className="mt-4">
            <SectionCard
              title={
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" /> Monthly Trend
                </span>
              }
              action={
                <Badge
                  variant="secondary"
                  className={r.net >= 0 ? "text-success" : "text-destructive"}
                >
                  Net {money(r.net)}
                </Badge>
              }
            >
              <IncomeExpenseBar data={r.chartData} />
            </SectionCard>
          </motion.div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <motion.div {...fade(5)}>
              <SectionCard title="Best Month">
                <div className="text-2xl font-bold text-success">
                  {monthLabel(year, r.bestMonth)}
                </div>
                <div className="text-sm text-muted-foreground">
                  {money(Math.max(...r.chartData.map((d) => d.income)))} earned
                </div>
              </SectionCard>
            </motion.div>
            <motion.div {...fade(6)}>
              <SectionCard title="Highest Spending">
                <div className="text-2xl font-bold text-destructive">
                  {monthLabel(year, r.worstMonth)}
                </div>
                <div className="text-sm text-muted-foreground">
                  {money(Math.max(...r.chartData.map((d) => d.expenses)))} spent
                </div>
              </SectionCard>
            </motion.div>
            <motion.div {...fade(7)}>
              <SectionCard title="Top Category">
                <div className="text-2xl font-bold text-foreground">{r.topCategory.name}</div>
                <div className="text-sm text-muted-foreground">
                  {money(r.topCategory.amount)} across the year
                </div>
              </SectionCard>
            </motion.div>
          </div>
        </>
      )}
    </AppLayout>
  );
}
