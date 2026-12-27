import { useEffect, useState } from "react";
import { ChevronDown, Sparkles, X, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_VERSION, getUnseenNotes, type ReleaseNote } from "@/lib/finance/version";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "rl-last-seen-version";

function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

/**
 * "What's new" release note.
 *
 * Compact by default — one line of title, version and date — because a full
 * release-notes card pushed every real metric off the first screen, especially
 * on a phone. The highlights expand on demand and the whole thing dismisses
 * with "Got it".
 */
export function WhatsNewBanner() {
  const hydrated = useHydrated();
  const [notes, setNotes] = useState<ReleaseNote[]>([]);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    let lastSeen: string | null = null;
    try {
      lastSeen = localStorage.getItem(STORAGE_KEY);
    } catch {
      lastSeen = null;
    }
    const unseen = getUnseenNotes(lastSeen);
    setNotes(unseen);
    setOpen(unseen.length > 0);
  }, [hydrated]);

  function dismiss() {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, APP_VERSION);
    } catch {
      // ignore storage failures
    }
  }

  if (!open || notes.length === 0) return null;

  const latest = notes[0]!;

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card">
      <div className="flex items-start gap-2.5 px-3 py-2.5 sm:px-4">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Rocket className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-display text-sm font-semibold text-foreground">
              {latest.title}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
              <Sparkles className="h-2.5 w-2.5" /> v{latest.version}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {latest.date} · {latest.highlights.length} highlights
            {notes.length > 1 && ` · ${notes.length} releases since your last visit`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
        >
          {expanded ? "Hide" : "Details"}
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", expanded && "rotate-180")}
          />
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss what's new"
          className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {expanded && (
        <div className="border-t border-primary/20 px-3 pb-3 pt-2.5 sm:px-4">
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {latest.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2 text-xs text-muted-foreground">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Button size="sm" onClick={dismiss}>
              Got it
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
