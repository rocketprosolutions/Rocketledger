// Upcoming-obligations widget — a 7-day timeline of paydays, bills, debt
// payments, and savings contributions with a running projected balance after
// each event. Shown on the dashboard.
import { Link } from "@tanstack/react-router";
import { CalendarClock, ArrowUpRight, ArrowDownRight, Wallet } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { obligationsWithBalance } from "@/lib/finance/obligations";
import { money } from "@/lib/finance/money";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function UpcomingObligationsWidget() {
  const { state } = useFinance();
  const { rows, starting } = obligationsWithBalance(state, 7);

  if (!rows.length) {
    return (
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-foreground">Next 7 Days</h3>
          <CalendarClock className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
          No income or bills due in the next 7 days.
        </div>
      </Card>
    );
  }

  const lowest = Math.min(...rows.map((r) => r.runningBalance));

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-foreground">Next 7 Days</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {rows.length} events
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Wallet className="h-3.5 w-3.5" />
          Start:{" "}
          <span className="font-semibold tabular-nums text-foreground">{money(starting)}</span>
        </div>
      </div>

      <div className="space-y-1.5">
        {rows.map((r) => {
          const inflow = r.amount > 0;
          return (
            <Link
              key={r.id}
              to={
                r.type === "bill"
                  ? "/bills"
                  : r.type === "debt"
                    ? "/debt"
                    : r.type === "savings"
                      ? "/savings"
                      : r.type === "income"
                        ? "/income"
                        : "/ledger"
              }
              className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  inflow ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
                )}
              >
                {inflow ? (
                  <ArrowUpRight className="h-4 w-4" />
                ) : (
                  <ArrowDownRight className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">{r.label}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {r.sub} · {r.daysAway}d
                </div>
              </div>
              <div className="text-right">
                <div
                  className={cn(
                    "text-sm font-semibold tabular-nums",
                    inflow ? "text-success" : "text-destructive",
                  )}
                >
                  {inflow ? "+" : ""}
                  {money(r.amount)}
                </div>
                <div className="text-[10px] tabular-nums text-muted-foreground">
                  bal {money(r.runningBalance)}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs">
        <span className="text-muted-foreground">Lowest projected balance</span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            lowest < 0 ? "text-destructive" : "text-foreground",
          )}
        >
          {money(lowest)}
        </span>
      </div>
    </Card>
  );
}
