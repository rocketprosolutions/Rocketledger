import { useState } from "react";
import {
  Repeat,
  Plus,
  CheckCircle2,
  Zap,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import {
  money,
  shortDate,
  todayISO,
  monthLabel,
  isSameMonth,
  daysBetween,
} from "@/lib/finance/money";
import { billStatus } from "@/lib/finance/selectors";
import { isBillPaid } from "@/lib/finance/bill-status";
import { generateUpcomingBills } from "@/lib/finance/bill-recurring";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import type { Bill, BillStatus, Frequency } from "@/lib/finance/types";

const RECURRING_FREQS: Frequency[] = [
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "annual",
];

export function MakeRecurringDialog({
  bill,
  onClose,
  onApply,
}: {
  bill: Bill | null;
  onClose: () => void;
  onApply: (frequency: Frequency, monthsAhead: number) => void;
}) {
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [monthsAhead, setMonthsAhead] = useState(6);
  return (
    <Dialog open={!!bill} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Repeat className="h-5 w-5" /> Make &ldquo;{bill?.name}&rdquo; recurring
          </DialogTitle>
          <DialogDescription>
            Set a recurring frequency and generate upcoming occurrences from this bill&rsquo;s due
            date. Existing bills for those dates are skipped so nothing is duplicated.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Frequency</Label>
            <Select value={frequency} onValueChange={(v) => setFrequency(v as Frequency)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RECURRING_FREQS.map((f) => (
                  <SelectItem key={f} value={f} className="capitalize">
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Generate occurrences for next</Label>
            <Select value={String(monthsAhead)} onValueChange={(v) => setMonthsAhead(Number(v))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 6, 12].map((m) => (
                  <SelectItem key={m} value={String(m)}>
                    {m} month{m > 1 ? "s" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            Starting from {bill ? shortDate(bill.dueDate) : ""}, the bill&rsquo;s frequency will be
            set to <span className="font-medium capitalize">{frequency}</span> and future
            occurrences created.
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => onApply(frequency, monthsAhead)}>
            <Repeat className="h-4 w-4" /> Apply &amp; Generate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function applyRecurringToBill(
  bill: Bill,
  freq: Frequency,
  monthsAhead: number,
  allBills: Bill[],
): { bills: Bill[]; newBills: Bill[]; created: number; skipped: number } {
  const stamp = new Date().toISOString();
  const updated = allBills.map((b) =>
    b.id === bill.id ? { ...b, frequency: freq, updatedAt: stamp } : b,
  );
  const template = { ...bill, frequency: freq };
  const { newBills, result } = generateUpcomingBills(
    updated.map((b) => (b.id === bill.id ? template : b)),
    monthsAhead,
  );
  return {
    bills: newBills.length ? [...updated, ...newBills] : updated,
    newBills,
    created: result.created,
    skipped: result.skipped,
  };
}

export function BillDialog({
  open,
  editing,
  onOpenChange,
  onAdd,
  onUpdate,
}: {
  open: boolean;
  editing: Bill | null;
  onOpenChange: (v: boolean) => void;
  onAdd: (b: Omit<Bill, "id" | "createdAt" | "updatedAt">) => void;
  onUpdate: (id: string, patch: Partial<Bill>) => void;
}) {
  const { state } = useFinance();
  const [name, setName] = useState(editing?.name || "");
  const [payee, setPayee] = useState(editing?.payee || "");
  const [amountDue, setAmountDue] = useState(editing?.amountDue || 0);
  const [dueDate, setDueDate] = useState(editing?.dueDate || todayISO());
  const [frequency, setFrequency] = useState(editing?.frequency || "monthly");
  const [categoryId, setCategoryId] = useState(editing?.categoryId || "");
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId || null);
  const [autopay, setAutopay] = useState(editing?.autopay ?? false);
  const [paidDate, setPaidDate] = useState(editing?.paidDate ?? "");
  void state;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Bill" : "Add Bill"}</DialogTitle>
          <DialogDescription>Add or edit a recurring bill.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Bill Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Payee</Label>
            <Input value={payee} onChange={(e) => setPayee(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Amount Due *</Label>
              <Input
                type="number"
                step="0.01"
                value={amountDue ? amountDue / 100 : ""}
                onChange={(e) => setAmountDue(Math.round((parseFloat(e.target.value) || 0) * 100))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Due Date *</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Frequency</Label>
            <Select value={frequency} onValueChange={(v) => setFrequency(v as Frequency)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(
                  [
                    "weekly",
                    "biweekly",
                    "semimonthly",
                    "monthly",
                    "quarterly",
                    "annual",
                    "one-time",
                    "irregular",
                  ] as Frequency[]
                ).map((f) => (
                  <SelectItem key={f} value={f} className="capitalize">
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Category</Label>
            <Select
              value={categoryId || "none"}
              onValueChange={(v) => setCategoryId(v === "none" ? "" : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {state.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Payment Account</Label>
            <Select
              value={accountId || "none"}
              onValueChange={(v) => setAccountId(v === "none" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {state.accounts
                  .filter((a) => a.active)
                  .map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autopay}
              onChange={(e) => setAutopay(e.target.checked)}
              className="size-4 rounded border-input"
            />{" "}
            Autopay enabled
          </label>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Date Paid (optional)</Label>
            <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              Set to mark this bill as paid on a specific date — it syncs to the ledger as
              confirmed. Leave blank if not yet paid; the ledger confirm date will be used instead.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!name) {
                toast.error("Enter a bill name");
                return;
              }
              if (amountDue <= 0) {
                toast.error("Enter an amount");
                return;
              }
              const data = {
                name,
                payee,
                amountDue,
                dueDate,
                frequency: frequency as never,
                categoryId: categoryId || null,
                accountId,
                autopay,
                minimumPayment: amountDue,
                status: (paidDate
                  ? "paid"
                  : editing?.status === "skipped"
                    ? "skipped"
                    : "upcoming") as BillStatus,
                paidDate: paidDate || null,
                reminderDays: editing?.reminderDays ?? 3,
                notes: editing?.notes || "",
              };
              if (editing) {
                onUpdate(editing.id, data);
                toast.success("Bill updated");
              } else {
                onAdd(data);
                toast.success("Bill added");
              }
              onOpenChange(false);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MonthlyBillsView({
  bills,
  viewMonth,
  setViewMonth,
  onPay,
  onEdit,
  onDel,
  onRecurring,
}: {
  bills: Bill[];
  viewMonth: { year: number; month: number };
  setViewMonth: (m: { year: number; month: number }) => void;
  onPay: (b: Bill) => void;
  onEdit: (b: Bill) => void;
  onDel: (id: string) => void;
  onRecurring: (b: Bill) => void;
}) {
  const { year, month } = viewMonth;
  const monthBills = bills
    .filter((b) => isSameMonth(b.dueDate, year, month))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const total = monthBills.reduce((s, b) => s + b.amountDue, 0);
  const paid = monthBills.filter((b) => isBillPaid(b));
  const paidTotal = paid.reduce((s, b) => s + b.amountDue, 0);

  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2">
        <Button size="icon" variant="ghost" onClick={() => shift(-1)} aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-center">
          <div className="text-sm font-semibold text-foreground">{monthLabel(year, month)}</div>
          <div className="text-xs text-muted-foreground">
            {monthBills.length} bill{monthBills.length !== 1 ? "s" : ""} · {money(total)} total
            {paid.length > 0 && ` · ${money(paidTotal)} paid`}
          </div>
        </div>
        <Button size="icon" variant="ghost" onClick={() => shift(1)} aria-label="Next month">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {monthBills.length ? (
        <BillRowList
          bills={monthBills}
          onPay={onPay}
          onEdit={onEdit}
          onDel={onDel}
          onRecurring={onRecurring}
        />
      ) : (
        <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
          No bills due in {monthLabel(year, month)}
        </div>
      )}
    </div>
  );
}

export function BillRowList({
  bills,
  onPay,
  onEdit,
  onDel,
  onRecurring,
}: {
  bills: Bill[];
  onPay: (b: Bill) => void;
  onEdit: (b: Bill) => void;
  onDel: (id: string) => void;
  onRecurring: (b: Bill) => void;
}) {
  return (
    <div className="space-y-2">
      {bills.map((b) => (
        <BillRow
          key={b.id}
          b={b}
          onPay={onPay}
          onEdit={onEdit}
          onDel={onDel}
          onRecurring={onRecurring}
        />
      ))}
    </div>
  );
}

function BillRow({
  b,
  onPay,
  onEdit,
  onDel,
  onRecurring,
}: {
  b: Bill;
  onPay: (b: Bill) => void;
  onEdit: (b: Bill) => void;
  onDel: (id: string) => void;
  onRecurring: (b: Bill) => void;
}) {
  const days = daysBetween(todayISO(), b.dueDate);
  const st = billStatus(b);
  const paid = isBillPaid(b);
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 ${st === "overdue" ? "border-destructive/30 bg-destructive/5" : "border-border"}`}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-foreground">{b.name}</span>
          {b.autopay && (
            <Badge variant="secondary" className="text-[10px]">
              <Zap className="h-3 w-3" /> autopay
            </Badge>
          )}
          {b.frequency !== "one-time" && (
            <Badge variant="outline" className="text-[10px] capitalize">
              <Repeat className="h-3 w-3" /> {b.frequency}
            </Badge>
          )}
          {paid && (
            <Badge variant="secondary" className="text-[10px] bg-success/20 text-success">
              paid
            </Badge>
          )}
          {st === "overdue" && (
            <Badge variant="secondary" className="text-[10px] bg-destructive/15 text-destructive">
              overdue
            </Badge>
          )}
          {st === "due-today" && (
            <Badge variant="secondary" className="text-[10px] bg-warning/20 text-warning">
              due today
            </Badge>
          )}
          {st === "due-soon" && (
            <Badge variant="secondary" className="text-[10px] bg-warning/10 text-warning">
              due soon
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          {b.payee} · due {shortDate(b.dueDate)} ·{" "}
          {days >= 0 ? `${days}d` : `${Math.abs(days)}d ago`}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-semibold tabular-nums text-foreground">
          {money(b.amountDue)}
        </span>
        {!paid && (
          <Button size="sm" variant="default" onClick={() => onPay(b)}>
            <CheckCircle2 className="h-4 w-4" />
          </Button>
        )}
        <Button
          size="icon"
          variant="ghost"
          onClick={() => onRecurring(b)}
          title={b.frequency === "one-time" ? "Make recurring" : "Edit recurring series"}
        >
          <Repeat className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="ghost" onClick={() => onEdit(b)}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button size="icon" variant="ghost" onClick={() => onDel(b.id)}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>
    </div>
  );
}
