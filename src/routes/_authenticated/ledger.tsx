import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  Download,
  ArrowDownToLine,
  ArrowUpFromLine,
  TrendingUp,
  TrendingDown,
  Receipt,
  ArrowLeftRight,
  CreditCard,
  PiggyBank,
  RotateCcw,
  Scale,
  Check,
  CheckCheck,
  Undo2,
  Columns3,
  SlidersHorizontal,
  CalendarDays,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, todayISO } from "@/lib/finance/money";
import {
  buildLedger,
  withRunningBalances,
  filterLedger,
  ledgerSummary,
  ledgerTypeLabel,
  type LedgerType,
  type LedgerEntry,
} from "@/lib/finance/ledger";
import {
  confirmEntry,
  unconfirmEntry,
  confirmAll,
  clearConfirmed,
} from "@/lib/finance/ledger-confirm";
import { AppLayout } from "@/components/finance/AppLayout";
import { LedgerEditDialog } from "@/components/finance/LedgerEditDialog";
import { LedgerNoteTagDialog } from "@/components/finance/LedgerNoteTagDialog";
import { RefundDialog } from "@/components/finance/RefundDialog";
import { ReconcileLedgerDialog } from "@/components/finance/ReconcileLedgerDialog";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { getLedgerNote, getLedgerTags } from "@/lib/finance/ledger-notes";
import {
  QuickAddIncome,
  QuickAddExpense,
  QuickAddBill,
  QuickAddTransfer,
  QuickAddDebt,
  QuickAddGoal,
} from "@/components/finance/quick-add";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  DetailView,
  CompactView,
  GroupedView,
  ConfirmButton,
  DEFAULT_COLUMNS,
  VIEW_MODES,
  TYPE_BADGE,
  type ViewMode,
  type ColumnToggles,
} from "@/components/finance/LedgerViews";

export const Route = createFileRoute("/_authenticated/ledger")({
  head: () => ({
    meta: [
      { title: "Transaction Ledger — MyFinance Pro" },
      {
        name: "description",
        content:
          "A unified chronological ledger of every income, expense, bill, transfer, debt and savings movement across your accounts.",
      },
      { property: "og:title", content: "Transaction Ledger — MyFinance Pro" },
      {
        property: "og:description",
        content: "Unified transaction log with a confirm-to-balance running balance.",
      },
    ],
  }),
  component: LedgerPage,
});

type ConfirmFilter = "all" | "confirmed" | "unconfirmed";

const TYPE_OPTIONS: LedgerType[] = [
  "income",
  "expense",
  "bill",
  "transfer-in",
  "transfer-out",
  "debt-payment",
  "savings",
  "tax",
  "refund",
  "adjustment",
  "opening",
];

function LedgerPage() {
  const { state, setState } = useFinance();
  const today = todayISO();
  const [account, setAccount] = useState<string>("all");
  const [types, setTypes] = useState<LedgerType[]>([]);
  const [confirmFilter, setConfirmFilter] = useState<ConfirmFilter>("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [view, setView] = useState<ViewMode>("detail");
  const [columns, setColumns] = useState<ColumnToggles>(DEFAULT_COLUMNS);

  const [addIncome, setAddIncome] = useState(false);
  const [addExpense, setAddExpense] = useState(false);
  const [addBill, setAddBill] = useState(false);
  const [addTransfer, setAddTransfer] = useState(false);
  const [addDebt, setAddDebt] = useState(false);
  const [addGoal, setAddGoal] = useState(false);
  const [addRefund, setAddRefund] = useState(false);
  const [reconcileOpen, setReconcileOpen] = useState(false);

  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [noteEntry, setNoteEntry] = useState<LedgerEntry | null>(null);

  const allEntries = useMemo(() => withRunningBalances(state, buildLedger(state)), [state]);
  const filtered = useMemo(() => {
    const filters: Parameters<typeof filterLedger>[1] = {
      account,
      types,
      confirmed: confirmFilter === "all" ? "all" : confirmFilter === "confirmed",
      search: search.trim(),
    };
    if (from) filters.from = from;
    if (to) filters.to = to;
    return filterLedger(allEntries, filters);
  }, [allEntries, account, types, confirmFilter, search, from, to]);
  const summary = useMemo(() => ledgerSummary(filtered), [filtered]);

  const confirmedCount = useMemo(() => filtered.filter((e) => e.confirmed).length, [filtered]);
  const runningBalance = useMemo(() => {
    for (let i = filtered.length - 1; i >= 0; i--) {
      const e = filtered[i];
      const nb = e?.netRunningBalance;
      if (nb !== null && nb !== undefined) return nb;
    }
    return 0;
  }, [filtered]);

  const toggleType = (t: LedgerType) =>
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const onConfirm = (id: string) => {
    setState((s) => confirmEntry(s, id));
    toast.success("Transaction confirmed — running balance updated.");
  };
  const onUnconfirm = (id: string) => {
    setState((s) => unconfirmEntry(s, id));
    toast("Transaction unconfirmed — running balance reverted.");
  };
  const onConfirmAllVisible = () => {
    setState((s) =>
      confirmAll(
        s,
        filtered.map((e) => e.id),
      ),
    );
    toast.success(`Confirmed ${filtered.length} transactions.`);
  };
  const onClearConfirmed = () => {
    setState((s) => clearConfirmed(s));
    toast("Reset all confirmations.");
  };

  const exportCsv = () => {
    const rows = [
      [
        "Date",
        "Type",
        "Description",
        "Category",
        "Account",
        "In",
        "Out",
        "Confirmed",
        "Running Balance",
      ],
      ...filtered.map((e) => [
        e.date,
        ledgerTypeLabel(e.type),
        e.description,
        e.category,
        e.accountName ?? "",
        e.delta > 0 ? (e.delta / 100).toFixed(2) : "",
        e.delta < 0 ? (-e.delta / 100).toFixed(2) : "",
        e.confirmed ? "Yes" : "No",
        e.netRunningBalance !== null && e.netRunningBalance !== undefined
          ? (e.netRunningBalance / 100).toFixed(2)
          : "",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ledger-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setAccount("all");
    setTypes([]);
    setConfirmFilter("all");
    setSearch("");
    setFrom("");
    setTo("");
  };

  const rowHandlers = {
    onConfirm,
    onUnconfirm,
    onEdit: setEditingEntry,
    onNote: setNoteEntry,
    noteFor: (id: string) => getLedgerNote(state, id),
    tagsFor: (id: string) => getLedgerTags(state, id),
  };

  return (
    <AppLayout title="Transaction Ledger" description="Unified log of every financial movement">
      <div className="mb-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setAddIncome(true)}>
          <TrendingUp className="h-4 w-4" /> Add Income
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setAddExpense(true)}>
          <TrendingDown className="h-4 w-4" /> Add Expense
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setAddBill(true)}>
          <Receipt className="h-4 w-4" /> Add Bill
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setAddTransfer(true)}>
          <ArrowLeftRight className="h-4 w-4" /> Transfer
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setAddDebt(true)}>
          <CreditCard className="h-4 w-4" /> Add Debt
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setAddGoal(true)}>
          <PiggyBank className="h-4 w-4" /> Set Goal
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setAddRefund(true)}>
          <RotateCcw className="h-4 w-4" /> Add Refund
        </Button>
      </div>
      <QuickAddIncome open={addIncome} onOpenChange={setAddIncome} />
      <QuickAddExpense open={addExpense} onOpenChange={setAddExpense} />
      <QuickAddBill open={addBill} onOpenChange={setAddBill} />
      <QuickAddTransfer open={addTransfer} onOpenChange={setAddTransfer} />
      <QuickAddDebt open={addDebt} onOpenChange={setAddDebt} />
      <QuickAddGoal open={addGoal} onOpenChange={setAddGoal} />
      <RefundDialog open={addRefund} onOpenChange={setAddRefund} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Confirmed Balance"
          value={money(runningBalance)}
          tone={runningBalance >= 0 ? "positive" : "negative"}
          icon={<BookOpen className="h-5 w-5" />}
          sub={`${confirmedCount} of ${filtered.length} confirmed`}
        />
        <StatCard
          label="Total Inflow"
          value={money(summary.totalIn)}
          tone="positive"
          icon={<ArrowDownToLine className="h-5 w-5" />}
        />
        <StatCard
          label="Total Outflow"
          value={money(summary.totalOut)}
          tone="negative"
          icon={<ArrowUpFromLine className="h-5 w-5" />}
        />
        <StatCard
          label="Net Movement"
          value={money(summary.net)}
          tone={summary.net >= 0 ? "positive" : "negative"}
          icon={<BookOpen className="h-5 w-5" />}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-border p-1">
          {VIEW_MODES.map((m) => (
            <Button
              key={m.value}
              size="sm"
              variant={view === m.value ? "secondary" : "ghost"}
              className="h-8"
              onClick={() => setView(m.value)}
              title={m.label}
            >
              <m.icon className="h-4 w-4" />
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onConfirmAllVisible}
            disabled={!filtered.length}
          >
            <CheckCheck className="h-4 w-4" /> Confirm all visible
          </Button>
          <Button size="sm" variant="outline" onClick={() => setReconcileOpen(true)}>
            <Scale className="h-4 w-4" /> Reconcile
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onClearConfirmed}
            disabled={!state.confirmedLedgerIds?.length}
          >
            <Undo2 className="h-4 w-4" /> Reset confirmations
          </Button>
        </div>
      </div>

      <SectionCard
        title="Filters"
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={reset}>
              Reset
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!filtered.length}>
              <Download className="h-4 w-4" /> CSV
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Account</label>
            <Select value={account} onValueChange={setAccount}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All accounts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All accounts</SelectItem>
                {state.accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Confirmation</label>
            <Select
              value={confirmFilter}
              onValueChange={(v) => setConfirmFilter(v as ConfirmFilter)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All entries</SelectItem>
                <SelectItem value="confirmed">Confirmed only</SelectItem>
                <SelectItem value="unconfirmed">Unconfirmed only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Type</label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="w-full justify-start">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />
                  {types.length ? `${types.length} selected` : "All types"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                <DropdownMenuLabel>Transaction types</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {TYPE_OPTIONS.map((t) => (
                  <DropdownMenuItem
                    key={t}
                    className="cursor-pointer gap-2 capitalize"
                    onClick={(e) => {
                      e.preventDefault();
                      toggleType(t);
                    }}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        types.includes(t)
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border"
                      }`}
                    >
                      {types.includes(t) && <Check className="h-3 w-3" />}
                    </span>
                    {ledgerTypeLabel(t)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Search</label>
            <Input
              placeholder="Description, category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">From</label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">To</label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        </div>

        {view === "detail" && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <span className="text-xs font-medium text-muted-foreground">Columns:</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 gap-1">
                  <Columns3 className="h-3.5 w-3.5" /> Show / hide
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-48" align="start">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(Object.keys(DEFAULT_COLUMNS) as (keyof ColumnToggles)[]).map((k) => (
                  <DropdownMenuItem
                    key={k}
                    className="cursor-pointer gap-2 capitalize"
                    onClick={(e) => {
                      e.preventDefault();
                      setColumns((c) => ({ ...c, [k]: !c[k] }));
                    }}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        columns[k]
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border"
                      }`}
                    >
                      {columns[k] && <Check className="h-3 w-3" />}
                    </span>
                    {k === "in"
                      ? "In"
                      : k === "out"
                        ? "Out"
                        : k === "balance"
                          ? "Running balance"
                          : k === "actual"
                            ? "Actual balance + diff"
                            : k}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </SectionCard>

      <div className="mt-4">
        <SectionCard
          title={`Ledger (${filtered.length})`}
          action={
            <Button size="sm" variant="ghost" onClick={() => setFrom(today)} title="Jump to today">
              <CalendarDays className="h-4 w-4" /> Today
            </Button>
          }
        >
          {filtered.length ? (
            view === "grouped" ? (
              <GroupedView entries={filtered} today={today} {...rowHandlers} />
            ) : view === "compact" ? (
              <CompactView entries={filtered} today={today} {...rowHandlers} />
            ) : (
              <DetailView entries={filtered} columns={columns} today={today} {...rowHandlers} />
            )
          ) : (
            <EmptyState
              title="No ledger entries"
              description="No transactions match your filters, or you haven't recorded any income, expenses, or transfers yet."
            />
          )}
        </SectionCard>
      </div>

      <LedgerEditDialog entry={editingEntry} onClose={() => setEditingEntry(null)} />
      <LedgerNoteTagDialog entry={noteEntry} onClose={() => setNoteEntry(null)} />
      <ReconcileLedgerDialog open={reconcileOpen} onOpenChange={setReconcileOpen} />
    </AppLayout>
  );
}
