import { useState } from "react";
import { useFinance } from "@/lib/finance/store";
import { money } from "@/lib/finance/money";
import { reconcileCandidates } from "@/lib/finance/reconcile";
import { adjustBalance } from "@/lib/finance/account-balance";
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
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Scale } from "lucide-react";

/**
 * Guided reconciliation: for each account whose ledger running balance differs
 * from its actual balance, let the user enter what the bank shows and apply
 * the difference as a balance adjustment (logged in history).
 */
export function ReconcileLedgerDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { state, setState } = useFinance();
  const candidates = reconcileCandidates(state);
  // Track per-account entered actual balances.
  const [entered, setEntered] = useState<Record<string, string>>({});

  const apply = (accountId: string, accountName: string) => {
    const val = Math.round((parseFloat(entered[accountId] || "") || 0) * 100);
    const acct = state.accounts.find((a) => a.id === accountId);
    if (!acct) return;
    if (!entered[accountId]) {
      toast.error("Enter the actual balance");
      return;
    }
    const delta = val - acct.currentBalance;
    if (delta === 0) {
      toast.message("Already balanced — no adjustment needed.");
      return;
    }
    setState((s) => adjustBalance(s, accountId, delta, "Ledger reconciliation"));
    toast.success(`${accountName} reconciled (${delta >= 0 ? "+" : ""}${money(delta)})`);
    setEntered((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5" /> Reconcile Ledger
          </DialogTitle>
          <DialogDescription>
            Compare each account's ledger running balance (from confirmed transactions) with what
            your bank actually shows. Enter the real balance to apply the difference as an
            adjustment — logged in the account's balance history.
          </DialogDescription>
        </DialogHeader>

        {candidates.length === 0 ? (
          <div className="rounded-lg border border-success/30 bg-success/5 px-4 py-6 text-center text-sm text-success">
            All accounts are balanced — your ledger running balances match the recorded balances.
          </div>
        ) : (
          <div className="space-y-3">
            {candidates.map((c) => {
              const val = entered[c.account.id] ?? "";
              const enteredCents = Math.round((parseFloat(val) || 0) * 100);
              const newDiff = val ? enteredCents - c.computed : c.diff;
              return (
                <div
                  key={c.account.id}
                  className="rounded-lg border border-border p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium text-foreground">{c.account.name}</span>
                    <Badge
                      variant={c.diff >= 0 ? "secondary" : "destructive"}
                      className="text-[10px]"
                    >
                      off by {c.diff >= 0 ? "+" : ""}
                      {money(c.diff)}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <div>
                      Ledger balance:{" "}
                      <span className="font-medium tabular-nums text-foreground">
                        {money(c.computed)}
                      </span>
                    </div>
                    <div>
                      Recorded balance:{" "}
                      <span className="font-medium tabular-nums text-foreground">
                        {money(c.actual)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex items-end gap-2">
                    <div className="flex-1 space-y-1">
                      <Label className="text-xs">Actual (bank) balance ($)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={val}
                        onChange={(e) =>
                          setEntered((p) => ({ ...p, [c.account.id]: e.target.value }))
                        }
                        placeholder={money(c.actual).replace(/[^0-9.-]/g, "")}
                      />
                    </div>
                    <Button size="sm" onClick={() => apply(c.account.id, c.account.name)}>
                      Reconcile
                    </Button>
                  </div>
                  {val && (
                    <p
                      className={`mt-2 text-xs ${newDiff === 0 ? "text-success" : newDiff > 0 ? "text-success" : "text-destructive"}`}
                    >
                      Adjustment to apply: {newDiff >= 0 ? "+" : ""}
                      {money(newDiff)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
