import { useState, useEffect, type ReactNode } from "react";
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

export function Field({
  label,
  children,
  required,
}: {
  label: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
    </div>
  );
}

export function MoneyInput({
  value,
  onChange,
  placeholder,
}: {
  value: number;
  onChange: (cents: number) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(value ? (value / 100).toString() : "");
  useEffect(() => {
    setText(value ? (value / 100).toString() : "");
  }, [value]);
  return (
    <Input
      type="number"
      step="0.01"
      min="0"
      inputMode="decimal"
      placeholder={placeholder || "0.00"}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(toCents(parseFloat(e.target.value) || 0));
      }}
    />
  );
}

export function AccountSelect({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
}) {
  const { state } = useFinance();
  const accounts = state.accounts.filter((a) => a.active);
  return (
    <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? null : v)}>
      <SelectTrigger>
        <SelectValue placeholder="Select account" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">None</SelectItem>
        {accounts.map((a) => (
          <SelectItem key={a.id} value={a.id}>
            {a.name} ({a.type})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function CategorySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { state } = useFinance();
  const groups = [...new Set(state.categories.map((c) => c.group))];
  return (
    <Select value={value || "none"} onValueChange={(v) => onChange(v === "none" ? "" : v)}>
      <SelectTrigger>
        <SelectValue placeholder="Select category" />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {groups.map((g) => (
          <SelectGroup key={g}>
            <SelectLabel>{g}</SelectLabel>
            {state.categories
              .filter((c) => c.group === g)
              .map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

// re-export the group components for convenience
import { SelectGroup, SelectLabel } from "@/components/ui/select";

export interface QuickAddConfig {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function QuickAddIncome({ open, onOpenChange }: QuickAddConfig) {
  const { addIncome } = useFinance();
  const [source, setSource] = useState("");
  const [category, setCategory] = useState("Salary");
  const [gross, setGross] = useState(0);
  const [taxes, setTaxes] = useState(0);
  const [deductions, setDeductions] = useState(0);
  const [expectedDate, setExpectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState<string | null>(null);

  const reset = () => {
    setSource("");
    setCategory("Salary");
    setGross(0);
    setTaxes(0);
    setDeductions(0);
    setExpectedDate(new Date().toISOString().slice(0, 10));
    setAccountId(null);
  };

  const submit = () => {
    if (!source) {
      toast.error("Enter an income source");
      return;
    }
    if (gross <= 0) {
      toast.error("Enter a gross amount");
      return;
    }
    addIncome({
      source,
      category,
      grossAmount: gross,
      taxesWithheld: taxes,
      otherDeductions: deductions,
      expectedDate,
      actualDate: null,
      frequency: "monthly",
      accountId,
      status: "expected",
      notes: "",
    });
    toast.success("Income added");
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Income</DialogTitle>
          <DialogDescription>Record an expected or received income payment.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Income Source" required>
            <Input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g. ABC Insurance Co"
            />
          </Field>
          <Field label="Category" required>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  "Salary",
                  "Hourly Wages",
                  "Insurance Commissions",
                  "Renewal Commissions",
                  "Freelance Income",
                  "Contract/1099 Income",
                  "Business Distributions",
                  "Bonuses",
                  "Reimbursements",
                  "Other Income",
                ].map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Gross" required>
              <MoneyInput value={gross} onChange={setGross} />
            </Field>
            <Field label="Taxes Withheld">
              <MoneyInput value={taxes} onChange={setTaxes} />
            </Field>
            <Field label="Other Deductions">
              <MoneyInput value={deductions} onChange={setDeductions} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expected Date" required>
              <Input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
              />
            </Field>
            <Field label="Receiving Account">
              <AccountSelect value={accountId} onChange={setAccountId} />
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Add Income</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function QuickAddExpense({ open, onOpenChange }: QuickAddConfig) {
  const { addExpense } = useFinance();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [merchant, setMerchant] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [essential, setEssential] = useState(false);

  const reset = () => {
    setName("");
    setAmount(0);
    setDate(new Date().toISOString().slice(0, 10));
    setMerchant("");
    setCategoryId("");
    setAccountId(null);
    setEssential(false);
  };
  const submit = () => {
    if (!name) {
      toast.error("Enter an expense name");
      return;
    }
    if (amount <= 0) {
      toast.error("Enter an amount");
      return;
    }
    if (!categoryId) {
      toast.error("Select a category");
      return;
    }
    addExpense({
      name,
      amount,
      date,
      merchant,
      categoryId,
      subcategory: "",
      accountId,
      paymentMethod: "Debit",
      recurring: false,
      essential,
      notes: "",
    });
    toast.success("Expense added");
    reset();
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Expense</DialogTitle>
          <DialogDescription>Record a new expense transaction.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Expense Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Groceries"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount" required>
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
            <Field label="Date" required>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Merchant">
            <Input
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="e.g. Whole Foods"
            />
          </Field>
          <Field label="Category" required>
            <CategorySelect value={categoryId} onChange={setCategoryId} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Payment Account">
              <AccountSelect value={accountId} onChange={setAccountId} />
            </Field>
            <Field label="Essential">
              <Select
                value={essential ? "yes" : "no"}
                onValueChange={(v) => setEssential(v === "yes")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">Essential</SelectItem>
                  <SelectItem value="no">Non-essential</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Add Expense</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function QuickAddBill({ open, onOpenChange }: QuickAddConfig) {
  const { addBill } = useFinance();
  const [name, setName] = useState("");
  const [payee, setPayee] = useState("");
  const [amountDue, setAmountDue] = useState(0);
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState("monthly");
  const [accountId, setAccountId] = useState<string | null>(null);
  const [autopay, setAutopay] = useState(false);
  const [categoryId, setCategoryId] = useState("");

  const reset = () => {
    setName("");
    setPayee("");
    setAmountDue(0);
    setDueDate(new Date().toISOString().slice(0, 10));
    setFrequency("monthly");
    setAccountId(null);
    setAutopay(false);
    setCategoryId("");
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
      status: "upcoming",
      reminderDays: 3,
      notes: "",
    });
    toast.success("Bill added");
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

export function QuickAddDebt({ open, onOpenChange }: QuickAddConfig) {
  const { addDebt } = useFinance();
  const [creditor, setCreditor] = useState("");
  const [nickname, setNickname] = useState("");
  const [currentBalance, setCurrentBalance] = useState(0);
  const [apr, setApr] = useState("0");
  const [minimumPayment, setMinimumPayment] = useState(0);
  const [type, setType] = useState("credit-card");
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [originalBalance, setOriginalBalance] = useState(0);

  const reset = () => {
    setCreditor("");
    setNickname("");
    setCurrentBalance(0);
    setApr("0");
    setMinimumPayment(0);
    setType("credit-card");
    setDueDate(new Date().toISOString().slice(0, 10));
    setOriginalBalance(0);
  };
  const submit = () => {
    if (!creditor && !nickname) {
      toast.error("Enter a creditor or nickname");
      return;
    }
    if (currentBalance <= 0) {
      toast.error("Enter a current balance");
      return;
    }
    addDebt({
      creditor: creditor || nickname,
      nickname: nickname || creditor,
      type: type as never,
      originalBalance: originalBalance || currentBalance,
      currentBalance,
      apr: parseFloat(apr) || 0,
      minimumPayment,
      dueDate,
      termMonths: 0,
      frequency: "monthly",
      notes: "",
    });
    toast.success("Debt added");
    reset();
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Debt</DialogTitle>
          <DialogDescription>Track a liability and plan its payoff.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Creditor">
              <Input value={creditor} onChange={(e) => setCreditor(e.target.value)} />
            </Field>
            <Field label="Nickname">
              <Input value={nickname} onChange={(e) => setNickname(e.target.value)} />
            </Field>
          </div>
          <Field label="Debt Type">
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  "credit-card",
                  "personal-loan",
                  "auto-loan",
                  "student-loan",
                  "medical",
                  "tax-debt",
                  "other",
                ].map((t) => (
                  <SelectItem key={t} value={t} className="capitalize">
                    {t.replace("-", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Original Balance">
              <MoneyInput value={originalBalance} onChange={setOriginalBalance} />
            </Field>
            <Field label="Current Balance" required>
              <MoneyInput value={currentBalance} onChange={setCurrentBalance} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="APR %">
              <Input
                type="number"
                step="0.01"
                value={apr}
                onChange={(e) => setApr(e.target.value)}
              />
            </Field>
            <Field label="Min Payment">
              <MoneyInput value={minimumPayment} onChange={setMinimumPayment} />
            </Field>
          </div>
          <Field label="Due Date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Add Debt</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function QuickAddTransfer({ open, onOpenChange }: QuickAddConfig) {
  const { addTransfer, state } = useFinance();
  const [fromAccountId, setFromAccountId] = useState<string | null>(null);
  const [toAccountId, setToAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  const reset = () => {
    setFromAccountId(null);
    setToAccountId(null);
    setAmount(0);
    setDate(new Date().toISOString().slice(0, 10));
    setNotes("");
  };
  const submit = () => {
    if (!fromAccountId || !toAccountId) {
      toast.error("Select both accounts");
      return;
    }
    if (fromAccountId === toAccountId) {
      toast.error("Accounts must differ");
      return;
    }
    if (amount <= 0) {
      toast.error("Enter an amount");
      return;
    }
    addTransfer({ fromAccountId, toAccountId, amount, date, notes });
    toast.success("Transfer recorded");
    reset();
    onOpenChange(false);
  };
  const accounts = state.accounts.filter((a) => a.active);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transfer Money</DialogTitle>
          <DialogDescription>
            Move funds between accounts. Transfers don't change net worth.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="From Account" required>
            <Select
              value={fromAccountId || "none"}
              onValueChange={(v) => setFromAccountId(v === "none" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="To Account" required>
            <Select
              value={toAccountId || "none"}
              onValueChange={(v) => setToAccountId(v === "none" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount" required>
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
            <Field label="Date">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Notes">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Transfer</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function QuickAddGoal({ open, onOpenChange }: QuickAddConfig) {
  const { addGoal } = useFinance();
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState(0);
  const [currentAmount, setCurrentAmount] = useState(0);
  const [targetDate, setTargetDate] = useState(new Date().toISOString().slice(0, 10));
  const [monthlyContribution, setMonthlyContribution] = useState(0);
  const [priority, setPriority] = useState(1);

  const reset = () => {
    setName("");
    setTargetAmount(0);
    setCurrentAmount(0);
    setTargetDate(new Date().toISOString().slice(0, 10));
    setMonthlyContribution(0);
    setPriority(1);
  };
  const submit = () => {
    if (!name) {
      toast.error("Enter a goal name");
      return;
    }
    if (targetAmount <= 0) {
      toast.error("Enter a target amount");
      return;
    }
    addGoal({
      name,
      targetAmount,
      currentAmount,
      heldAmount: currentAmount,
      targetDate,
      monthlyContribution,
      accountId: null,
      priority,
      notes: "",
    });
    toast.success("Goal created");
    reset();
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set Savings Goal</DialogTitle>
          <DialogDescription>Define a savings target and track progress.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Goal Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Emergency Fund"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target Amount" required>
              <MoneyInput value={targetAmount} onChange={setTargetAmount} />
            </Field>
            <Field label="Current Amount">
              <MoneyInput value={currentAmount} onChange={setCurrentAmount} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target Date">
              <Input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </Field>
            <Field label="Monthly Contribution">
              <MoneyInput value={monthlyContribution} onChange={setMonthlyContribution} />
            </Field>
          </div>
          <Field label="Priority (1 = highest)">
            <Input
              type="number"
              min="1"
              value={priority}
              onChange={(e) => setPriority(parseInt(e.target.value) || 1)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit}>Create Goal</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
