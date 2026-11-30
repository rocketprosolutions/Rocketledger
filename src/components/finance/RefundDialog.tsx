import { useState, useEffect } from "react";
import { useFinance } from "@/lib/finance/store";
import { todayISO } from "@/lib/finance/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { RefundKind } from "@/lib/finance/types";

const KINDS: { value: RefundKind; label: string }[] = [
  { value: "refund", label: "Refund" },
  { value: "reversal", label: "Reversal" },
  { value: "credit", label: "Bill Credit" },
];

export function RefundDialog({
  open,
  onOpenChange,
  linkedExpenseId,
  presetAccountId,
  presetKind,
  title,
  description: descriptionProp,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  linkedExpenseId?: string | null;
  presetAccountId?: string | null;
  presetKind?: RefundKind;
  title?: string;
  description?: string;
}) {
  const { state, addRefund } = useFinance();
  const linked = linkedExpenseId ? state.expenses.find((e) => e.id === linkedExpenseId) : null;

  const [description, setDescription] = useState(linked ? `Refund — ${linked.name}` : "");
  const [amount, setAmount] = useState(linked ? linked.amount / 100 : 0);
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState<string | null>(
    presetAccountId ?? linked?.accountId ?? null,
  );
  const [categoryId, setCategoryId] = useState<string | null>(linked?.categoryId ?? null);
  const [kind, setKind] = useState<RefundKind>(presetKind ?? "refund");
  const [billType, setBillType] = useState("");
  const [notes, setNotes] = useState("");

  // Reset the form whenever the dialog is (re)opened so stale values from a
  // previous "Add Refund" open don't bleed into an "Add Credit" open (and
  // vice-versa). `useState` initializers only run once on mount, so without
  // this the Kind/type and title would be frozen at whatever the dialog was
  // first opened with.
  useEffect(() => {
    if (!open) return;
    setDescription(linked ? `Refund — ${linked.name}` : "");
    setAmount(linked ? linked.amount / 100 : 0);
    setDate(todayISO());
    setAccountId(presetAccountId ?? linked?.accountId ?? null);
    setCategoryId(linked?.categoryId ?? null);
    setKind(presetKind ?? "refund");
    setBillType("");
    setNotes("");
  }, [open, linked, presetAccountId, presetKind]);

  const actionLabel = kind === "credit" ? "Credit" : kind === "reversal" ? "Reversal" : "Refund";

  const accounts = state.accounts.filter((a) => a.active);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title ?? `Record ${actionLabel}`}</DialogTitle>
          <DialogDescription>
            {descriptionProp ??
              "Money returned for a prior transaction — a returned purchase, a bill credit, a reversed fee. It is added back to the receiving account and can net against the original expense's category in reports."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Description *</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Returned jacket to store"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Amount ($) *</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={amount || ""}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Date *</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Receiving Account</Label>
              <Select
                value={accountId || "none"}
                onValueChange={(v) => setAccountId(v === "none" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Type</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as RefundKind)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KINDS.map((k) => (
                    <SelectItem key={k.value} value={k.value}>
                      {k.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Custom Bill Type (optional)</Label>
            <Input
              value={billType}
              onChange={(e) => setBillType(e.target.value)}
              placeholder="e.g. Statement Credit, Cashback, Promo Credit"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">
              Category (optional — nets against spending)
            </Label>
            <Select
              value={categoryId || "none"}
              onValueChange={(v) => setCategoryId(v === "none" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {state.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Notes (optional)</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. store credit, partial refund"
              rows={2}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!description.trim()) {
                toast.error("Enter a description");
                return;
              }
              const amt = Math.round(amount * 100);
              if (amt <= 0) {
                toast.error("Enter an amount greater than zero");
                return;
              }
              addRefund({
                description: description.trim(),
                amount: amt,
                date,
                accountId,
                categoryId,
                kind,
                billType: billType.trim() || null,
                linkedExpenseId: linkedExpenseId ?? null,
                notes,
              });
              toast.success(`${actionLabel} recorded`);
              onOpenChange(false);
            }}
          >
            Record {actionLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
