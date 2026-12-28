// Spending by Category — scoped to the dashboard's reporting date range.
//
// Extracted from the dashboard route so the card, the period bar and the
// command center all read the same selected range from one place.
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useFinance } from "@/lib/finance/store";
import { spendingByCategoryRange } from "@/lib/finance/dashboard-metrics";
import { money } from "@/lib/finance/money";
import { useDashboardRange } from "./DashboardPeriodBar";
import { SectionCard } from "./widgets";
import { CategoryDonut } from "./charts";
import { Badge } from "@/components/ui/badge";

const PALETTE = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

export function DashboardSpendingCard() {
  const { state } = useFinance();
  const range = useDashboardRange();

  const rows = useMemo(() => spendingByCategoryRange(state, range), [state, range]);
  const total = useMemo(() => rows.reduce((s, c) => s + c.amount, 0), [rows]);
  const data = useMemo(
    () =>
      rows.slice(0, 6).map((c, i) => {
        const cat = state.categories.find((x) => x.id === c.categoryId);
        return {
          name: c.name,
          value: c.amount,
          color: cat?.color || PALETTE[i % PALETTE.length] || "var(--color-chart-1)",
        };
      }),
    [rows, state.categories],
  );

  return (
    <SectionCard
      title={
        <Link to="/expenses" className="hover:text-primary transition-colors">
          Spending by Category
        </Link>
      }
      action={<Badge variant="secondary">{range.label}</Badge>}
    >
      {data.length ? (
        <>
          <CategoryDonut data={data} />
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-xs">
            <span className="text-muted-foreground">Total spending</span>
            <span className="font-semibold tabular-nums text-foreground">{money(total)}</span>
          </div>
        </>
      ) : (
        <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
          No spending in this period
        </div>
      )}
    </SectionCard>
  );
}
