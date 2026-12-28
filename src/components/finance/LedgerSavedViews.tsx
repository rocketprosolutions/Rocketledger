// Saved ledger filter views — a strip of named chips above the filter panel.
//
// Clicking a chip re-applies the whole filter set (account, confirmation, type,
// search, date range and view mode) in one tap; the × removes it. "Save view"
// captures whatever the page is currently showing, so the flow is: set the
// filters up once, name it, then never rebuild it again.
import { useState } from "react";
import { Bookmark, BookmarkPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  describeSavedView,
  isUnfiltered,
  type LedgerFilterSnapshot,
  type SavedLedgerView,
} from "@/lib/finance/ledger-views";
import type { Account } from "@/lib/finance/types";

export function LedgerSavedViews({
  views,
  accounts,
  current,
  activeId,
  onApply,
  onSave,
  onDelete,
}: {
  views: SavedLedgerView[];
  accounts: Account[];
  current: LedgerFilterSnapshot;
  /** The view whose filters are currently applied, if any. */
  activeId: string | null;
  onApply: (view: SavedLedgerView) => void;
  onSave: (name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  const openNaming = () => {
    setName("");
    setNaming(true);
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setNaming(false);
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Bookmark className="h-3.5 w-3.5" /> Saved views
      </span>
      {views.length === 0 && (
        <span className="text-xs text-muted-foreground/70">
          None yet — set your filters, then save them.
        </span>
      )}
      {views.map((v) => {
        const active = v.id === activeId;
        return (
          <span
            key={v.id}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border py-0.5 pl-2.5 pr-1 text-xs transition-colors",
              active
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-card text-foreground hover:border-primary/30",
            )}
          >
            <button
              type="button"
              onClick={() => onApply(v)}
              title={describeSavedView(v, accounts)}
              className="max-w-[14rem] truncate font-medium"
            >
              {v.name}
            </button>
            <button
              type="button"
              onClick={() => onDelete(v.id)}
              aria-label={`Delete saved view ${v.name}`}
              className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        );
      })}
      <Button
        size="sm"
        variant="ghost"
        className="h-7 gap-1 text-xs"
        onClick={openNaming}
        disabled={isUnfiltered(current)}
        title={
          isUnfiltered(current)
            ? "Narrow the ledger first — there is nothing to save yet"
            : "Save the current filters as a named view"
        }
      >
        <BookmarkPlus className="h-3.5 w-3.5" /> Save current
      </Button>

      <Dialog open={naming} onOpenChange={setNaming}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Save this view</DialogTitle>
            <DialogDescription>
              {describeSavedView(
                {
                  id: "",
                  name: "",
                  createdAt: "",
                  ...current,
                },
                accounts,
              )}
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={name}
            placeholder="e.g. Unconfirmed bills"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNaming(false)}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={!name.trim()}>
              Save view
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
