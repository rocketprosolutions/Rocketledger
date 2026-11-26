// QuickAddBill — focused bill quick-add dialog. Extracted from quick-add.tsx
// so the "Date Paid" override can live in its own module. Setting a Date Paid
// marks the bill as paid on that date and syncs it to the ledger as confirmed
// (debits the account, records a BillPayment) — no separate confirm step
// needed. Leaving it blank keeps the bill upcoming; the ledger confirm date
// is used instead.
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFinance } from "@/lib/finance/store";
import { toCents } from "@/lib/finance/money";
import { toast } from "sonner";
import { Field, MoneyInput, AccountSelect, CategorySelect } from "./quick-add";

export function QuickAddBill({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { addBill } = useFinance();
  const [name, setName] = useState("");
  const [payee, setPayee] = useState("");
  const [amountDue, setAmountDue] = useState(0);
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState("monthly");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [autopay, setAutopay] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [paidDate, setPaidDate] = useState("");

  const reset = () => {
    setName("");
    setPayee("");
    setAmountDue(0);
    setDueDate(new Date().toISOString().slice(0, 10));
    setFrequency("monthly");
    setAccountId(null);
    setAutopay(false);
    setCategoryId("");
    setPaidDate("");
  };
  const submit = () => {
    if (!name) {
      toast.error("Enter a bill name");
      return;
    }
    if (amountDue <= 0) {
      toast.error("Enter an amount");
      return;
    }
    addBill({
      name,
      payee,
      amountDue,
      dueDate,
      frequency: frequency as never,
      categoryId: categoryId || null,
      accountId,
      autopay,
      minimumPayment: amountDue,
      status: paidDate ? "paid" : "upcoming",
      paidDate: paidDate || null,
      reminderDays: 3,
      notes: "",
    });
    toast.success(paidDate ? "Bill added & marked paid" : "Bill added");
    reset();
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Bill</DialogTitle>
          <DialogDescription>Add a recurring or one-time bill.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Bill Name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rent" />
          </Field>
          <Field label="Company / Payee">
            <Input value={payee} onChange={(e) => setPayee(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount Due" required>
              <MoneyInput value={amountDue} onChange={setAmountDue} />
            </Field>
            <Field label="Due Date" required>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Frequency">
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["weekly", "monthly", "quarterly", "annual", "one-time"].map((f) => (
                    <SelectItem key={f} value={f} className="capitalize">
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Payment Account">
              <AccountSelect value={accountId} onChange={setAccountId} />
            </Field>
          </div>
          <Field label="Category">
            <CategorySelect value={categoryId} onChange={setCategoryId} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autopay}
              onChange={(e) => setAutopay(e.target.checked)}
              className="size-4 rounded border-input"
            />
            Autopay enabled
          </label>
          <Field label="Date Paid (optional)">
            <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Add Bill</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// keep toCents referenced for tree-shaking parity with the original module
void toCents;
