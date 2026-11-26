// Favorites shelf — shows starred/quick-repeat transactions as one-tap
// buttons. Uses setState directly with favorites-ops (the store already
// exposes setState). Also provides a dialog to star the current expense or
// income being edited.
import { Star, Trash2, RotateCw, Plus } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { addFavoriteOp, deleteFavoriteOp, runFavoriteOp } from "@/lib/finance/favorites-ops";
import { money } from "@/lib/finance/money";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function FavoritesShelf() {
  const { state, setState } = useFinance();
  const favorites = state.favorites ?? [];

  if (!favorites.length) return null;

  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-2">
        <Star className="h-4 w-4 text-warning" />
        <h3 className="font-display text-sm font-semibold text-foreground">Favorites</h3>
        <span className="text-xs text-muted-foreground">— tap to repeat</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {favorites.map((f) => {
          const inflow = f.kind === "income";
          return (
            <div
              key={f.id}
              className="group flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 transition-colors hover:border-primary/40"
            >
              <button
                onClick={() => {
                  setState((s) => runFavoriteOp(s, f.id));
                  toast.success(`Added ${f.label}`);
                }}
                className="flex flex-1 items-center gap-2 text-left"
              >
                <div
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold",
                    inflow ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
                  )}
                >
                  {inflow ? "+" : "−"}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-foreground">{f.label}</div>
                  <div className="text-[10px] tabular-nums text-muted-foreground">
                    {money(f.amount)}
                  </div>
                </div>
              </button>
              <button
                onClick={() => {
                  setState((s) => deleteFavoriteOp(s, f.id));
                  toast("Favorite removed");
                }}
                className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                aria-label="Remove favorite"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// Helper to star a favorite from any add/edit dialog
export function useAddFavorite() {
  const { setState } = useFinance();
  return (f: Parameters<typeof addFavoriteOp>[1]) => {
    setState((s) => addFavoriteOp(s, f));
    toast.success("Added to favorites");
  };
}
