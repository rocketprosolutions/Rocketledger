import { useEffect, useState } from "react";
import { Sparkles, X, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_VERSION, getUnseenNotes, type ReleaseNote } from "@/lib/finance/version";

const STORAGE_KEY = "rl-last-seen-version";

function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

export function WhatsNewBanner() {
  const hydrated = useHydrated();
  const [notes, setNotes] = useState<ReleaseNote[]>([]);
  const [open, setOpen] = useState(false);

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
    <div className="mx-auto mb-6 w-full max-w-5xl px-4 sm:px-6">
      <div className="relative overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card p-4 shadow-[0_0_24px_-8px_color-mix(in_oklab,var(--color-primary)_45%,transparent)] sm:p-5">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
        <div className="relative flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Rocket className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-semibold text-foreground sm:text-lg">
                {latest.title}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                <Sparkles className="h-3 w-3" /> v{latest.version}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {latest.date} · What's new this release
            </p>
            <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {latest.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={dismiss}>
                Got it
              </Button>
              {notes.length > 1 && (
                <span className="text-xs text-muted-foreground">
                  {notes.length} updates since your last visit
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
