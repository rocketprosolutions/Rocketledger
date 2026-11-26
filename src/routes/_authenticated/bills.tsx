import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Receipt, CheckCircle2, Zap, DollarSign, CalendarClock } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO, monthLabel, isSameMonth, nowISO } from "@/lib/finance/money";
import { billToExpense } from "@/lib/finance/bill-expense";
import {
  availableCash,
  upcomingBills,
  overdueBills,
  currentYearMonth,
  billStatus,
} from "@/lib/finance/selectors";
import { generateUpcomingBills } from "@/lib/finance/bill-recurring";
import { uniqueBillSeries, annualizedBill } from "@/lib/finance/report-bills";
import {
  BillDialog,
  MakeRecurringDialog,
  applyRecurringToBill,
  BillRowList,
  MonthlyBillsView,
} from "@/components/finance/bill-dialogs";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { QuickAddBill } from "@/components/finance/QuickAddBillDialog";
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
import type { Bill, Frequency } from "@/lib/finance/types";

export const Route = createFileRoute("/_authenticated/bills")({
  head: () => ({
    meta: [
      { title: "Bills — RocketLedger" },
      {
        name: "description",
        content: "Track recurring bills, autopay, due dates, and projected cash remaining.",
      },
      { property: "og:title", content: "Bills — RocketLedger" },
      { property: "og:description", content: "Manage bills and due dates." },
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
  const [makeRecurring, setMakeRecurring] = useState<Bill | null>(null);
  const { year: curYear, month: curMonth } = currentYearMonth();
  const [viewMonth, setViewMonth] = useState({ year: curYear, month: curMonth });

  const runGenerate = () => {
    setGenBusy(true);
    let created = 0;
    let skipped = 0;
    setState((prev) => {
      const { newBills, result } = generateUpcomingBills(prev.bills, genMonths);
      created = result.created;
      skipped = result.skipped;
      if (!newBills.length) return prev;
      const stamp = nowISO();
      const newExpenses = newBills.map((b) => billToExpense(b, stamp));
      return {
        ...prev,
        bills: [...prev.bills, ...newBills],
        expenses: [...prev.expenses, ...newExpenses],
      };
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
  const annualBills = uniqueBillSeries(state.bills.filter((b) => b.status !== "skipped")).reduce(
    (s, b) => s + annualizedBill(b),
    0,
  );

  const { year, month } = currentYearMonth();
  const monthBills = state.bills
    .filter((b) => isSameMonth(b.dueDate, year, month))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <AppLayout
      title="Bills"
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
            <TabsList className="flex flex-wrap">
              <TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger>
              <TabsTrigger value="overdue">Overdue ({overdue.length})</TabsTrigger>
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="all">All ({state.bills.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="upcoming">
              <BillRowList
                bills={upcoming}
                onPay={openPay}
                onEdit={setEditing}
                onDel={setConfirmDel}
                onRecurring={setMakeRecurring}
              />
              {!upcoming.length && (
                <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                  No bills due in the next 30 days
                </div>
              )}
            </TabsContent>
            <TabsContent value="overdue">
              <BillRowList
                bills={overdue}
                onPay={openPay}
                onEdit={setEditing}
                onDel={setConfirmDel}
                onRecurring={setMakeRecurring}
              />
              {!overdue.length && (
                <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success" /> No overdue bills.
                </div>
              )}
            </TabsContent>
            <TabsContent value="monthly">
              <MonthlyBillsView
                bills={state.bills}
                viewMonth={viewMonth}
                setViewMonth={setViewMonth}
                onPay={openPay}
                onEdit={setEditing}
                onDel={setConfirmDel}
                onRecurring={setMakeRecurring}
              />
            </TabsContent>
            <TabsContent value="all">
              <BillRowList
                bills={state.bills.sort((a, b) => a.dueDate.localeCompare(b.dueDate))}
                onPay={openPay}
                onEdit={setEditing}
                onDel={setConfirmDel}
                onRecurring={setMakeRecurring}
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
              <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                No bills due this month
              </div>
            )}
          </SectionCard>
          <SectionCard title="Annual Bill Load">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Annualized total</span>
              <span className="font-semibold text-foreground">{money(annualBills)}</span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Zap className="h-3.5 w-3.5" /> Review recurring bills regularly to catch creep.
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

      <MakeRecurringDialog
        bill={makeRecurring}
        onClose={() => setMakeRecurring(null)}
        onApply={(freq, monthsAhead) => {
          if (!makeRecurring) return;
          setState((prev) => {
            const { bills, newBills, created, skipped } = applyRecurringToBill(
              makeRecurring,
              freq as Frequency,
              monthsAhead,
              prev.bills,
            );
            const stamp = nowISO();
            const newExpenses = newBills.map((b) => billToExpense(b, stamp));
            toast.success(
              `Bill set to ${freq} · ${created} occurrence${created !== 1 ? "s" : ""} created`,
              { description: skipped ? `${skipped} already existed.` : undefined },
            );
            return { ...prev, bills, expenses: [...prev.expenses, ...newExpenses] };
          });
          setMakeRecurring(null);
        }}
      />

      <Dialog open={!!paying} onOpenChange={(v) => !v && setPaying(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment — {paying?.name}</DialogTitle>
            <DialogDescription>
              Mark this bill as paid. Its linked expense already records it in your spending — your
              account is debited now.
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
