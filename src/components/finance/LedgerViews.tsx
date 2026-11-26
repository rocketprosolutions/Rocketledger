// Ledger presentation components: sortable headers, multi-select, inline
// editing, keyboard-focus highlighting, and three view modes (detailed table,
// compact register, grouped-by-day). Shared with the ledger route to keep
// the route module lean.
import { useMemo } from "react";
import {
  Pencil,
  Check,
  CalendarDays,
  Rows3,
  LayoutGrid,
  StickyNote,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { money, shortDate } from "@/lib/finance/money";
import { ledgerTypeLabel, type LedgerType, type LedgerEntry } from "@/lib/finance/ledger";
import { LedgerTags } from "@/components/finance/LedgerNoteTagDialog";
import { InlineCell } from "@/components/finance/LedgerInlineCell";
import type { InlineField } from "@/components/finance/LedgerInlineTypes";

export type { InlineField };

export type ViewMode = "detail" | "compact" | "grouped";
export type SortField =
  "date" | "type" | "description" | "category" | "account" | "amount" | "balance" | "projected";
export type SortDir = "asc" | "desc";

export interface ColumnToggles {
  date: boolean;
  type: boolean;
  description: boolean;
  category: boolean;
  account: boolean;
  in: boolean;
  out: boolean;
  balance: boolean;
  projected: boolean;
  actual: boolean;
}

export const DEFAULT_COLUMNS: ColumnToggles = {
  date: true,
  type: true,
  description: true,
  category: true,
  account: true,
  in: true,
  out: true,
  balance: true,
  projected: true,
  actual: false,
};

export const VIEW_MODES: { value: ViewMode; label: string; icon: typeof Rows3 }[] = [
  { value: "detail", label: "Detailed table", icon: Rows3 },
  { value: "compact", label: "Compact register", icon: LayoutGrid },
  { value: "grouped", label: "Grouped by day", icon: CalendarDays },
];

export const TYPE_BADGE: Record<LedgerType, string> = {
  income: "bg-success/15 text-success",
  expense: "bg-destructive/15 text-destructive",
  bill: "bg-destructive/15 text-destructive",
  "transfer-in": "bg-info/15 text-info",
  "transfer-out": "bg-warning/15 text-warning-foreground",
  "debt-payment": "bg-destructive/15 text-destructive",
  savings: "bg-primary/15 text-primary",
  tax: "bg-muted text-muted-foreground",
  refund: "bg-success/15 text-success",
  adjustment: "bg-muted text-muted-foreground",
  opening: "bg-muted text-muted-foreground",
};

/** Sort entries by a field. Running balances were already computed in
 *  chronological order, so they remain correct after reordering. Opening
 *  balances always stay pinned to the very top, and confirmed transactions
 *  group above unconfirmed ones — each group then ordered by the active sort. */
export function sortEntries(entries: LedgerEntry[], field: SortField, dir: SortDir): LedgerEntry[] {
  const sign = dir === "asc" ? 1 : -1;
  const tier = (e: LedgerEntry) => (e.type === "opening" ? 0 : e.confirmed ? 1 : 2);
  return [...entries].sort((a, b) => {
    if (tier(a) !== tier(b)) return tier(a) - tier(b);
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
      default:
        cmp = a.date.localeCompare(b.date);
    }
    return cmp * sign;
  });
}

interface RowHandlers {
  onConfirm: (id: string) => void;
  onUnconfirm: (id: string) => void;
  onEdit: (e: LedgerEntry) => void;
  onNote: (e: LedgerEntry) => void;
  onInlineEdit: (e: LedgerEntry, field: InlineField, value: string | number) => void;
  noteFor: (id: string) => string;
  tagsFor: (id: string) => string[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  focusedId?: string | null;
  onRowFocus?: (id: string) => void;
}

function SelectCheckbox({
  checked,
  onChange,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: () => void;
  "aria-label"?: string;
}) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
      aria-label={ariaLabel}
      className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-primary"
    />
  );
}

export function ConfirmButton({
  confirmed,
  onConfirm,
  onUnconfirm,
}: {
  confirmed: boolean;
  onConfirm: () => void;
  onUnconfirm: () => void;
}) {
  return (
    <Button
      size="icon"
      variant={confirmed ? "secondary" : "outline"}
      className={`h-8 w-8 shrink-0 ${
        confirmed
          ? "bg-success/20 text-success ring-1 ring-success/40 hover:bg-success/30"
          : "text-muted-foreground hover:bg-accent"
      }`}
      onClick={(e) => {
        e.stopPropagation();
        if (confirmed) onUnconfirm();
        else onConfirm();
      }}
      title={confirmed ? "Confirmed — click to unconfirm" : "Mark as confirmed"}
      aria-pressed={confirmed}
    >
      <Check className="h-4 w-4" />
    </Button>
  );
}

function SortHeader({
  field,
  label,
  current,
  dir,
  onSort,
  align = "left",
}: {
  field: SortField;
  label: string;
  current: SortField;
  dir: SortDir;
  onSort: (f: SortField) => void;
  align?: "left" | "right";
}) {
  const active = current === field;
  return (
    <th className={`px-2 py-2 ${align === "right" ? "text-right" : "text-left"}`}>
      <button
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-0.5 text-xs font-medium uppercase tracking-wide transition-colors hover:text-foreground ${
          active ? "text-foreground" : "text-muted-foreground"
        } ${align === "right" ? "flex-row-reverse" : ""}`}
      >
        {label}
        {active &&
          (dir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
      </button>
    </th>
  );
}

export function DetailView({
  entries,
  columns,
  today,
  onConfirm,
  onUnconfirm,
  onEdit,
  onNote,
  onInlineEdit,
  noteFor,
  tagsFor,
  selectedIds,
  onToggleSelect,
  focusedId,
  onRowFocus,
  sortField,
  sortDir,
  onSort,
  onSelectAll,
}: RowHandlers & {
  entries: LedgerEntry[];
  columns: ColumnToggles;
  today?: string;
  sortField: SortField;
  sortDir: SortDir;
  onSort: (f: SortField) => void;
  onSelectAll: () => void;
}) {
  const allSelected = entries.length > 0 && entries.every((e) => selectedIds.has(e.id));
  return (
    <div className="-mx-2 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="ledger-sticky-head">
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="w-8 px-2 py-2">
              <SelectCheckbox
                checked={allSelected}
                onChange={onSelectAll}
                aria-label="Select all"
              />
            </th>
            <th className="w-8 px-2 py-2" />
            <SortHeader
              field="date"
              label="Date"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
            />
            <SortHeader
              field="type"
              label="Type"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
            />
            <SortHeader
              field="description"
              label="Description"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
            />
            <SortHeader
              field="category"
              label="Category"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
            />
            <SortHeader
              field="account"
              label="Account"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
            />
            <SortHeader
              field="amount"
              label="In"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
              align="right"
            />
            <SortHeader
              field="amount"
              label="Out"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
              align="right"
            />
            <SortHeader
              field="balance"
              label="Running Balance"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
              align="right"
            />
            {columns.actual && (
              <SortHeader
                field="balance"
                label="Actual Bal."
                current={sortField}
                dir={sortDir}
                onSort={onSort}
                align="right"
              />
            )}
            {columns.actual && <th className="px-2 py-2 text-right font-medium">Diff</th>}
            <th className="px-2 py-2 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e, i) => {
            const scheduled = e.settled === false;
            const isToday = !!today && e.date === today;
            const tags = tagsFor(e.id);
            const note = noteFor(e.id);
            const selected = selectedIds.has(e.id);
            const focused = focusedId === e.id;
            return (
              <tr
                key={e.id}
                data-ledger-id={e.id}
                onClick={() => onRowFocus?.(e.id)}
                className={`border-b border-border/60 last:border-0 transition-colors ${
                  selected
                    ? "bg-primary/10"
                    : focused
                      ? "bg-primary/5 ring-1 ring-inset ring-primary/30"
                      : i % 2 === 0
                        ? "bg-muted/20"
                        : ""
                } ${e.confirmed ? "" : "opacity-60"} ${
                  isToday ? "bg-primary/10 ring-1 ring-inset ring-primary/30" : ""
                }`}
              >
                <td className="px-2 py-2">
                  <SelectCheckbox
                    checked={selected}
                    onChange={() => onToggleSelect(e.id)}
                    aria-label={`Select ${e.description}`}
                  />
                </td>
                <td className="px-2 py-2">
                  <ConfirmButton
                    confirmed={!!e.confirmed}
                    onConfirm={() => onConfirm(e.id)}
                    onUnconfirm={() => onUnconfirm(e.id)}
                  />
                </td>
                {columns.date && (
                  <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">
                    <InlineCell entry={e} field="date" onCommit={(v) => onInlineEdit(e, "date", v)}>
                      {shortDate(e.date)}
                    </InlineCell>
                  </td>
                )}
                {columns.type && (
                  <td className="px-2 py-2">
                    <Badge variant="secondary" className={`text-[10px] ${TYPE_BADGE[e.type]}`}>
                      {ledgerTypeLabel(e.type)}
                    </Badge>
                  </td>
                )}
                {columns.description && (
                  <td className="px-2 py-2 font-medium text-foreground">
                    <div className="flex items-center gap-1.5">
                      <span>{e.description}</span>
                      {note && (
                        <StickyNote
                          className="h-3 w-3 shrink-0 text-warning"
                          aria-label="Has note"
                        />
                      )}
                    </div>
                    {tags.length > 0 && (
                      <div className="mt-1">
                        <LedgerTags tags={tags} />
                      </div>
                    )}
                  </td>
                )}
                {columns.category && (
                  <td className="px-2 py-2 text-muted-foreground">{e.category}</td>
                )}
                {columns.account && (
                  <td className="px-2 py-2 text-muted-foreground">{e.accountName ?? "—"}</td>
                )}
                {columns.in && (
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-success">
                    {e.delta > 0 ? money(e.delta) : ""}
                  </td>
                )}
                {columns.out && (
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-destructive">
                    {e.delta < 0 ? money(-e.delta) : scheduled ? money(e.amount) : ""}
                  </td>
                )}
                {columns.balance && (
                  <td className="whitespace-nowrap px-2 py-2 text-right font-medium tabular-nums text-foreground">
                    {e.netRunningBalance !== null && e.netRunningBalance !== undefined
                      ? money(e.netRunningBalance)
                      : "—"}
                  </td>
                )}
                {columns.actual && (
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-muted-foreground">
                    {e.actualBalance !== null && e.actualBalance !== undefined
                      ? money(e.actualBalance)
                      : "—"}
                  </td>
                )}
                {columns.actual && (
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
                    {e.actualBalance !== null &&
                    e.actualBalance !== undefined &&
                    e.netRunningBalance !== null &&
                    e.netRunningBalance !== undefined ? (
                      <ReconcileDiff actual={e.actualBalance} computed={e.netRunningBalance} />
                    ) : (
                      "—"
                    )}
                  </td>
                )}
                <td className="whitespace-nowrap px-2 py-2 text-right">
                  <div className="flex items-center justify-end gap-0.5">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => onNote(e)}
                      title="Note & tags"
                    >
                      <StickyNote className="h-3.5 w-3.5" />
                    </Button>
                    {e.type !== "opening" && e.type !== "adjustment" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => onEdit(e)}
                        title="Edit / Delete"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AmountCell({ e }: { e: LedgerEntry }) {
  if (e.delta > 0) return <div className="text-sm font-medium text-success">{money(e.delta)}</div>;
  if (e.delta < 0)
    return <div className="text-sm font-medium text-destructive">{money(-e.delta)}</div>;
  if (e.settled === false)
    return <div className="text-sm font-medium text-muted-foreground">{money(e.amount)}</div>;
  return null;
}

function ReconcileDiff({ actual, computed }: { actual: number; computed: number }) {
  const diff = actual - computed;
  if (Math.abs(diff) < 1) return <span className="text-success">✓</span>;
  return (
    <span className={diff > 0 ? "text-success" : "text-destructive"}>
      {diff > 0 ? "+" : ""}
      {money(diff)}
    </span>
  );
}

export function CompactView({
  entries,
  today,
  onConfirm,
  onUnconfirm,
  onEdit,
  onNote,
  noteFor,
  tagsFor,
  selectedIds,
  onToggleSelect,
}: RowHandlers & { entries: LedgerEntry[]; today?: string }) {
  return (
    <div className="divide-y divide-border/60">
      {entries.map((e) => {
        const tags = tagsFor(e.id);
        const note = noteFor(e.id);
        const selected = selectedIds.has(e.id);
        return (
          <div
            key={e.id}
            className={`flex items-center gap-2 rounded-md py-2 pl-2 -ml-2 ${
              selected ? "bg-primary/10" : ""
            } ${e.confirmed ? "" : "opacity-60"} ${
              !!today && e.date === today ? "bg-primary/10 ring-1 ring-inset ring-primary/30" : ""
            }`}
          >
            <SelectCheckbox
              checked={selected}
              onChange={() => onToggleSelect(e.id)}
              aria-label={`Select ${e.description}`}
            />
            <ConfirmButton
              confirmed={!!e.confirmed}
              onConfirm={() => onConfirm(e.id)}
              onUnconfirm={() => onUnconfirm(e.id)}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium text-foreground">{e.description}</span>
                {note && (
                  <StickyNote className="h-3 w-3 shrink-0 text-warning" aria-label="Has note" />
                )}
                <Badge variant="secondary" className={`shrink-0 text-[9px] ${TYPE_BADGE[e.type]}`}>
                  {ledgerTypeLabel(e.type)}
                </Badge>
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {shortDate(e.date)} · {e.accountName ?? "—"}
              </div>
              {tags.length > 0 && (
                <div className="mt-1">
                  <LedgerTags tags={tags} />
                </div>
              )}
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <AmountCell e={e} />
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 shrink-0"
              onClick={() => onNote(e)}
              title="Note & tags"
            >
              <StickyNote className="h-3.5 w-3.5" />
            </Button>
            {e.type !== "opening" && e.type !== "adjustment" && (
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0"
                onClick={() => onEdit(e)}
                title="Edit / Delete"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GroupedView({
  entries,
  today,
  onConfirm,
  onUnconfirm,
  onEdit,
  onNote,
  noteFor,
  tagsFor,
  selectedIds,
  onToggleSelect,
}: RowHandlers & { entries: LedgerEntry[]; today?: string }) {
  const byDay = useMemo(() => {
    const m = new Map<string, LedgerEntry[]>();
    for (const e of entries) {
      const arr = m.get(e.date) ?? [];
      arr.push(e);
      m.set(e.date, arr);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [entries]);

  return (
    <div className="space-y-4">
      {byDay.map(([day, dayEntries]) => {
        const isToday = !!today && day === today;
        return (
          <div
            key={day}
            className={
              isToday ? "rounded-lg bg-primary/5 p-2 -mx-2 ring-1 ring-inset ring-primary/20" : ""
            }
          >
            <div className="mb-2 flex items-center justify-between border-b border-border pb-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {shortDate(day)}
                {isToday && (
                  <Badge variant="secondary" className="bg-primary/15 text-primary">
                    Today
                  </Badge>
                )}
              </span>
              <span className="text-xs text-muted-foreground">{dayEntries.length} entries</span>
            </div>
            <div className="divide-y divide-border/60">
              {dayEntries.map((e) => {
                const tags = tagsFor(e.id);
                const note = noteFor(e.id);
                const selected = selectedIds.has(e.id);
                return (
                  <div
                    key={e.id}
                    className={`flex items-center gap-2 py-2 ${
                      selected ? "bg-primary/10" : ""
                    } ${e.confirmed ? "" : "opacity-60"}`}
                  >
                    <SelectCheckbox
                      checked={selected}
                      onChange={() => onToggleSelect(e.id)}
                      aria-label={`Select ${e.description}`}
                    />
                    <ConfirmButton
                      confirmed={!!e.confirmed}
                      onConfirm={() => onConfirm(e.id)}
                      onUnconfirm={() => onUnconfirm(e.id)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-medium text-foreground">
                          {e.description}
                        </span>
                        {note && (
                          <StickyNote
                            className="h-3 w-3 shrink-0 text-warning"
                            aria-label="Has note"
                          />
                        )}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{e.category}</div>
                      {tags.length > 0 && (
                        <div className="mt-1">
                          <LedgerTags tags={tags} />
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <AmountCell e={e} />
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 shrink-0"
                      onClick={() => onNote(e)}
                      title="Note & tags"
                    >
                      <StickyNote className="h-3.5 w-3.5" />
                    </Button>
                    {e.type !== "opening" && e.type !== "adjustment" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0"
                        onClick={() => onEdit(e)}
                        title="Edit / Delete"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
