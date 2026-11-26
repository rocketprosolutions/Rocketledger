import { useState } from "react";
import { useFinance } from "@/lib/finance/store";
import { todayISO } from "@/lib/finance/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import type { LedgerEntry } from "@/lib/finance/ledger";
import type { IncomeStatus, Frequency } from "@/lib/finance/types";

const INCOME_STATUSES: IncomeStatus[] = ["expected", "received", "overdue", "canceled"];
const FREQUENCIES: Frequency[] = [
  "one-time",
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "annual",
  "irregular",
];

/**
 * Edit a single ledger entry by routing to the correct underlying record
 * (income / expense / bill / transfer / debt-payment / savings / tax).
 * Opening/adjustment entries are not editable from the ledger.
 */
export function LedgerEditDialog({
  entry,
  onClose,
}: {
  entry: LedgerEntry | null;
  onClose: () => void;
}) {
  if (!entry) return null;
  return <LedgerEditForm key={entry.id} entry={entry} onClose={onClose} />;
}

function LedgerEditForm({ entry, onClose }: { entry: LedgerEntry; onClose: () => void }) {
  const {
    state,
    updateIncome,
    updateExpense,
    updateBill,
    updateTransfer,
    deleteTransfer,
    deleteDebtPayment,
    deleteSavingsContribution,
    deleteExpense,
    deleteIncome,
    deleteTaxPayment,
    deleteBill,
    updateRefund,
    deleteRefund,
  } = useFinance();

  // Initialize from the entry (runs once on mount thanks to the `key`)
  const [amount, setAmount] = useState(entry.amount);
  const [date, setDate] = useState(entry.date);
  const [accountId, setAccountId] = useState<string | null>(entry.accountId);
  const [description, setDescription] = useState(entry.description);
  const [incomeStatus, setIncomeStatus] = useState<IncomeStatus>(
    entry.type === "income"
      ? (state.income.find((i) => i.id === entry.refId)?.status ?? "expected")
      : "expected",
  );
  const [frequency, setFrequency] = useState<Frequency>(
    entry.type === "income"
      ? (state.income.find((i) => i.id === entry.refId)?.frequency ?? "monthly")
      : entry.type === "bill"
        ? (state.bills.find((b) => b.id === entry.refId)?.frequency ?? "monthly")
        : "monthly",
  );
  // Date Paid override — for bills this maps to bill.paidDate (marks the bill
  // paid on that date and syncs to the ledger as confirmed). For income, it
  // maps to actualDate when status is "received". Leave blank to keep the
  // confirm-date behavior.
  const [paidDate, setPaidDate] = useState<string>(
    entry.type === "bill"
      ? (state.bills.find((b) => b.id === entry.refId)?.paidDate ?? "")
      : entry.type === "income"
        ? (state.income.find((i) => i.id === entry.refId)?.actualDate ?? "")
        : "",
  );

  const editable =
    entry.type !== "opening" &&
    entry.type !== "adjustment" &&
    entry.type !== "tax" &&
    entry.type !== "savings" &&
    entry.type !== "debt-payment";

  const save = () => {
    if (!entry) return;
    const amt = Math.max(0, Math.round(amount || 0));
    if (amt <= 0 && entry.type !== "transfer-in" && entry.type !== "transfer-out") {
      toast.error("Enter an amount greater than zero");
      return;
    }
    switch (entry.type) {
      case "income": {
        const rec = state.income.find((i) => i.id === entry.refId);
        if (!rec) break;
        // A Date Paid entered here overrides the confirm date: it marks the
        // income as received on that date. Clearing it reverts to expected.
        const willBeReceived = !!paidDate;
        updateIncome(rec.id, {
          grossAmount: amt + rec.taxesWithheld + rec.otherDeductions,
          expectedDate: date,
          accountId,
          status: willBeReceived ? "received" : incomeStatus,
          // The ledger shows actualDate for received income and expectedDate
          // otherwise, so update whichever one the row is keyed on.
          actualDate: willBeReceived ? paidDate : null,
          frequency,
          source: description || rec.source,
        });
        toast.success("Income updated");
        break;
      }
      case "expense": {
        const rec = state.expenses.find((e) => e.id === entry.refId);
        if (rec) {
          updateExpense(rec.id, {
            amount: amt,
            date,
            accountId,
            name: description || rec.name,
          });
          toast.success("Expense updated");
        }
        break;
      }
      case "bill": {
        // Ledger bill entries are keyed to the bill id (refId).
        const bill = state.bills.find((b) => b.id === entry.refId);
        if (bill) {
          // A Date Paid entered here overrides the confirm date: it marks the
          // bill paid on that date and syncs to the ledger as confirmed
          // (debits the account, records a BillPayment). Clearing it reverts
          // the bill to upcoming.
          updateBill(bill.id, {
            amountDue: amt,
            dueDate: date,
            accountId,
            name: description || bill.name,
            status: paidDate ? "paid" : "upcoming",
            paidDate: paidDate || null,
          });
          toast.success("Bill updated");
        }
        break;
      }
      case "transfer-out":
      case "transfer-in": {
        const t = state.transfers.find((tr) => tr.id === entry.refId);
        if (!t) break;
        updateTransfer(t.id, { amount: amt, date, notes: description });
        toast.success("Transfer updated");
        break;
      }
      case "debt-payment": {
        // Debt payments are historical; editing the amount here would require
        // re-amortizing the debt. We allow date + description edits only.
        toast.message("Debt payments can be deleted from the Debt Manager");
        break;
      }
      case "savings": {
        toast.message("Savings contributions can be edited from Savings & Goals");
        break;
      }
      case "refund": {
        const rec = state.refunds.find((r) => r.id === entry.refId);
        if (rec) {
          updateRefund(rec.id, {
            amount: amt,
            date,
            accountId,
            description: description || rec.description,
          });
          toast.success("Refund updated");
        }
        break;
      }
      default:
        break;
    }
    onClose();
  };

  const remove = () => {
    if (!entry) return;
    switch (entry.type) {
      case "income":
        deleteIncome(entry.refId);
        toast.success("Income deleted");
        break;
      case "expense":
        deleteExpense(entry.refId);
        toast.success("Expense deleted");
        break;
      case "bill":
        deleteBill(entry.refId);
        toast.success("Bill deleted");
        break;
      case "transfer-out":
      case "transfer-in":
        deleteTransfer(entry.refId);
        toast.success("Transfer deleted");
        break;
      case "debt-payment":
        deleteDebtPayment(entry.refId);
        toast.success("Debt payment deleted");
        break;
      case "savings":
        deleteSavingsContribution(entry.refId);
        toast.success("Savings contribution deleted");
        break;
      case "tax":
        deleteTaxPayment(entry.refId);
        toast.success("Tax payment deleted");
        break;
      case "refund":
        deleteRefund(entry.refId);
        toast.success("Refund deleted");
        break;
      default:
        toast.error("This entry cannot be deleted from the ledger");
        break;
    }
    onClose();
  };

  const accounts = state.accounts.filter((a) => a.active);
  const title =
    entry.type === "income"
      ? "Edit Income"
      : entry.type === "expense"
        ? "Edit Expense"
        : entry.type === "bill"
          ? "Edit Bill / Expense"
          : entry.type === "transfer-out" || entry.type === "transfer-in"
            ? "Edit Transfer"
            : entry.type === "debt-payment"
              ? "Debt Payment"
              : entry.type === "savings"
                ? "Savings Contribution"
                : entry.type === "refund"
                  ? "Edit Refund / Reversal"
                  : "Edit Entry";

  return (
    <Dialog open={!!entry} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {editable
              ? "Update this transaction. Changes flow through to all linked accounts and reports."
              : "This entry is derived from another record and can only be deleted here."}
          </DialogDescription>
        </DialogHeader>
        {editable ? (
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  {entry.type === "bill" ? "Amount Due" : "Amount"}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount ? amount / 100 : ""}
                  onChange={(e) => setAmount(Math.round((parseFloat(e.target.value) || 0) * 100))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  {entry.type === "bill" ? "Due Date" : "Date"}
                </Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Account</Label>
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
            {entry.type === "income" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Status</Label>
                  <Select
                    value={incomeStatus}
                    onValueChange={(v) => setIncomeStatus(v as IncomeStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INCOME_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Frequency</Label>
                  <Select value={frequency} onValueChange={(v) => setFrequency(v as Frequency)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCIES.map((f) => (
                        <SelectItem key={f} value={f} className="capitalize">
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            {(entry.type === "bill" || entry.type === "income") && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Date Paid (optional)</Label>
                <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
                <p className="text-xs text-muted-foreground">
                  {entry.type === "bill"
                    ? "Set to mark this bill as paid on a specific date — it syncs to the ledger as confirmed. Leave blank if not yet paid; the ledger confirm date will be used instead."
                    : "Set to mark this income as received on a specific date. Leave blank to keep it expected; the ledger confirm date will be used instead."}
                </p>
              </div>
            )}
            {(entry.type === "transfer-out" || entry.type === "transfer-in") && (
              <p className="text-xs text-muted-foreground">
                Editing the amount updates both sides of the transfer. Net worth is unaffected.
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            This {entry.type.replace("-", " ")} entry is generated from another record. You can
            delete it here, or edit the source record on its dedicated page.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={remove}>
            Delete
          </Button>
          {editable && <Button onClick={save}>Save</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
