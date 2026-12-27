// Ledger summary: running + projected balance computations and the
// stat-card banner shown above the ledger table. Extracted from the
// ledger route so the route module stays lean.
import { useMemo } from "react";
import { BookOpen, CalendarDays, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import type { LedgerEntry, LedgerSummary } from "@/lib/finance/ledger";
import { money } from "@/lib/finance/money";
import { StatCard } from "@/components/finance/widgets";

/** Last non-null running + projected balance across the full (unfiltered) ledger. */
export function useLedgerBalances(allEntries: LedgerEntry[]) {
  const runningBalance = useMemo(() => {
    for (let i = allEntries.length - 1; i >= 0; i--) {
      const nb = allEntries[i]?.netRunningBalance;
      if (nb !== null && nb !== undefined) return nb;
    }
    return 0;
  }, [allEntries]);
  const projectedBalance = useMemo(() => {
    for (let i = allEntries.length - 1; i >= 0; i--) {
      const pb = allEntries[i]?.projectedBalance;
      if (pb !== null && pb !== undefined) return pb;
    }
    return 0;
  }, [allEntries]);
  return { runningBalance, projectedBalance };
}

export function LedgerSummarySection({
  allEntries,
  summary,
  confirmedCount,
  total,
}: {
  allEntries: LedgerEntry[];
  summary: LedgerSummary;
  confirmedCount: number;
  total: number;
}) {
  const { runningBalance, projectedBalance } = useLedgerBalances(allEntries);
  // Rows whose money has actually moved — the set that drives the running
  // balance. Counted from the entries themselves (not the confirm checkbox),
  // so the figure stays honest even if a confirmation id went stale.
  const settledCount = useMemo(() => allEntries.filter((e) => e.counts).length, [allEntries]);
  return (
    <>
      <div className="mb-4 rounded-lg border border-info/20 bg-info/5 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground sm:gap-x-6 sm:text-xs">
          <span className="font-medium text-foreground">Ledger balances:</span>
          <span>
            <span className="font-medium text-foreground">Running</span> — money that has moved
          </span>
          <span>
            <span className="font-medium text-foreground">Projected</span> — includes pending
          </span>
        </div>
      </div>
      {/* Five cards only once there is room for them: at lg (1024–1535px) five
          columns squeezed the labels and clipped the figures. */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 2xl:grid-cols-5">
        <StatCard
          label="Running Balance"
          value={money(runningBalance)}
          tone={runningBalance >= 0 ? "positive" : "negative"}
          icon={<BookOpen className="h-5 w-5" />}
          sub={`${settledCount} of ${total} settled · ${confirmedCount} confirmed`}
        />
        <StatCard
          label="Projected Balance"
          value={money(projectedBalance)}
          tone={projectedBalance >= 0 ? "positive" : "negative"}
          icon={<CalendarDays className="h-5 w-5" />}
          sub="If all pending clear"
        />
        <StatCard
          label="Total Inflow"
          value={money(summary.totalIn)}
          tone="positive"
          icon={<ArrowDownToLine className="h-5 w-5" />}
        />
        <StatCard
          label="Total Outflow"
          value={money(summary.totalOut)}
          tone="negative"
          icon={<ArrowUpFromLine className="h-5 w-5" />}
        />
        <StatCard
          label="Net Movement"
          value={money(summary.net)}
          tone={summary.net >= 0 ? "positive" : "negative"}
          icon={<BookOpen className="h-5 w-5" />}
        />
      </div>
    </>
  );
}
