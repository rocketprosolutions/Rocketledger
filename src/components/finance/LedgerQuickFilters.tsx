// Quick-filter chips + balance sparkline for the ledger. Extracted so the
// route module stays lean.
import { LedgerSparkline } from "@/components/finance/LedgerSparkline";
import { money } from "@/lib/finance/money";
import type { LedgerEntry } from "@/lib/finance/ledger";

const CHIPS: [string, string][] = [
  ["", "All"],
  ["today", "Today"],
  ["this-month", "This Month"],
  ["last-7", "Last 7 Days"],
  ["unconfirmed", "Unconfirmed"],
  ["overdue", "Overdue Bills"],
];

export function LedgerQuickFilters({
  quickFilter,
  setQuickFilter,
  allEntries,
  runningBalance,
}: {
  quickFilter: string;
  setQuickFilter: (v: string) => void;
  allEntries: LedgerEntry[];
  runningBalance: number;
}) {
  const sparkValues = allEntries
    .filter((e) => e.netRunningBalance !== null && e.netRunningBalance !== undefined)
    .map((e) => e.netRunningBalance ?? 0);

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {CHIPS.map(([id, label]) => (
        <button
          key={id}
          onClick={() => setQuickFilter(id)}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            quickFilter === id
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
          }`}
        >
          {label}
        </button>
      ))}
      {sparkValues.length > 1 && (
        <div className="ml-auto flex items-center gap-2 rounded-lg border border-border bg-muted/20 px-3 py-1">
          <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Balance
          </span>
          <LedgerSparkline
            values={sparkValues}
            width={120}
            height={28}
            positive={runningBalance >= 0}
          />
          <span className="text-xs font-semibold tabular-nums text-foreground">
            {money(runningBalance)}
          </span>
        </div>
      )}
    </div>
  );
}
