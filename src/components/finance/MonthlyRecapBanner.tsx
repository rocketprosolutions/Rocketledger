// Monthly recap banner — shows last month vs this month side-by-side with
// delta arrows for income, expenses, savings, debt, and net worth. A toggle
// lets the user dismiss it for the session.
import { useState } from "react";
import { ChevronUp, ChevronDown, X, TrendingUp, TrendingDown } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { monthlyRecap } from "@/lib/finance/recap";
import { money } from "@/lib/finance/money";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

export function MonthlyRecapBanner() {
  const { state } = useFinance();
  const { rows, hasData } = monthlyRecap(state);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || !hasData) return null;

  return (
    <Card className="mb-4 overflow-hidden border-primary/20 bg-gradient-to-r from-primary/5 to-transparent p-0">
      <div className="flex items-center justify-between gap-2 border-b border-border/50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" />
          <h3 className="font-display text-sm font-semibold text-foreground">Monthly Recap</h3>
          <span className="text-xs text-muted-foreground">This month vs last month</span>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Dismiss recap"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-px bg-border/50 sm:grid-cols-3 lg:grid-cols-5">
        {rows.map((r) => {
          const up = r.delta > 0;
          const down = r.delta < 0;
          const good = up ? r.goodWhenUp : !r.goodWhenUp;
          const flat = r.delta === 0;
          return (
            <div key={r.label} className="bg-card px-3 py-3">
              <div className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                {r.label}
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-display text-base font-bold tabular-nums text-foreground">
                  {money(r.thisMonth)}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-xs">
                {flat ? (
                  <span className="text-muted-foreground">no change</span>
                ) : (
                  <span
                    className={cn(
                      "flex items-center gap-0.5 font-medium tabular-nums",
                      good ? "text-success" : "text-destructive",
                    )}
                  >
                    {up ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    {money(Math.abs(r.delta))}
                    {!isNaN(r.pct) && (
                      <span className="text-muted-foreground">({Math.abs(r.pct).toFixed(0)}%)</span>
                    )}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
