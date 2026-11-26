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
  return (
    <>
      <div className="mb-4 rounded-lg border border-info/20 bg-info/5 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Ledger balances:</span>
          <span>
            <span className="font-medium text-foreground">Running Balance</span> — only confirmed
            transactions (moves when you ✓ a row)
          </span>
          <span>
            <span className="font-medium text-foreground">Projected Balance</span> — includes all
            pending transactions (what your balance will be once they clear)
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="Confirmed Balance"
          value={money(runningBalance)}
          tone={runningBalance >= 0 ? "positive" : "negative"}
          icon={<BookOpen className="h-5 w-5" />}
          sub={`${confirmedCount} of ${total} confirmed`}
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
