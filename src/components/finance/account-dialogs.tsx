import { useState } from "react";
import { Plus, Trash2, History, Scale, Sliders } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import { accountBalanceHistory } from "@/lib/finance/account-balance";
import type { AccountType, Account } from "@/lib/finance/types";
import { AccountBalanceTrend } from "@/components/finance/charts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const TYPE_LABELS: Record<AccountType, string> = {
  checking: "Checking",
  savings: "Savings",
  cash: "Cash",
  credit: "Credit Card",
  loan: "Loan",
  investment: "Investment",
  retirement: "Retirement",
  asset: "Other Asset",
  liability: "Other Liability",
};

export function AccountDialog({
  editing,
  onClose,
  onSave,
}: {
  editing: { id?: string } | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    institution: string;
    type: AccountType;
    openingBalance: number;
    currentBalance: number;
    includeInNetWorth: boolean;
    active: boolean;
  }) => void;
}) {
  const { state } = useFinance();
  const existing = editing?.id ? state.accounts.find((a) => a.id === editing.id) : null;
  const [name, setName] = useState(existing?.name || "");
  const [institution, setInstitution] = useState(existing?.institution || "");
  const [type, setType] = useState<AccountType>(existing?.type || "checking");
  const [balance, setBalance] = useState(existing?.currentBalance || 0);
  const [opening, setOpening] = useState(existing?.openingBalance ?? 0);
  const [includeInNetWorth, setIncludeInNetWorth] = useState(existing?.includeInNetWorth ?? true);

  return (
    <Dialog open={!!editing} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing?.id ? "Edit Account" : "Add Account"}</DialogTitle>
          <DialogDescription>Record a financial account and its current balance.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Account Nickname *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Everyday Checking"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Institution</Label>
            <Input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. First National"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as AccountType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                {editing?.id ? "Current Balance" : "Opening Balance"} *
              </Label>
              <Input
                type="number"
                step="0.01"
                value={balance ? balance / 100 : ""}
                onChange={(e) => setBalance(Math.round((parseFloat(e.target.value) || 0) * 100))}
                placeholder="0.00"
              />
            </div>
          </div>
          {editing?.id && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Opening Balance (ledger start) *</Label>
              <Input
                type="number"
                step="0.01"
                value={opening ? opening / 100 : ""}
                onChange={(e) => setOpening(Math.round((parseFloat(e.target.value) || 0) * 100))}
                placeholder="0.00"
              />
              <p className="text-xs text-muted-foreground">
                This is the balance the Transaction Ledger uses as its starting point for this
                account. Change it to adjust what the ledger shows at the top.
              </p>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeInNetWorth}
              onChange={(e) => setIncludeInNetWorth(e.target.checked)}
              className="size-4 rounded border-input"
            />
            Include in net worth
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!name) {
                toast.error("Enter an account name");
                return;
              }
              onSave({
                name,
                institution,
                type,
                openingBalance: editing?.id ? opening : (existing?.openingBalance ?? balance),
                currentBalance: balance,
                includeInNetWorth,
                active: existing?.active ?? true,
              });
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HistoryDialog({
  account,
  onClose,
  onAddSnap,
  onDeleteSnap,
}: {
  account: Account | null;
  onClose: () => void;
  onAddSnap: (balance: number, note?: string) => void;
  onDeleteSnap: (snapId: string) => void;
}) {
  const [newBal, setNewBal] = useState("");
  const [newNote, setNewNote] = useState("");
  if (!account) return null;
  const pts = accountBalanceHistory(account);
  const snaps = (account.balanceHistory ?? []).slice().sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Dialog open={!!account} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5" /> {account.name} — Balance History
          </DialogTitle>
          <DialogDescription>
            Balance snapshots over time. Record a snapshot to track a balance point without changing
            the current balance; reconcile to set a new actual balance.
          </DialogDescription>
        </DialogHeader>

        {pts.length > 1 ? (
          <div className="rounded-lg border border-border p-2">
            <AccountBalanceTrend data={pts} />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No history yet. Record a snapshot or reconcile to start tracking this account's balance
            over time.
          </div>
        )}

        <div className="rounded-lg border border-border bg-muted/30 p-3">
          <div className="mb-2 text-xs font-medium text-foreground">Record a balance snapshot</div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label className="text-xs">Balance ($)</Label>
              <Input
                type="number"
                step="0.01"
                value={newBal}
                onChange={(e) => setNewBal(e.target.value)}
                placeholder="0.00"
                className="w-32"
              />
            </div>
            <div className="min-w-[140px] flex-1 space-y-1">
              <Label className="text-xs">Note (optional)</Label>
              <Input
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="e.g. mid-month check"
              />
            </div>
            <Button
              size="sm"
              onClick={() => {
                const v = Math.round((parseFloat(newBal) || 0) * 100);
                if (!v) {
                  toast.error("Enter a balance");
                  return;
                }
                onAddSnap(v, newNote || undefined);
                setNewBal("");
                setNewNote("");
              }}
            >
              <Plus className="h-4 w-4" /> Snapshot
            </Button>
          </div>
        </div>

        <div className="max-h-52 space-y-1.5 overflow-auto">
          {snaps.length ? (
            snaps.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-1.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-medium tabular-nums text-foreground">
                    {money(s.balance)}
                  </span>
                  <span className="ml-2 text-xs text-muted-foreground">{shortDate(s.date)}</span>
                  {s.note && (
                    <span className="ml-2 truncate text-xs text-muted-foreground">· {s.note}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize text-[10px]">
                    {s.source}
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={() => onDeleteSnap(s.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p className="py-2 text-center text-xs text-muted-foreground">No snapshots recorded.</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReconcileDialog({
  account,
  onClose,
  onSave,
}: {
  account: Account | null;
  onClose: () => void;
  onSave: (newBalance: number, note?: string) => void;
}) {
  const [bal, setBal] = useState("");
  const [note, setNote] = useState("");
  if (!account) return null;
  const diff = (Math.round((parseFloat(bal) || 0) * 100) - account.currentBalance) / 100;
  return (
    <Dialog open={!!account} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5" /> Reconcile {account.name}
          </DialogTitle>
          <DialogDescription>
            Set the actual current balance (e.g. after checking your bank statement). The difference
            is logged as a reconciliation entry in the balance history.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Current balance</span>
            <span className="font-semibold tabular-nums">{money(account.currentBalance)}</span>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Actual Balance ($) *</Label>
            <Input
              type="number"
              step="0.01"
              value={bal}
              onChange={(e) => setBal(e.target.value)}
              placeholder="0.00"
              autoFocus
            />
            {bal && (
              <p className={`text-xs ${diff >= 0 ? "text-success" : "text-destructive"}`}>
                Difference: {diff >= 0 ? "+" : ""}
                {diff.toFixed(2)}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Note (optional)</Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. statement reconciliation"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              const v = Math.round((parseFloat(bal) || 0) * 100);
              if (!bal) {
                toast.error("Enter the actual balance");
                return;
              }
              onSave(v, note || undefined);
            }}
          >
            Reconcile
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdjustDialog({
  account,
  onClose,
  onSave,
}: {
  account: Account | null;
  onClose: () => void;
  onSave: (delta: number, note?: string) => void;
}) {
  const [amt, setAmt] = useState("");
  const [dir, setDir] = useState<"add" | "subtract">("add");
  const [note, setNote] = useState("");
  if (!account) return null;
  const deltaCents = Math.round((parseFloat(amt) || 0) * 100) * (dir === "subtract" ? -1 : 1);
  const projected = account.currentBalance + deltaCents;
  return (
    <Dialog open={!!account} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sliders className="h-5 w-5" /> Adjust {account.name}
          </DialogTitle>
          <DialogDescription>
            Apply a balance change (interest, fees, dividends, corrections) without a full
            reconciliation. The adjustment is logged in the balance history.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Current balance</span>
            <span className="font-semibold tabular-nums">{money(account.currentBalance)}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Direction</Label>
              <Select value={dir} onValueChange={(v) => setDir(v as "add" | "subtract")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="add">Add (+)</SelectItem>
                  <SelectItem value="subtract">Subtract (−)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Amount ($) *</Label>
              <Input
                type="number"
                step="0.01"
                value={amt}
                onChange={(e) => setAmt(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Reason (optional)</Label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. interest, monthly fee, dividend"
            />
          </div>
          {amt && (
            <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Projected balance</span>
              <span className="font-semibold tabular-nums">{money(projected)}</span>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!amt) {
                toast.error("Enter an amount");
                return;
              }
              onSave(deltaCents, note || undefined);
            }}
          >
            Apply Adjustment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
