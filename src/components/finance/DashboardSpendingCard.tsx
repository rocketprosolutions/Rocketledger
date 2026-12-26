// Spending by Category — scoped to the dashboard's reporting date range.
//
// Extracted from the dashboard route so the card, the period bar and the
// command center all read the same selected range from one place.
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useFinance } from "@/lib/finance/store";
import { spendingByCategoryRange } from "@/lib/finance/dashboard-metrics";
import { useDashboardRange } from "./DashboardPeriodBar";
import { SectionCard } from "./widgets";
import { CategoryDonut } from "./charts";
import { Badge } from "@/components/ui/badge";

export function DashboardSpendingCard() {
  const { state } = useFinance();
  const range = useDashboardRange();

  const data = useMemo(
    () =>
      spendingByCategoryRange(state, range)
        .slice(0, 6)
        .map((c) => {
          const cat = state.categories.find((x) => x.id === c.categoryId);
          return { name: cat?.name || "Other", value: c.amount, color: cat?.color || "#94a3b8" };
        }),
    [state, range],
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
        <CategoryDonut data={data} />
      ) : (
        <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
          No spending in this period
        </div>
      )}
    </SectionCard>
  );
}
