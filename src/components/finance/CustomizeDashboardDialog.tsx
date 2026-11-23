// Dashboard customization dialog — toggle card visibility and reorder cards.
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
import { CARD_LABELS } from "@/lib/finance/dashboard-config";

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
  cards: { id: string; visible: boolean }[];
  onToggle: (id: string, v: boolean) => void;
  onMove: (id: string, dir: "up" | "down") => void;
  onReset: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4" /> Customize Dashboard
          </DialogTitle>
          <DialogDescription>
            Toggle cards on or off, and reorder them. Changes apply instantly.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          {cards.map((c, i) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
            >
              <span className="text-sm font-medium text-foreground">
                {CARD_LABELS[c.id] ?? c.id}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  disabled={i === 0}
                  onClick={() => onMove(c.id, "up")}
                >
                  <ChevronUp className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  disabled={i === cards.length - 1}
                  onClick={() => onMove(c.id, "down")}
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => onToggle(c.id, !c.visible)}
                  title={c.visible ? "Hide" : "Show"}
                >
                  {c.visible ? (
                    <Eye className="h-4 w-4 text-success" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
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
