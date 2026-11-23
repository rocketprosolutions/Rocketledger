// Dialog for adding a free-form note and tags to a derived ledger entry.
// Notes/tags are stored on FinanceState keyed by the stable ledger entry id.
import { useState, useEffect } from "react";
import { X, Plus, Tag as TagIcon, StickyNote } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import {
  getLedgerNote,
  getLedgerTags,
  allLedgerTags,
  setLedgerNote,
  setLedgerTags,
} from "@/lib/finance/ledger-notes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { LedgerEntry } from "@/lib/finance/ledger";

export function LedgerNoteTagDialog({
  entry,
  onClose,
}: {
  entry: LedgerEntry | null;
  onClose: () => void;
}) {
  if (!entry) return null;
  return <NoteTagForm key={entry.id} entry={entry} onClose={onClose} />;
}

function NoteTagForm({ entry, onClose }: { entry: LedgerEntry; onClose: () => void }) {
  const { state, setState } = useFinance();
  const [note, setNote] = useState(() => getLedgerNote(state, entry.id));
  const [tags, setTags] = useState<string[]>(() => getLedgerTags(state, entry.id));
  const [newTag, setNewTag] = useState("");

  // Re-sync if the same dialog is reused for a different entry.
  useEffect(() => {
    setNote(getLedgerNote(state, entry.id));
    setTags(getLedgerTags(state, entry.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);

  const suggestions = allLedgerTags(state).filter(
    (t) => !tags.some((x) => x.toLowerCase() === t.toLowerCase()),
  );

  const addTag = () => {
    const t = newTag.trim();
    if (!t) return;
    if (tags.some((x) => x.toLowerCase() === t.toLowerCase())) {
      setNewTag("");
      return;
    }
    setTags((prev) => [...prev, t]);
    setNewTag("");
  };

  const save = () => {
    setState((s) => {
      let next = setLedgerNote(s, entry.id, note);
      next = setLedgerTags(next, entry.id, tags);
      return next;
    });
    toast.success("Note & tags saved");
    onClose();
  };

  const removeTag = (tag: string) => setTags((prev) => prev.filter((x) => x !== tag));

  return (
    <Dialog open={!!entry} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <StickyNote className="h-4 w-4" /> Note & Tags
          </DialogTitle>
          <DialogDescription className="truncate">
            {entry.description} · {entry.category}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Note</label>
            <Textarea
              placeholder="Add a note for this transaction…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Tags</label>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <Badge key={t} variant="secondary" className="gap-1 pr-1.5 text-xs">
                    <TagIcon className="h-3 w-3" />
                    {t}
                    <button
                      type="button"
                      onClick={() => removeTag(t)}
                      className="ml-0.5 rounded-full hover:bg-muted-foreground/20"
                      aria-label={`Remove ${t}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                placeholder="Add a tag…"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag();
                  }
                }}
              />
              <Button type="button" size="sm" variant="outline" onClick={addTag}>
                <Plus className="h-4 w-4" /> Add
              </Button>
            </div>
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Suggestions:
                </span>
                {suggestions.slice(0, 8).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTags((prev) => [...prev, t])}
                    className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Small inline display of a ledger entry's tags, used in the ledger rows.
export function LedgerTags({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <Badge key={t} variant="outline" className="px-1.5 py-0 text-[9px] font-normal">
          <TagIcon className="mr-0.5 h-2.5 w-2.5" />
          {t}
        </Badge>
      ))}
    </div>
  );
}
