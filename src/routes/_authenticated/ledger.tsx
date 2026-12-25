import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  Download,
  FileText,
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
  Coins,
  Check,
  CheckCheck,
  Undo2,
  Columns3,
  SlidersHorizontal,
  CalendarDays,
  Trash2,
  X,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, todayISO } from "@/lib/finance/money";
import {
  buildLedger,
  withRunningBalances,
  withDisplayBalance,
  filterLedger,
  ledgerSummary,
  ledgerTypeLabel,
  projectedDelta,
  type LedgerType,
  type LedgerEntry,
} from "@/lib/finance/ledger";
import { downloadLedgerCsv, downloadLedgerPdf } from "@/lib/finance/ledger-export";
import {
  confirmEntry,
  unconfirmEntry,
  confirmAll,
  clearConfirmed,
  applyConfirm,
  applyUnconfirm,
} from "@/lib/finance/ledger-confirm";
import { AppLayout } from "@/components/finance/AppLayout";
import { LedgerEditDialog } from "@/components/finance/LedgerEditDialog";
import { LedgerNoteTagDialog } from "@/components/finance/LedgerNoteTagDialog";
import { RefundDialog } from "@/components/finance/RefundDialog";
import { ReconcileLedgerDialog } from "@/components/finance/ReconcileLedgerDialog";
import { useLedgerInlineEdit } from "@/components/finance/useLedgerInlineEdit";
import { LedgerSparkline } from "@/components/finance/LedgerSparkline";
import { LedgerQuickFilters } from "@/components/finance/LedgerQuickFilters";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { LedgerSummarySection, useLedgerBalances } from "@/components/finance/LedgerSummaryCards";
import { getLedgerNote, getLedgerTags } from "@/lib/finance/ledger-notes";
import {
  QuickAddIncome,
  QuickAddExpense,
  QuickAddTransfer,
  QuickAddDebt,
  QuickAddGoal,
} from "@/components/finance/quick-add";
import { QuickAddBill } from "@/components/finance/QuickAddBillDialog";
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
  ConfirmButton,
  DEFAULT_COLUMNS,
  VIEW_MODES,
  TYPE_BADGE,
  sortEntries,
  type ViewMode,
  type SortField,
  type SortDir,
  type ColumnToggles,
} from "@/components/finance/LedgerViews";
import { DetailView } from "@/components/finance/LedgerDetailView";
import { CompactView } from "@/components/finance/LedgerCompactView";
import { GroupedView } from "@/components/finance/LedgerGroupedView";
import { LedgerSimulationView } from "@/components/finance/LedgerSimulationView";
import type { InlineField } from "@/components/finance/LedgerInlineTypes";

export const Route = createFileRoute("/_authenticated/ledger")({
  head: () => ({
    meta: [
      { title: "Transaction Ledger — RocketLedger" },
      {
        name: "description",
        content:
          "A unified chronological ledger of every income, expense, bill, transfer, debt and savings movement across your accounts.",
      },
      { property: "og:title", content: "Transaction Ledger — RocketLedger" },
      {
        property: "og:description",
        content:
          "Unified transaction log with sorting, bulk actions, and a confirm-to-balance running balance.",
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
  const {
    state,
    setState,
    deleteIncome,
    deleteExpense,
    deleteBill,
    deleteTransfer,
    deleteDebtPayment,
    deleteSavingsContribution,
    deleteTaxPayment,
    deleteRefund,
  } = useFinance();
  const today = todayISO();
  const [account, setAccount] = useState<string>("all");
  const [types, setTypes] = useState<LedgerType[]>([]);
  const [confirmFilter, setConfirmFilter] = useState<ConfirmFilter>("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [view, setView] = useState<ViewMode>("detail");
  const [columns, setColumns] = useState<ColumnToggles>(DEFAULT_COLUMNS);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [addIncome, setAddIncome] = useState(false);
  const [addExpense, setAddExpense] = useState(false);
  const [addBill, setAddBill] = useState(false);
  const [addTransfer, setAddTransfer] = useState(false);
  const [addDebt, setAddDebt] = useState(false);
  const [addGoal, setAddGoal] = useState(false);
  const [addRefund, setAddRefund] = useState(false);
  const [addCredit, setAddCredit] = useState(false);
  const [reconcileOpen, setReconcileOpen] = useState(false);

  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [noteEntry, setNoteEntry] = useState<LedgerEntry | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [quickFilter, setQuickFilter] = useState<string>("");

  const allEntries = useMemo(() => withRunningBalances(state, buildLedger(state)), [state]);
  const quickFiltered = useMemo(() => {
    let entries = allEntries;
    const now = todayISO();
    const monthStart = now.slice(0, 8) + "01";
    const last7 = new Date();
    last7.setDate(last7.getDate() - 7);
    const last7Str = last7.toISOString().slice(0, 10);
    if (quickFilter === "this-month") {
      entries = entries.filter((e) => e.date >= monthStart && e.date <= now);
    } else if (quickFilter === "last-7") {
      entries = entries.filter((e) => e.date >= last7Str && e.date <= now);
    } else if (quickFilter === "unconfirmed") {
      entries = entries.filter((e) => !e.confirmed);
    } else if (quickFilter === "overdue") {
      entries = entries.filter((e) => e.type === "bill" && e.settled === false && e.date < now);
    }
    return entries;
  }, [allEntries, quickFilter]);
  const filtered = useMemo(() => {
    const filters: Parameters<typeof filterLedger>[1] = {
      account,
      types,
      confirmed: confirmFilter === "all" ? "all" : confirmFilter === "confirmed",
      search: search.trim(),
    };
    if (from) filters.from = from;
    if (to) filters.to = to;
    return filterLedger(quickFiltered, filters);
  }, [quickFiltered, account, types, confirmFilter, search, from, to]);
  // Seed the display-order running balance with the totals of every row the
  // filters hide, so a filtered view still starts from the real balance instead
  // of restarting at $0 (which is what made the column look broken whenever a
  // date range, type, or account filter was applied).
  const sorted = useMemo(() => {
    const visible = sortEntries(filtered, sortField, sortDir);
    const visibleIds = new Set(visible.map((e) => e.id));
    let settled = 0;
    let projected = 0;
    for (const e of allEntries) {
      if (visibleIds.has(e.id)) continue;
      if (e.counts ?? e.settled !== false) settled += e.delta;
      projected += projectedDelta(e);
    }
    return withDisplayBalance(visible, { settled, projected });
  }, [filtered, allEntries, sortField, sortDir]);
  const summary = useMemo(() => ledgerSummary(filtered), [filtered]);
  const { runningBalance, projectedBalance } = useLedgerBalances(allEntries);

  const toggleType = (t: LedgerType) =>
    setTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const onSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const onToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const allVisible = sorted.length > 0 && sorted.every((e) => prev.has(e.id));
      if (allVisible) {
        const next = new Set(prev);
        for (const e of sorted) next.delete(e.id);
        return next;
      }
      const next = new Set(prev);
      for (const e of sorted) next.add(e.id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const onConfirm = (id: string, datePaid?: string) => {
    setState((s) => confirmEntry(s, id, datePaid));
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

  const bulkConfirm = () => {
    setState((s) => confirmAll(s, [...selectedIds]));
    toast.success(`Confirmed ${selectedIds.size} transactions.`);
    clearSelection();
  };

  const bulkDelete = () => {
    if (
      !confirm(
        `Delete ${selectedIds.size} selected transaction${selectedIds.size === 1 ? "" : "s"}? This cannot be undone.`,
      )
    )
      return;
    const deleted = new Set<string>();
    for (const id of selectedIds) {
      const entry = allEntries.find((e) => e.id === id);
      if (!entry || deleted.has(entry.refId)) continue;
      deleted.add(entry.refId);
      switch (entry.type) {
        case "income":
          deleteIncome(entry.refId);
          break;
        case "expense":
          deleteExpense(entry.refId);
          break;
        case "bill":
          deleteBill(entry.refId);
          break;
        case "transfer-out":
        case "transfer-in":
          deleteTransfer(entry.refId);
          break;
        case "debt-payment":
          deleteDebtPayment(entry.refId);
          break;
        case "savings":
          deleteSavingsContribution(entry.refId);
          break;
        case "tax":
          deleteTaxPayment(entry.refId);
          break;
        case "refund":
          deleteRefund(entry.refId);
          break;
      }
    }
    toast.success(`${deleted.size} transaction${deleted.size === 1 ? "" : "s"} deleted`);
    clearSelection();
  };

  const exportCsv = () => downloadLedgerCsv(sorted);
  const exportPdf = () => {
    downloadLedgerPdf(sorted, summary, runningBalance, projectedBalance);
    toast.success("Ledger PDF downloaded");
  };

  const reset = () => {
    setAccount("all");
    setTypes([]);
    setConfirmFilter("all");
    setSearch("");
    setFrom("");
    setTo("");
  };

  const onInlineEdit = useLedgerInlineEdit();

  const rowHandlers = {
    onConfirm,
    onUnconfirm,
    onEdit: setEditingEntry,
    onNote: setNoteEntry,
    onInlineEdit,
    noteFor: (id: string) => getLedgerNote(state, id),
    tagsFor: (id: string) => getLedgerTags(state, id),
    selectedIds,
    onToggleSelect,
    focusedId,
    onRowFocus: setFocusedId,
  };

  return (
    <AppLayout title="Transaction Ledger" description="Unified log of every financial movement">
      <div className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 touch-scroll">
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
        <Button size="sm" variant="secondary" onClick={() => setAddCredit(true)}>
          <Coins className="h-4 w-4" /> Add Credit
        </Button>
      </div>
      <QuickAddIncome open={addIncome} onOpenChange={setAddIncome} />
      <QuickAddExpense open={addExpense} onOpenChange={setAddExpense} />
      <QuickAddBill open={addBill} onOpenChange={setAddBill} />
      <QuickAddTransfer open={addTransfer} onOpenChange={setAddTransfer} />
      <QuickAddDebt open={addDebt} onOpenChange={setAddDebt} />
      <QuickAddGoal open={addGoal} onOpenChange={setAddGoal} />
      <RefundDialog open={addRefund} onOpenChange={setAddRefund} />
      <RefundDialog
        open={addCredit}
        onOpenChange={setAddCredit}
        presetKind="credit"
        title="Record Credit"
        description="A credit posted to an account — a bill credit, statement credit, reversed fee, or promotional credit. It is added to the receiving account and can net against a spending category in reports."
      />

      <LedgerSummarySection
        allEntries={allEntries}
        summary={summary}
        confirmedCount={filtered.filter((e) => e.confirmed).length}
        total={filtered.length}
      />

      {selectedIds.size > 0 && (
        <div className="sticky top-[4.5rem] z-20 mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 backdrop-blur">
          <span className="text-sm font-medium text-primary">{selectedIds.size} selected</span>
          <div className="flex-1" />
          <Button size="sm" onClick={bulkConfirm}>
            <CheckCheck className="h-4 w-4" /> Confirm selected
          </Button>
          <Button size="sm" variant="destructive" onClick={bulkDelete}>
            <Trash2 className="h-4 w-4" /> Delete selected
          </Button>
          <Button size="sm" variant="ghost" onClick={clearSelection}>
            <X className="h-4 w-4" /> Clear
          </Button>
        </div>
      )}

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
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 touch-scroll">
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
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!sorted.length}>
              <Download className="h-4 w-4" /> CSV
            </Button>
            <Button size="sm" onClick={exportPdf} disabled={!sorted.length}>
              <FileText className="h-4 w-4" /> PDF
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
                          : k === "projected"
                            ? "Projected balance"
                            : k === "actual"
                              ? "Actual balance + diff"
                              : k}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="ml-auto text-xs text-muted-foreground">
              Click a column header to sort
            </span>
          </div>
        )}
      </SectionCard>

      <div className="mt-4">
        <SectionCard
          title={`Ledger (${sorted.length})`}
          action={
            <Button size="sm" variant="ghost" onClick={() => setFrom(today)} title="Jump to today">
              <CalendarDays className="h-4 w-4" /> Today
            </Button>
          }
        >
          {view === "simulation" ? (
            allEntries.length ? (
              <LedgerSimulationView
                state={state}
                actualConfirmedBalance={runningBalance}
                actualProjectedBalance={projectedBalance}
                onApply={(ids) => {
                  const simSet = new Set(ids);
                  setState((s) => {
                    const realSet = new Set(s.confirmedLedgerIds ?? []);
                    let next: typeof s = { ...s, confirmedLedgerIds: [...simSet] };
                    for (const id of simSet) {
                      if (!realSet.has(id)) next = applyConfirm(next, id);
                    }
                    for (const id of realSet) {
                      if (!simSet.has(id)) next = applyUnconfirm(next, id);
                    }
                    return next;
                  });
                  toast.success(
                    `Applied ${ids.length} confirmation${ids.length === 1 ? "" : "s"} to the ledger.`,
                  );
                }}
              />
            ) : (
              <EmptyState
                title="No ledger entries"
                description="You haven't recorded any income, expenses, or transfers yet."
              />
            )
          ) : sorted.length ? (
            view === "grouped" ? (
              <GroupedView entries={sorted} today={today} {...rowHandlers} />
            ) : view === "compact" ? (
              <CompactView entries={sorted} today={today} {...rowHandlers} />
            ) : (
              <DetailView
                entries={sorted}
                columns={columns}
                today={today}
                sortField={sortField}
                sortDir={sortDir}
                onSort={onSort}
                onSelectAll={onSelectAllVisible}
                {...rowHandlers}
              />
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
