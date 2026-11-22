import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Plus,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Trash2,
  Zap,
  DollarSign,
  CalendarClock,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO, daysBetween, addDays } from "@/lib/finance/money";
import {
  availableCash,
  upcomingBills,
  overdueBills,
  currentYearMonth,
  billStatus,
} from "@/lib/finance/selectors";
import { generateUpcomingBills } from "@/lib/finance/bill-recurring";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { QuickAddBill } from "@/components/finance/quick-add";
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import type { Bill, BillStatus } from "@/lib/finance/types";

export const Route = createFileRoute("/_authenticated/bills")({
  head: () => ({
    meta: [
      { title: "Bills & Subscriptions — MyFinance Pro" },
      {
        name: "description",
        content:
          "Track recurring bills, autopay, subscriptions, due dates, and projected cash remaining.",
      },
      { property: "og:title", content: "Bills & Subscriptions — MyFinance Pro" },
      { property: "og:description", content: "Manage bills and subscriptions." },
    ],
  }),
  component: BillsPage,
});

function BillsPage() {
  const { state, addBill, updateBill, deleteBill, payBill, setState } = useFinance();
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);
  const [paying, setPaying] = useState<Bill | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(todayISO());
  const [genMonths, setGenMonths] = useState(3);
  const [genOpen, setGenOpen] = useState(false);
  const [genBusy, setGenBusy] = useState(false);

  const runGenerate = () => {
    setGenBusy(true);
    let created = 0;
    let skipped = 0;
    setState((prev) => {
      const { newBills, result } = generateUpcomingBills(prev.bills, genMonths);
      created = result.created;
      skipped = result.skipped;
      return newBills.length ? { ...prev, bills: [...prev.bills, ...newBills] } : prev;
    });
    setGenBusy(false);
    setGenOpen(false);
    if (created > 0) {
      toast.success(`Generated ${created} upcoming bill${created > 1 ? "s" : ""}`, {
        description: skipped ? `${skipped} already existed and were skipped.` : undefined,
      });
    } else {
      toast.info("No new bills to generate", {
        description: skipped
          ? `${skipped} occurrence${skipped > 1 ? "s" : ""} already exist.`
          : "Add a recurring bill first.",
      });
    }
  };

  const cash = availableCash(state);
  const upcoming = upcomingBills(state, 30);
  const overdue = overdueBills(state);
  const upcomingTotal = upcoming.reduce((s, b) => s + b.amountDue, 0);
  const overdueTotal = overdue.reduce((s, b) => s + b.amountDue, 0);
  const projectedRemaining = cash - upcomingTotal - overdueTotal;
  const annualSubs = state.bills
    .filter((b) => b.frequency === "monthly" && b.categoryId === "cat-subscriptions")
    .reduce((s, b) => s + b.amountDue * 12, 0);

  const { year, month } = currentYearMonth();
  const monthBills = state.bills
    .filter((b) => {
      const d = new Date(b.dueDate + "T00:00:00");
      return d.getFullYear() === year && d.getMonth() === month;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <AppLayout
      title="Bills & Subscriptions"
      description="Recurring bills & due dates"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setGenOpen(true)}>
            <CalendarClock className="h-4 w-4" /> Generate Upcoming
          </Button>
          <Button size="sm" onClick={() => setQuick(true)}>
            <Plus className="h-4 w-4" /> Add Bill
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Available Cash"
          value={money(cash)}
          tone="info"
          icon={<DollarSign className="h-5 w-5" />}
        />
        <StatCard
          label="Bills Due (30d)"
          value={money(upcomingTotal)}
          tone="warning"
          sub={`${upcoming.length} bills`}
          icon={<Receipt className="h-5 w-5" />}
        />
        <StatCard
          label="Overdue"
          value={money(overdueTotal)}
          tone={overdue.length ? "negative" : "positive"}
          sub={overdue.length ? `${overdue.length} overdue` : "None"}
        />
        <StatCard
          label="Projected Remaining"
          value={money(projectedRemaining)}
          tone={projectedRemaining >= 0 ? "positive" : "negative"}
          sub="After upcoming bills"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Tabs defaultValue="upcoming">
            <TabsList>
              <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
              <TabsTrigger value="overdue">Overdue ({overdue.length})</TabsTrigger>
              <TabsTrigger value="all">All ({state.bills.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="upcoming">
              <BillList
                bills={upcoming}
                onPay={openPay}
                onEdit={setEditing}
                onDel={setConfirmDel}
              />
              {!upcoming.length && <EmptyMini text="No bills due in the next 30 days" />}
            </TabsContent>
            <TabsContent value="overdue">
              <BillList
                bills={overdue}
                onPay={openPay}
                onEdit={setEditing}
                onDel={setConfirmDel}
                overdue
              />
              {!overdue.length && (
                <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success" /> No overdue bills.
                </div>
              )}
            </TabsContent>
            <TabsContent value="all">
              <BillList
                bills={state.bills.sort((a, b) => a.dueDate.localeCompare(b.dueDate))}
                onPay={openPay}
                onEdit={setEditing}
                onDel={setConfirmDel}
              />
              {!state.bills.length && (
                <EmptyState
                  title="No bills"
                  description="Add your first recurring bill."
                  action={
                    <Button onClick={() => setQuick(true)}>
                      <Plus className="h-4 w-4" /> Add Bill
                    </Button>
                  }
                />
              )}
            </TabsContent>
          </Tabs>
        </div>
        <div className="space-y-4">
          <SectionCard title="This Month">
            {monthBills.length ? (
              <div className="space-y-2">
                {monthBills.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                  >
                    <div>
                      <div className="text-sm font-medium text-foreground">{b.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {shortDate(b.dueDate)} · {b.frequency}
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{money(b.amountDue)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-border pt-2 text-sm">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-semibold tabular-nums">
                    {money(monthBills.reduce((s, b) => s + b.amountDue, 0))}
                  </span>
                </div>
              </div>
            ) : (
              <EmptyMini text="No bills due this month" />
            )}
          </SectionCard>
          <SectionCard title="Subscriptions">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Annual cost</span>
              <span className="font-semibold text-foreground">{money(annualSubs)}</span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Zap className="h-3.5 w-3.5" /> Review recurring subscriptions regularly.
            </div>
          </SectionCard>
        </div>
      </div>

      <QuickAddBill open={quick} onOpenChange={setQuick} />

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate upcoming bills</DialogTitle>
            <DialogDescription>
              Creates future occurrences for every recurring bill (weekly, biweekly, semi-monthly,
              monthly, quarterly, annual) without duplicating bills that already exist for those
              dates.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Months ahead</Label>
              <Select value={String(genMonths)} onValueChange={(v) => setGenMonths(Number(v))}>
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
              {state.bills.filter((b) => b.status !== "paid" && b.status !== "skipped").length} live
              recurring bill
              {state.bills.filter((b) => b.status !== "paid" && b.status !== "skipped").length !== 1
                ? "s"
                : ""}{" "}
              will be used as templates. Paid and skipped bills are ignored.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenOpen(false)}>
              Cancel
            </Button>
            <Button onClick={runGenerate} disabled={genBusy}>
              <CalendarClock className="h-4 w-4" /> Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BillDialog
        key={editing?.id ?? "new"}
        open={!!editing}
        editing={editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onAdd={addBill}
        onUpdate={updateBill}
      />

      <Dialog open={!!paying} onOpenChange={(v) => !v && setPaying(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment — {paying?.name}</DialogTitle>
            <DialogDescription>
              Mark this bill as paid. A linked expense is created to prevent double counting.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Amount Due</Label>
              <div className="text-lg font-semibold">{money(paying?.amountDue || 0)}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Payment Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={payAmount ? payAmount / 100 : ""}
                  onChange={(e) =>
                    setPayAmount(Math.round((parseFloat(e.target.value) || 0) * 100))
                  }
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Date</Label>
                <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!paying) return;
                if (payAmount <= 0) {
                  toast.error("Enter a payment amount");
                  return;
                }
                payBill(paying.id, payAmount, payDate);
                toast.success("Bill marked paid");
                setPaying(null);
                setPayAmount(0);
                setPayDate(todayISO());
              }}
            >
              Record Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete bill?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmDel) {
                  deleteBill(confirmDel);
                  toast.success("Deleted");
                  setConfirmDel(null);
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );

  function openPay(b: Bill) {
    setPaying(b);
    setPayAmount(b.amountDue);
    setPayDate(todayISO());
  }
}

function BillList({
  bills,
  onPay,
  onEdit,
  onDel,
  overdue,
}: {
  bills: Bill[];
  onPay: (b: Bill) => void;
  onEdit: (b: Bill) => void;
  onDel: (id: string) => void;
  overdue?: boolean;
}) {
  return (
    <div className="space-y-2">
      {bills.map((b) => {
        const days = daysBetween(todayISO(), b.dueDate);
        const st = billStatus(b);
        return (
          <div
            key={b.id}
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
                {st === "paid" && (
                  <Badge variant="secondary" className="text-[10px] bg-success/20 text-success">
                    paid
                  </Badge>
                )}
                {st === "overdue" && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] bg-destructive/15 text-destructive"
                  >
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
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {money(b.amountDue)}
              </span>
              {st !== "paid" && (
                <Button size="sm" variant="default" onClick={() => onPay(b)}>
                  <CheckCircle2 className="h-4 w-4" />
                </Button>
              )}
              <Button size="icon" variant="ghost" onClick={() => onEdit(b)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => onDel(b.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BillDialog({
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
            <Select value={frequency} onValueChange={(v) => setFrequency(v as never)}>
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
                status: (editing?.status === "paid" || editing?.status === "skipped"
                  ? editing.status
                  : "upcoming") as BillStatus,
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

function EmptyMini({ text }: { text: string }) {
  return (
    <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
