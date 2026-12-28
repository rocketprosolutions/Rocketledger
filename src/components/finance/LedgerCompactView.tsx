// Compact register view for the ledger — a streamlined list of entries.
//
// This is the mobile-friendly view, so it is also where the swipe gestures
// live: swipe right to confirm (or unconfirm), swipe left to delete. Both go
// through the same handlers as the buttons, so the date-paid default and the
// undo toast are identical either way.
import { Fragment } from "react";
import { Pencil, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import { ledgerTypeLabel } from "@/lib/finance/ledger";
import { LedgerTags } from "@/components/finance/LedgerNoteTagDialog";
import { ConfirmButton } from "@/components/finance/LedgerConfirmButton";
import { SwipeRow } from "@/components/finance/SwipeRow";
import * as LedgerShared from "@/components/finance/LedgerShared";
import type { RowHandlers } from "@/components/finance/LedgerShared";
import type { LedgerEntry } from "@/lib/finance/ledger";

export function CompactView({
  entries,
  today,
  todayMarkerIndex,
  onConfirm,
  onUnconfirm,
  onEdit,
  onNote,
  onDelete,
  noteFor,
  tagsFor,
  selectedIds,
  onToggleSelect,
  focusedId,
  onRowFocus,
}: RowHandlers & {
  entries: LedgerEntry[];
  today?: string;
  /** Index of the first entry dated today or later — where the "Today" divider goes. */
  todayMarkerIndex?: number | null;
}) {
  return (
    <div className="divide-y divide-border/60">
      {entries.map((e, i) => {
        const tags = tagsFor(e.id);
        const note = noteFor(e.id);
        const selected = selectedIds.has(e.id);
        const focused = focusedId === e.id;
        const deletable = e.type !== "opening" && e.type !== "adjustment";
        return (
          <Fragment key={e.id}>
            {i === todayMarkerIndex && (
              <div id="ledger-today-marker" className="flex items-center gap-2 py-1.5">
                <span className="h-px flex-1 bg-primary/40" />
                <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
                  Today · {today ? shortDate(today) : ""}
                </span>
                <span className="h-px flex-1 bg-primary/40" />
              </div>
            )}
            <SwipeRow
              disabled={!onDelete && !onConfirm}
              rightLabel={e.confirmed ? "Unconfirm" : "Confirm"}
              leftLabel="Delete"
              onSwipeRight={() => {
                if (e.confirmed) onUnconfirm(e.id);
                else onConfirm(e.id, todayISO());
              }}
              onSwipeLeft={deletable && onDelete ? () => onDelete(e) : undefined}
            >
              <div
                data-ledger-id={e.id}
                onClick={() => onRowFocus?.(e.id)}
                className={`flex items-center gap-2 rounded-md py-2 pl-2 -ml-2 transition-all ${
                  selected
                    ? "bg-primary/10 ring-1 ring-inset ring-primary/30"
                    : !!today && e.date === today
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
                <LedgerShared.SelectCheckbox
                  checked={selected}
                  onChange={() => onToggleSelect(e.id)}
                  aria-label={`Select ${e.description}`}
                />
                <ConfirmButton
                  confirmed={!!e.confirmed}
                  onConfirm={(datePaid) => onConfirm(e.id, datePaid)}
                  onUnconfirm={() => onUnconfirm(e.id)}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-foreground">{e.description}</span>
                    {note && (
                      <StickyNote className="h-3 w-3 shrink-0 text-warning" aria-label="Has note" />
                    )}
                    <Badge
                      variant="secondary"
                      className={`shrink-0 text-[9px] ${LedgerShared.TYPE_BADGE[e.type]}`}
                    >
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
                  <LedgerShared.AmountCell e={e} />
                  {e.displayBalance !== null && e.displayBalance !== undefined && (
                    <div className="text-[10px] text-muted-foreground">
                      Bal {money(e.displayBalance)}
                    </div>
                  )}
                  {/* Projected balance is always shown here — on a phone this
                      view is the only place it can appear, and hiding it when
                      it happened to equal the running balance made the row
                      look like the projection had disappeared. */}
                  {e.displayProjectedBalance !== null &&
                    e.displayProjectedBalance !== undefined && (
                      <div
                        className={`text-[10px] ${
                          e.displayProjectedBalance < 0
                            ? "text-destructive"
                            : "text-muted-foreground/70"
                        }`}
                      >
                        Proj {money(e.displayProjectedBalance)}
                      </div>
                    )}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 shrink-0"
                  onClick={(e2) => {
                    e2.stopPropagation();
                    onNote(e);
                  }}
                  title="Note & tags"
                >
                  <StickyNote className="h-3.5 w-3.5" />
                </Button>
                {deletable && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 shrink-0"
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
            </SwipeRow>
          </Fragment>
        );
      })}
    </div>
  );
}
