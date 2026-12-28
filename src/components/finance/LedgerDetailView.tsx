// Detailed table view for the ledger — extracted from LedgerViews.tsx so each
// view stays in a focused module. Includes sticky header, color-coded running
// balance, click-to-edit inline cells, and keyboard-focus row highlighting.
import { Fragment } from "react";
import { Pencil, StickyNote, ChevronUp, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { money, shortDate } from "@/lib/finance/money";
import {
  ledgerTypeLabel,
  ledgerTypeSign,
  type LedgerType,
  type LedgerEntry,
} from "@/lib/finance/ledger";
import { LedgerTags } from "@/components/finance/LedgerNoteTagDialog";
import { InlineCell } from "@/components/finance/LedgerInlineCell";
import { ConfirmButton } from "@/components/finance/LedgerConfirmButton";
import type { InlineField } from "@/components/finance/LedgerInlineTypes";
import * as LedgerShared from "@/components/finance/LedgerShared";
import type {
  SortField,
  SortDir,
  ColumnToggles,
  RowHandlers,
} from "@/components/finance/LedgerShared";

export type { InlineField };

function SortHeader({
  field,
  label,
  current,
  dir,
  onSort,
  align = "left",
  className = "",
}: {
  field: SortField;
  label: string;
  current: SortField;
  dir: SortDir;
  onSort: (f: SortField) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const active = current === field;
  return (
    <th className={`px-2 py-2 ${align === "right" ? "text-right" : "text-left"} ${className}`}>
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

const TYPE_BADGE: Record<LedgerType, string> = LedgerShared.TYPE_BADGE;

export function DetailView({
  entries,
  columns,
  today,
  todayMarkerIndex,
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
  /** Index of the first entry dated today or later — where the "Today" divider goes. */
  todayMarkerIndex?: number | null;
  sortField: SortField;
  sortDir: SortDir;
  onSort: (f: SortField) => void;
  onSelectAll: () => void;
}) {
  const allSelected = entries.length > 0 && entries.every((e) => selectedIds.has(e.id));
  return (
    <div className="-mx-3 overflow-x-auto touch-scroll px-3 pb-2 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[320px] text-sm sm:min-w-[600px]">
        <thead className="ledger-sticky-head">
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="w-8 px-2 py-2">
              <LedgerShared.SelectCheckbox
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
              className="hidden sm:table-cell"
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
              className="hidden md:table-cell"
            />
            <SortHeader
              field="account"
              label="Account"
              current={sortField}
              dir={sortDir}
              onSort={onSort}
              className="hidden md:table-cell"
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
            {columns.projected && (
              <SortHeader
                field="projected"
                label="Projected"
                current={sortField}
                dir={sortDir}
                onSort={onSort}
                align="right"
                className="hidden sm:table-cell"
              />
            )}
            {columns.actual && (
              <SortHeader
                field="balance"
                label="Actual Bal."
                current={sortField}
                dir={sortDir}
                onSort={onSort}
                align="right"
                className="hidden lg:table-cell"
              />
            )}
            {columns.actual && (
              <th className="hidden px-2 py-2 text-right font-medium lg:table-cell">Diff</th>
            )}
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
            const balNeg =
              e.displayBalance !== null && e.displayBalance !== undefined && e.displayBalance < 0;
            return (
              <Fragment key={e.id}>
                {i === todayMarkerIndex && (
                  <tr id="ledger-today-marker" className="bg-primary/5">
                    <td colSpan={20} className="px-2 py-1.5">
                      <div className="flex items-center gap-2">
                        <span className="h-px flex-1 bg-primary/40" />
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
                          Today · {today ? shortDate(today) : ""}
                        </span>
                        <span className="h-px flex-1 bg-primary/40" />
                      </div>
                    </td>
                  </tr>
                )}
                <tr
                  data-ledger-id={e.id}
                  onClick={() => onRowFocus?.(e.id)}
                  className={`border-b border-border/60 last:border-0 transition-all ${
                    selected
                      ? "bg-primary/10 ring-1 ring-inset ring-primary/30"
                      : isToday
                        ? "bg-primary/10 ring-1 ring-inset ring-primary/30"
                        : focused
                          ? "bg-primary/5 ring-1 ring-inset ring-primary/30"
                          : e.confirmed
                            ? "bg-primary/15 shadow-[0_0_0_2px_var(--color-success),0_0_12px_-1px_var(--color-success)]"
                            : e.settled === false
                              ? "bg-muted/40"
                              : ""
                  }`}
                >
                  <td className="px-2 py-2">
                    <LedgerShared.SelectCheckbox
                      checked={selected}
                      onChange={() => onToggleSelect(e.id)}
                      aria-label={`Select ${e.description}`}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <ConfirmButton
                      confirmed={!!e.confirmed}

                      onConfirm={(datePaid) => onConfirm(e.id, datePaid)}
                      onUnconfirm={() => onUnconfirm(e.id)}
                    />
                  </td>
                  {columns.date && (
                    <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">
                      <InlineCell
                        entry={e}
                        field="date"
                        onCommit={(v) => onInlineEdit(e, "date", v)}
                      >
                        {shortDate(e.date)}
                      </InlineCell>
                    </td>
                  )}
                  {columns.type && (
                    <td className="hidden px-2 py-2 sm:table-cell">
                      <Badge variant="secondary" className={`text-[10px] ${TYPE_BADGE[e.type]}`}>
                        {ledgerTypeLabel(e.type)}
                      </Badge>
                    </td>
                  )}
                  {columns.description && (
                    <td className="px-2 py-2 font-medium text-foreground">
                      <div className="flex items-center gap-1.5">
                        <InlineCell
                          entry={e}
                          field="description"
                          onCommit={(v) => onInlineEdit(e, "description", v)}
                        >
                          {e.description}
                        </InlineCell>
                        {note && (
                          <StickyNote
                            className="h-3 w-3 shrink-0 text-warning"
                            aria-label="Has note"
                          />
                        )}
                      </div>
                      {/* On mobile show category + type inline under description for context */}
                      <div className="mt-0.5 flex items-center gap-1.5 sm:hidden">
                        <Badge variant="secondary" className={`text-[9px] ${TYPE_BADGE[e.type]}`}>
                          {ledgerTypeLabel(e.type)}
                        </Badge>
                        <span className="truncate text-[10px] text-muted-foreground">
                          {e.category}
                        </span>
                      </div>
                      {tags.length > 0 && (
                        <div className="mt-1">
                          <LedgerTags tags={tags} />
                        </div>
                      )}
                    </td>
                  )}
                  {columns.category && (
                    <td className="hidden px-2 py-2 text-muted-foreground md:table-cell">
                      {e.category}
                    </td>
                  )}
                  {columns.account && (
                    <td className="hidden px-2 py-2 text-muted-foreground md:table-cell">
                      {e.accountName ?? "—"}
                    </td>
                  )}
                  {columns.in && (
                    <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-success">
                      {e.delta > 0 ? (
                        <InlineCell
                          entry={e}
                          field="amount"
                          align="right"
                          onCommit={(v) => onInlineEdit(e, "amount", v)}
                        >
                          {money(e.delta)}
                        </InlineCell>
                      ) : scheduled && ledgerTypeSign(e.type) === "in" ? (
                        money(e.amount)
                      ) : (
                        ""
                      )}
                    </td>
                  )}
                  {columns.out && (
                    <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-destructive">
                      {e.delta < 0 ? (
                        <InlineCell
                          entry={e}
                          field="amount"
                          align="right"
                          onCommit={(v) => onInlineEdit(e, "amount", v)}
                        >
                          {money(-e.delta)}
                        </InlineCell>
                      ) : scheduled && ledgerTypeSign(e.type) === "out" ? (
                        money(e.amount)
                      ) : (
                        ""
                      )}
                    </td>
                  )}
                  {columns.balance && (
                    <td
                      className={`whitespace-nowrap px-2 py-2 text-right font-medium tabular-nums ${
                        balNeg ? "text-destructive" : "text-foreground"
                      }`}
                    >
                      {e.displayBalance !== null && e.displayBalance !== undefined
                        ? money(e.displayBalance)
                        : "—"}
                      {/* The Projected column is hidden below sm to keep the
                          table readable, which left phones with no projected
                          balance at all. Show it under the running balance
                          instead of dropping it. */}
                      {columns.projected &&
                        e.displayProjectedBalance !== null &&
                        e.displayProjectedBalance !== undefined && (
                          <div
                            className={`text-[10px] font-normal sm:hidden ${
                              e.displayProjectedBalance < 0
                                ? "text-destructive"
                                : "text-muted-foreground"
                            }`}
                          >
                            Proj {money(e.displayProjectedBalance)}
                          </div>
                        )}
                    </td>
                  )}
                  {columns.projected && (
                    <td
                      className={`hidden whitespace-nowrap px-2 py-2 text-right tabular-nums sm:table-cell ${
                        (e.displayProjectedBalance ?? 0) < 0
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      {e.displayProjectedBalance !== null && e.displayProjectedBalance !== undefined
                        ? money(e.displayProjectedBalance)
                        : "—"}
                    </td>
                  )}
                  {columns.actual && (
                    <td className="hidden whitespace-nowrap px-2 py-2 text-right tabular-nums text-muted-foreground lg:table-cell">
                      {e.actualBalance !== null && e.actualBalance !== undefined
                        ? money(e.actualBalance)
                        : "—"}
                    </td>
                  )}
                  {columns.actual && (
                    <td className="hidden whitespace-nowrap px-2 py-2 text-right tabular-nums lg:table-cell">
                      {e.actualBalance !== null &&
                      e.actualBalance !== undefined &&
                      e.netRunningBalance !== null &&
                      e.netRunningBalance !== undefined ? (
                        <LedgerShared.ReconcileDiff
                          actual={e.actualBalance}
                          computed={e.netRunningBalance}
                        />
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
                        onClick={(e2) => {
                          e2.stopPropagation();
                          onNote(e);
                        }}
                        title="Note & tags"
                      >
                        <StickyNote className="h-3.5 w-3.5" />
                      </Button>
                      {e.type !== "opening" && e.type !== "adjustment" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={(e2) => {
                            e2.stopPropagation();
                            onEdit(e);
                          }}
                          title="Edit / Delete"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
