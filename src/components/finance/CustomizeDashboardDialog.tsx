// Dashboard customization dialog — toggle card visibility and reorder cards.
//
// Cards are listed under the same section headings the dashboard uses, so the
// list reads like the page it controls. Reordering moves a card within its
// section (that is the only place order is visible).
import { LayoutDashboard, Eye, EyeOff, ChevronUp, ChevronDown, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  CARD_LABELS,
  DASHBOARD_SECTIONS,
  type DashboardCardConfig,
} from "@/lib/finance/dashboard-config";

export function CustomizeDashboardDialog({
  open,
  onOpenChange,
  cards,
  onToggle,
  onMove,
  onReset,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  cards: DashboardCardConfig[];
  onToggle: (id: string, v: boolean) => void;
  onMove: (id: string, dir: "up" | "down") => void;
  onReset: () => void;
}) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const groups = DASHBOARD_SECTIONS.map((s) => ({
    ...s,
    cards: s.cards.filter((id) => byId.has(id)),
  })).filter((s) => s.cards.length > 0);

  const hiddenCount = cards.filter((c) => !c.visible).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4" /> Customize dashboard
          </DialogTitle>
          <DialogDescription>
            Show or hide any widget. Changes apply instantly and are saved to your account.
            {hiddenCount > 0 && ` ${hiddenCount} hidden.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.id}>
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {group.label}
              </div>
              <div className="space-y-1.5">
                {group.cards.map((id, i) => {
                  const card = byId.get(id);
                  if (!card) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm font-medium text-foreground">
                        {CARD_LABELS[id] ?? id}
                      </span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={i === 0}
                          onClick={() => onMove(id, "up")}
                          aria-label="Move up"
                        >
                          <ChevronUp className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={i === group.cards.length - 1}
                          onClick={() => onMove(id, "down")}
                          aria-label="Move down"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => onToggle(id, !card.visible)}
                          title={card.visible ? "Hide" : "Show"}
                          aria-label={card.visible ? "Hide" : "Show"}
                        >
                          {card.visible ? (
                            <Eye className="h-4 w-4 text-success" />
                          ) : (
                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onReset}>
            <RotateCcw className="h-4 w-4" /> Reset to defaults
          </Button>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
