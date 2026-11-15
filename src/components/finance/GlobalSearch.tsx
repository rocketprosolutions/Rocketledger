import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Search,
  TrendingDown,
  TrendingUp,
  Receipt,
  CreditCard,
  PiggyBank,
  Wallet,
  CornerDownLeft,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { searchAll, SEARCH_TYPE_LABEL, type SearchHit } from "@/lib/finance/global-search";
import { money, shortDate } from "@/lib/finance/money";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const TYPE_ICON: Record<SearchHit["type"], React.ComponentType<{ className?: string }>> = {
  expense: TrendingDown,
  income: TrendingUp,
  bill: Receipt,
  debt: CreditCard,
  goal: PiggyBank,
  account: Wallet,
};

export function GlobalSearch() {
  const { state } = useFinance();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Cmd/Ctrl+K to open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const hits = useMemo(() => searchAll(state, query), [state, query]);

  const grouped = useMemo(() => {
    const map = new Map<SearchHit["type"], SearchHit[]>();
    for (const h of hits) {
      if (!map.has(h.type)) map.set(h.type, []);
      map.get(h.type)!.push(h);
    }
    return [...map.entries()];
  }, [hits]);

  const go = (h: SearchHit) => {
    setOpen(false);
    navigate({ to: h.route });
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="hidden items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted sm:flex sm:w-56"
        aria-label="Search records"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">Search records…</span>
        <kbd className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          ⌘K
        </kbd>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="sm:hidden"
        onClick={() => setOpen(true)}
        aria-label="Search records"
      >
        <Search className="h-5 w-5" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
          <Command shouldFilter={false} className="rounded-lg">
            <div className="flex items-center border-b border-border px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search expenses, income, bills, debts, goals, accounts…"
                className="flex h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <CommandList className="max-h-[60vh]">
              {query.length < 2 ? (
                <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                  Type at least 2 characters to search across all your records.
                </div>
              ) : hits.length === 0 ? (
                <CommandEmpty>No records match “{query}”.</CommandEmpty>
              ) : (
                grouped.map(([type, items]) => {
                  const Icon = TYPE_ICON[type];
                  return (
                    <CommandGroup
                      key={type}
                      heading={SEARCH_TYPE_LABEL[type]}
                      className="[&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground"
                    >
                      {items.map((h) => (
                        <CommandItem
                          key={`${h.type}-${h.id}`}
                          value={`${h.type}-${h.id}-${h.title}`}
                          onSelect={() => go(h)}
                          className="gap-3"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-medium text-foreground">
                              {h.title}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              {h.subtitle}
                              {h.date ? ` · ${shortDate(h.date)}` : ""}
                            </div>
                          </div>
                          {h.amount !== undefined && (
                            <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                              {money(h.amount)}
                            </span>
                          )}
                          <CornerDownLeft className="h-3 w-3 shrink-0 text-muted-foreground/50" />
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  );
                })
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}

