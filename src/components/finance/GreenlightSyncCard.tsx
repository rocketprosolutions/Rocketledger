import { useState } from "react";
import { Plus, Trash2, CreditCard, Download } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import {
  greenlightLoadsForKid,
  totalGreenlightLoaded,
  earnedPending,
  totalPaid,
} from "@/lib/finance/allowance-ops";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Kid } from "@/lib/finance/types";

/**
 * Greenlight has no public developer API, so this is a manual reconciliation
 * panel: the parent records each load they make to the kid's Greenlight card,
 * and RocketLedger shows earned-vs-loaded so you can see what still needs to be
 * moved to the card (or was overpaid).
 */
export function GreenlightSyncCard({ kid }: { kid: Kid }) {
  const { state, addGreenlightLoad, deleteGreenlightLoad } = useFinance();
  const [dialog, setDialog] = useState(false);
  const [amt, setAmt] = useState(0);
  const [note, setNote] = useState("");

  const loads = greenlightLoadsForKid(state, kid.id);
  const loaded = totalGreenlightLoaded(state, kid.id);
  const earned = earnedPending(state, kid.id);
  const paid = totalPaid(state, kid.id);
  const diff = paid - loaded;

  function exportPendingCSV() {
    const rows = [["Date", "Chore", "Amount"]];
    (state.chores ?? [])
      .filter((c) => c.kidId === kid.id && c.status === "done")
      .forEach((c) => {
        rows.push([
          c.lastCompletedAt ? shortDate(c.lastCompletedAt.slice(0, 10)) : shortDate(todayISO()),
          c.name,
          (c.payAmount / 100).toFixed(2),
        ]);
      });
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `greenlight-${kid.name.replace(/\s+/g, "-").toLowerCase()}-pending.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported pending chore payouts as CSV");
  }

  return (
    <div className="mt-5 rounded-lg border border-info/30 bg-info/5 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-info-foreground">
          <CreditCard className="h-3.5 w-3.5" /> Greenlight Sync
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={exportPendingCSV}>
            <Download className="h-3.5 w-3.5" /> Export Pending
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setAmt(earned);
              setNote("");
              setDialog(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" /> Record Load
          </Button>
        </div>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-3">
        <div className="rounded-md bg-background/60 px-3 py-2">
          <div className="text-[11px] text-muted-foreground">Paid (earned)</div>
          <div className="text-sm font-semibold">{money(paid)}</div>
        </div>
        <div className="rounded-md bg-background/60 px-3 py-2">
          <div className="text-[11px] text-muted-foreground">Loaded to card</div>
          <div className="text-sm font-semibold text-info-foreground">{money(loaded)}</div>
        </div>
        <div className="rounded-md bg-background/60 px-3 py-2">
          <div className="text-[11px] text-muted-foreground">Unsynced balance</div>
          <div
            className={`text-sm font-semibold ${
              diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : ""
            }`}
          >
            {money(diff)}
          </div>
        </div>
      </div>

      {loads.length > 0 ? (
        <div className="space-y-1">
          {loads.slice(0, 5).map((l) => (
            <div
              key={l.id}
              className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted/50"
            >
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">{shortDate(l.date)}</span>
                {l.note && <span className="text-xs text-muted-foreground">· {l.note}</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-info-foreground">{money(l.amount)}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={() => deleteGreenlightLoad(l.id)}
                >
                  <Trash2 className="h-3 w-3 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-center text-xs text-muted-foreground">
          No loads recorded yet. Use "Record Load" when you transfer money to the Greenlight card.
        </p>
      )}

      <p className="mt-2 text-[11px] text-muted-foreground">
        Greenlight has no public API — this reconciles what you've earned in RocketLedger against
        what you've loaded to the card.
      </p>

      <Dialog open={dialog} onOpenChange={(v) => !v && setDialog(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Greenlight Load — {kid.name}</DialogTitle>
            <DialogDescription>
              Log a transfer to {kid.name}'s Greenlight card. This is tracked separately from chore
              earnings so you can reconcile the two.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={amt ? (amt / 100).toString() : ""}
                onChange={(e) => setAmt(Math.round((parseFloat(e.target.value) || 0) * 100))}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Note (optional)</Label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Weekly load"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (amt <= 0) {
                  toast.error("Enter an amount");
                  return;
                }
                addGreenlightLoad(kid.id, amt, todayISO(), note.trim() || undefined);
                toast.success(`Recorded ${money(amt)} loaded to ${kid.name}'s Greenlight card`);
                setDialog(false);
              }}
            >
              Record {amt ? money(amt) : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
