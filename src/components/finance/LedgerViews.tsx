// Ledger table primitives shared by the ledger route and the three view
// components: the view-mode list, the sortable field types, and the entry
// sorter. The view components themselves live in LedgerDetailView /
// LedgerCompactView / LedgerGroupedView — this module deliberately holds no
// second copy of them, so a fix can never land in only one of two tables.
import { CalendarDays, FlaskConical, LayoutGrid, Rows3 } from "lucide-react";
import type { LedgerEntry } from "@/lib/finance/ledger";
import {
  DEFAULT_COLUMNS,
  type ColumnToggles,
  type SortDir,
  type SortField,
  type ViewMode,
} from "@/components/finance/LedgerShared";

export type { ColumnToggles, SortDir, SortField, ViewMode };
export { DEFAULT_COLUMNS };

export const VIEW_MODES: { value: ViewMode; label: string; icon: typeof Rows3 }[] = [
  { value: "detail", label: "Detailed table", icon: Rows3 },
  { value: "compact", label: "Compact register", icon: LayoutGrid },
  { value: "grouped", label: "Grouped by day", icon: CalendarDays },
  { value: "simulation", label: "Simulation", icon: FlaskConical },
];

/** Sort entries by a field. Running balances were already computed in
 *  chronological order, so they remain correct after reordering. Opening
 *  balances always stay pinned to the very top.
 *
 *  Rows are NOT grouped by settled/pending. A ledger is a chronological
 *  register: grouping settled rows above pending ones pushed a transaction
 *  dated today below rows dated months in the future, so a freshly added
 *  income or bill looked like it had never been recorded. Sorting purely by
 *  date keeps every row where the user expects to find it, and the
 *  display-order running balance still reads correctly top-to-bottom because
 *  pending rows simply carry the previous balance forward. */
export function sortEntries(entries: LedgerEntry[], field: SortField, dir: SortDir): LedgerEntry[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...entries].sort((a, b) => {
    if (a.type === "opening" && b.type !== "opening") return -1;
    if (b.type === "opening" && a.type !== "opening") return 1;
    let cmp = 0;
    switch (field) {
      case "date":
        cmp = a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
        break;
      case "type":
        cmp = a.type.localeCompare(b.type) || a.date.localeCompare(b.date);
        break;
      case "description":
        cmp = a.description.localeCompare(b.description) || a.date.localeCompare(b.date);
        break;
      case "category":
        cmp = a.category.localeCompare(b.category) || a.date.localeCompare(b.date);
        break;
      case "account":
        cmp =
          (a.accountName ?? "").localeCompare(b.accountName ?? "") || a.date.localeCompare(b.date);
        break;
      case "amount":
        cmp = a.amount - b.amount || a.date.localeCompare(b.date);
        break;
      case "balance":
        cmp =
          (a.netRunningBalance ?? 0) - (b.netRunningBalance ?? 0) || a.date.localeCompare(b.date);
        break;
      case "projected":
        // Previously fell through to the date default, so clicking a projected
        // header silently did nothing. Sort by the projected balance instead.
        cmp = (a.projectedBalance ?? 0) - (b.projectedBalance ?? 0) || a.date.localeCompare(b.date);
        break;
      default:
        cmp = a.date.localeCompare(b.date);
    }
    return cmp * sign;
  });
}
