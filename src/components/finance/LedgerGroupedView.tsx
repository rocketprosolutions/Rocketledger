// Grouped-by-day view for the ledger — entries collapsed under date headers.
import { useMemo } from "react";
import { Pencil, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { money, shortDate } from "@/lib/finance/money";
import { ledgerTypeLabel } from "@/lib/finance/ledger";
import { LedgerTags } from "@/components/finance/LedgerNoteTagDialog";
import { ConfirmButton } from "@/components/finance/LedgerConfirmButton";
import * as LedgerShared from "@/components/finance/LedgerShared";
import type { RowHandlers } from "@/components/finance/LedgerShared";
import type { LedgerEntry } from "@/lib/finance/ledger";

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
  focusedId,
  onRowFocus,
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

  // Anchor for "Jump to today": the first day group dated today or later. The
  // detail and compact views render a Today divider with this id; without it
  // here, jumping to today in this view silently applied a date filter instead
  // of scrolling.
  const markerDay = useMemo(() => {
    if (!today) return null;
    return byDay.find(([day]) => day >= today)?.[0] ?? null;
  }, [byDay, today]);

  return (
    <div className="space-y-4">
      {byDay.map(([day, dayEntries]) => {
        const isToday = !!today && day === today;
        return (
          <div
            key={day}
            id={day === markerDay ? "ledger-today-marker" : undefined}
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
              <span className="text-xs text-muted-foreground">
                {dayEntries.length} {dayEntries.length === 1 ? "entry" : "entries"}
              </span>
            </div>
            <div className="divide-y divide-border/60">
              {dayEntries.map((e) => {
                const tags = tagsFor(e.id);
                const note = noteFor(e.id);
                const selected = selectedIds.has(e.id);
                const focused = focusedId === e.id;
                return (
                  <div
                    key={e.id}
                    data-ledger-id={e.id}
                    onClick={() => onRowFocus?.(e.id)}
                    className={`flex items-center gap-2 py-2 transition-all ${
                      selected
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
                      <LedgerShared.AmountCell e={e} />
                      {e.displayBalance !== null && e.displayBalance !== undefined && (
                        <div className="text-[10px] text-muted-foreground">
                          Bal {money(e.displayBalance)}
                        </div>
                      )}
                      {e.displayProjectedBalance !== null &&
                        e.displayProjectedBalance !== undefined &&
                        e.displayProjectedBalance !== e.displayBalance && (
                          <div className="text-[10px] text-muted-foreground/70">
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
                    {e.type !== "opening" && e.type !== "adjustment" && (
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
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
