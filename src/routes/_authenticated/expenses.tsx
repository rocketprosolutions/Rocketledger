import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Plus,
  TrendingDown,
  Pencil,
  Trash2,
  Search,
  Download,
  AlertTriangle,
  RotateCw,
  Upload,
  CalendarClock,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO, isSameMonth, nowISO, uid } from "@/lib/finance/money";
import { monthExpenses, expensesByGroup, currentYearMonth } from "@/lib/finance/selectors";
import { SplitSquare } from "lucide-react";
import { SplitTransactionDialog } from "@/components/finance/SplitTransactionDialog";
import { isBillPaid } from "@/lib/finance/bill-status";
import { detectRecurring, detectDuplicates, detectLargeExpenses } from "@/lib/finance/detections";
import { generateRecurringExpenses } from "@/lib/finance/expense-recurring";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { CategoryDonut } from "@/components/finance/charts";
import { ImportCsvDialog } from "@/components/finance/ImportCsvDialog";
import { ExpenseDialog } from "@/components/finance/ExpenseDialog";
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
import type { Expense } from "@/lib/finance/types";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({
    meta: [
      { title: "Expense Tracker — RocketLedger" },
      {
        name: "description",
        content:
          "Track spending by category, find duplicates, and export your expense history to CSV.",
      },
      { property: "og:title", content: "Expense Tracker — RocketLedger" },
      { property: "og:description", content: "Track and categorize your spending." },
    ],
  }),
  component: ExpensePage,
});

function ExpensePage() {
  const { state, addExpense, updateExpense, deleteExpense, setState } = useFinance();
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [splitExp, setSplitExp] = useState<Expense | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [essentialFilter, setEssentialFilter] = useState("all");
  const [genOpen, setGenOpen] = useState(false);
  const [genMonths, setGenMonths] = useState(3);
  const [genBusy, setGenBusy] = useState(false);

  const { year, month } = currentYearMonth();
  const total = monthExpenses(state, year, month);
  const essential = state.expenses
    .filter((e) => isSameMonth(e.date, year, month) && e.essential)
    .reduce((s, e) => s + e.amount, 0);
  const discretionary = total - essential;

  const palette: string[] = [
    "var(--color-chart-1)",
    "var(--color-chart-2)",
    "var(--color-chart-3)",
    "var(--color-chart-4)",
    "var(--color-chart-5)",
  ];
  const groupData = expensesByGroup(state, year, month).map((g, i) => ({
    name: g.group,
    value: g.amount,
    color: palette[i % palette.length] ?? "var(--color-chart-1)",
  }));

  // Likely duplicates + recurring patterns + anomalies from real data.
  const dupGroups = useMemo(() => detectDuplicates(state), [state]);
  const possibleDups = useMemo(
    () => new Set(dupGroups.flatMap((g) => g.expenses.map((e) => e.id))),
    [dupGroups],
  );
  const recurringPatterns = useMemo(() => detectRecurring(state), [state]);
  const largeExpenses = useMemo(() => detectLargeExpenses(state), [state]);

  const filtered = useMemo(() => {
    let list = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date));
    if (search)
      list = list.filter(
        (e) =>
          e.name.toLowerCase().includes(search.toLowerCase()) ||
          e.merchant.toLowerCase().includes(search.toLowerCase()),
      );
    if (catFilter !== "all") list = list.filter((e) => e.categoryId === catFilter);
    if (essentialFilter === "essential") list = list.filter((e) => e.essential);
    if (essentialFilter === "discretionary") list = list.filter((e) => !e.essential);
    return list;
  }, [state.expenses, search, catFilter, essentialFilter]);

  const exportCSV = () => {
    const rows = [
      ["Name", "Amount", "Date", "Merchant", "Category", "Essential", "Recurring", "Notes"],
    ];
    for (const e of state.expenses) {
      const cat = state.categories.find((c) => c.id === e.categoryId)?.name || "";
      rows.push([
        (e.amount / 100).toFixed(2),
        e.date,
        e.merchant,
        cat,
        e.essential ? "Yes" : "No",
        e.recurring ? "Yes" : "No",
        e.notes,
      ]);
    }
    const csv = rows
      .map((r) => r.map((c) => `"${(c || "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "expenses.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported expenses.csv");
  };

  const clearAllExpenses = () => {
    setState((s) => {
      // Refund each expense to its linked account. Bill-linked expenses are
      // only debited when the bill is paid, so only refund those that were paid
      // (avoids inflating the account for unpaid scheduled bills).
      const credits = new Map<string, number>();
      for (const e of s.expenses) {
        if (!e.accountId) continue;
        const isBill = !!e.billId;
        const linked = isBill ? s.bills.find((b) => b.id === e.billId) : undefined;
        const billPaid = linked ? isBillPaid(linked) : false;
        if (!isBill || billPaid) {
          credits.set(e.accountId, (credits.get(e.accountId) ?? 0) + e.amount);
        }
      }
      const accounts = s.accounts.map((a) => {
        const c = credits.get(a.id);
        return c ? { ...a, currentBalance: a.currentBalance + c } : a;
      });
      return { ...s, expenses: [], accounts };
    });
    toast.success("All expenses deleted");
    setConfirmClear(false);
  };

  const runGenerateRecurring = () => {
    setGenBusy(true);
    let added = 0;
    setState((s) => {
      const created = generateRecurringExpenses(s.expenses, genMonths);
      if (created.length === 0) return s;
      // Only debit the account for occurrences that have already occurred
      // (date <= today). Future occurrences are scheduled outflows — they are
      // counted in the cash-flow forecast, not in Available Cash, so the
      // current balance is not distorted by money not yet spent.
      const today = todayISO();
      const debits = new Map<string, number>();
      for (const e of created) {
        if (!e.accountId) continue;
        if (e.date > today) continue;
        debits.set(e.accountId, (debits.get(e.accountId) ?? 0) + e.amount);
      }
      const accounts = s.accounts.map((a) => {
        const d = debits.get(a.id);
        return d ? { ...a, currentBalance: a.currentBalance - d, updatedAt: nowISO() } : a;
      });
      const stamp = nowISO();
      const newExpenses: Expense[] = created.map((e) => ({
        ...e,
        id: uid(),
        createdAt: stamp,
        updatedAt: stamp,
      }));
      added = newExpenses.length;
      return { ...s, expenses: [...s.expenses, ...newExpenses], accounts };
    });
    setGenBusy(false);
    setGenOpen(false);
    toast.success(
      added
        ? `Generated ${added} recurring expense${added === 1 ? "" : "s"} for the next ${genMonths} month${genMonths > 1 ? "s" : ""}`
        : "No new recurring expenses to generate",
      {
        description: added
          ? "Future occurrences are scheduled — they appear in your forecast but don't reduce Available Cash until their date."
          : "Mark an expense as Recurring first, then generate.",
      },
    );
  };

  return (
    <AppLayout
      title="Expense Tracker"
      description="Categorize & analyze spending"
      actions={
        <Button size="sm" onClick={() => setQuick(true)}>
          <Plus className="h-4 w-4" /> Add Expense
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Spent This Month"
          value={money(total)}
          tone="negative"
          icon={<TrendingDown className="h-5 w-5" />}
        />
        <StatCard
          label="Essential"
          value={money(essential)}
          tone="default"
          sub={`${total ? ((essential / total) * 100).toFixed(0) : 0}% of total`}
        />
        <StatCard
          label="Discretionary"
          value={money(discretionary)}
          tone="warning"
          sub={`${total ? ((discretionary / total) * 100).toFixed(0) : 0}% of total`}
        />
        <StatCard
          label="Transactions"
          value={String(state.expenses.length)}
          tone="default"
          sub={`${recurringPatterns.length} recurring`}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <SectionCard title="Spending by Group" className="lg:col-span-1">
          {groupData.length ? (
            <CategoryDonut data={groupData} />
          ) : (
            <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">
              No spending this month
            </div>
          )}
        </SectionCard>
        <SectionCard
          title="All Transactions"
          className="lg:col-span-2"
          action={
            <div className="flex flex-wrap gap-2 justify-end">
              <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="h-4 w-4" /> <span className="hidden sm:inline">Import CSV</span>
              </Button>
              <Button size="sm" variant="outline" onClick={exportCSV}>
                <Download className="h-4 w-4" />{" "}
                <span className="hidden sm:inline">Export CSV</span>
              </Button>
              {state.expenses.some((e) => e.recurring) && (
                <Button size="sm" variant="outline" onClick={() => setGenOpen(true)}>
                  <CalendarClock className="h-4 w-4" />{" "}
                  <span className="hidden sm:inline">Generate Recurring</span>
                </Button>
              )}
              {state.expenses.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmClear(true)}
                  className="text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />{" "}
                  <span className="hidden sm:inline">Delete All</span>
                </Button>
              )}
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search transactions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Select value={catFilter} onValueChange={setCatFilter}>
              <SelectTrigger className="w-full sm:w-[140px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {state.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={essentialFilter} onValueChange={setEssentialFilter}>
              <SelectTrigger className="w-full sm:w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="essential">Essential</SelectItem>
                <SelectItem value="discretionary">Discretionary</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="max-h-[420px] space-y-1.5 overflow-y-auto scrollbar-thin">
            {filtered.length ? (
              filtered.map((e) => {
                const cat = state.categories.find((c) => c.id === e.categoryId);
                const isDup = possibleDups.has(e.id);
                return (
                  <div
                    key={e.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${isDup ? "border-warning/40 bg-warning/5" : "border-border"}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{e.name}</span>
                        {e.recurring && <RotateCw className="h-3 w-3 text-muted-foreground" />}
                        {isDup && <AlertTriangle className="h-3 w-3 text-warning" />}
                        {e.billId && (
                          <Badge
                            variant="secondary"
                            className="text-[10px] bg-primary/15 text-primary"
                          >
                            bill
                          </Badge>
                        )}
                        {e.essential ? (
                          <Badge variant="secondary" className="text-[10px]">
                            essential
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            discretionary
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {e.merchant} · {cat?.name} · {shortDate(e.date)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {money(e.amount)}
                      </span>
                      {!e.billId && (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setSplitExp(e)}
                            title="Split & categorize"
                          >
                            <SplitSquare className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => setEditing(e)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      <Button size="icon" variant="ghost" onClick={() => setConfirmDel(e.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })
            ) : (
              <EmptyMini text="No transactions match" />
            )}
          </div>
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {dupGroups.length > 0 && (
          <SectionCard
            title="Possible Duplicates"
            className="lg:col-span-1"
            action={
              <Badge
                variant="secondary"
                className="bg-warning/20 text-warning-foreground text-[10px]"
              >
                {dupGroups.length}
              </Badge>
            }
          >
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Same amount & merchant within 3 days — review to avoid double-counting.
              </p>
              {dupGroups.map((g) => (
                <div
                  key={g.key}
                  className="rounded-lg border border-warning/40 bg-warning/5 px-3 py-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">{g.name}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {g.expenses.length}×
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {g.merchant} · {money(g.amount)} ·{" "}
                    {g.expenses.map((e) => shortDate(e.date)).join(", ")}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {recurringPatterns.length > 0 && (
          <SectionCard
            title="Recurring Spending"
            className={dupGroups.length > 0 ? "lg:col-span-1" : "lg:col-span-2"}
          >
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Spending that repeats across months or is marked recurring — review what to keep.
              </p>
              {recurringPatterns.slice(0, 8).map((p) => (
                <div
                  key={p.key}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <RotateCw className="h-3 w-3 text-muted-foreground" />
                      <span className="truncate text-sm font-medium text-foreground">{p.name}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.merchant || "—"} · {p.monthsActive} mo · last {shortDate(p.lastDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {money(p.amount)}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      ~{money(p.annualEstimate)}/yr
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        {largeExpenses.length > 0 && (
          <SectionCard title="Unusually Large Expenses" className="lg:col-span-2">
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Outliers at least 3× your median transaction — flagged for review.
              </p>
              {largeExpenses.map((e) => {
                const cat = state.categories.find((c) => c.id === e.categoryId);
                return (
                  <div
                    key={e.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-3 w-3 text-warning" />
                        <span className="truncate text-sm font-medium text-foreground">
                          {e.name}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {e.merchant} · {cat?.name} · {shortDate(e.date)}
                      </div>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      {money(e.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        )}
      </div>

      <ExpenseDialog open={quick} editing={null} onOpenChange={(v) => setQuick(v)} />
      <ExpenseDialog
        open={!!editing}
        editing={editing}
        onOpenChange={(v) => !v && setEditing(null)}
      />
      <SplitTransactionDialog
        open={!!splitExp}
        expense={splitExp}
        onOpenChange={(v) => !v && setSplitExp(null)}
      />
      <ImportCsvDialog open={importOpen} onOpenChange={setImportOpen} />

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete expense?</DialogTitle>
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
                  deleteExpense(confirmDel);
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

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete all expenses?</DialogTitle>
            <DialogDescription>
              This permanently removes all {state.expenses.length} expense transactions and refunds
              their amounts to the linked accounts. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={clearAllExpenses}>
              Delete All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={genOpen} onOpenChange={setGenOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate recurring expenses</DialogTitle>
            <DialogDescription>
              Creates future occurrences for every expense marked Recurring (weekly, biweekly,
              semi-monthly, monthly, quarterly, annual) without duplicating expenses that already
              exist for those dates. Occurrences dated today or earlier debit the linked account;
              future occurrences are scheduled outflows that appear in your cash-flow forecast but
              don't reduce Available Cash until their date arrives.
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
              {state.expenses.filter((e) => e.recurring).length} recurring expense
              {state.expenses.filter((e) => e.recurring).length !== 1 ? "s" : ""} will be used as
              templates.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenOpen(false)}>
              Cancel
            </Button>
            <Button onClick={runGenerateRecurring} disabled={genBusy}>
              <CalendarClock className="h-4 w-4" /> Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

function EmptyMini({ text }: { text: string }) {
  return (
    <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
