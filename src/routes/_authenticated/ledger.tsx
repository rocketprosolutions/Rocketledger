import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Scale, CheckCheck, Undo2, CalendarDays, Trash2, X } from "lucide-react";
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
import { LedgerActionBar } from "@/components/finance/LedgerActionBar";
import { LedgerEditDialog } from "@/components/finance/LedgerEditDialog";
import { LedgerNoteTagDialog } from "@/components/finance/LedgerNoteTagDialog";
import { RefundDialog } from "@/components/finance/RefundDialog";
import { ReconcileLedgerDialog } from "@/components/finance/ReconcileLedgerDialog";
import { useLedgerInlineEdit } from "@/components/finance/useLedgerInlineEdit";
import { LedgerSavedViews } from "@/components/finance/LedgerSavedViews";
import {
  getSavedViews,
  saveLedgerView,
  removeLedgerView,
  type LedgerFilterSnapshot,
  type SavedLedgerView,
} from "@/lib/finance/ledger-views";
import { deleteLedgerEntries, undoLedgerDelete, isDeletable } from "@/lib/finance/ledger-delete";
import { LedgerSparkline } from "@/components/finance/LedgerSparkline";
import { SyncNowButton } from "@/components/finance/SyncNowButton";
import { LedgerQuickFilters } from "@/components/finance/LedgerQuickFilters";
import { LedgerTodayPanel } from "@/components/finance/LedgerTodayPanel";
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
import {
  DEFAULT_COLUMNS,
  VIEW_MODES,
  sortEntries,
  type ViewMode,
  type SortField,
  type SortDir,
  type ColumnToggles,
} from "@/components/finance/LedgerViews";
import { LedgerFiltersPanel, type ConfirmFilter } from "@/components/finance/LedgerFiltersPanel";
import { DetailView } from "@/components/finance/LedgerDetailView";
import { CompactView } from "@/components/finance/LedgerCompactView";
import { GroupedView } from "@/components/finance/LedgerGroupedView";
import { LedgerSimulationView } from "@/components/finance/LedgerSimulationView";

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
  // Once the user picks a view themselves, stop auto-selecting one for them.
  const viewTouched = useRef(false);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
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

  // On a phone the detailed table is a horizontally scrolling grid; the compact
  // register reads better and is the only view with swipe actions, so start
  // there on narrow screens. A manual choice always wins after that.
  useEffect(() => {
    if (viewTouched.current) return;
    if (typeof window === "undefined" || !window.matchMedia) return;
    if (window.matchMedia("(max-width: 639px)").matches) setView("compact");
  }, []);

  const allEntries = useMemo(() => withRunningBalances(state, buildLedger(state)), [state]);
  const quickFiltered = useMemo(() => {
    let entries = allEntries;
    const now = todayISO();
    const monthStart = now.slice(0, 8) + "01";
    const last7 = new Date();
    last7.setDate(last7.getDate() - 7);
    const last7Str = last7.toISOString().slice(0, 10);
    if (quickFilter === "today") {
      entries = entries.filter((e) => e.date === now);
    } else if (quickFilter === "this-month") {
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
  // Where the "Today" divider belongs — only meaningful in date order, and only
  // when something actually sits above today.
  const todayMarkerIndex = useMemo(() => {
    if (sortField !== "date" || sortDir !== "asc") return null;
    const idx = sorted.findIndex((e) => e.date >= today);
    return idx > 0 ? idx : null;
  }, [sorted, sortField, sortDir, today]);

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
    // Clearing the marker list does not un-pay bills or un-receive income, so
    // the running balance is untouched — say so instead of implying a reset.
    toast("Confirmation marks cleared — paid/received records and balances are unchanged.");
  };

  const bulkConfirm = () => {
    setState((s) => confirmAll(s, [...selectedIds]));
    toast.success(`Confirmed ${selectedIds.size} transactions.`);
    clearSelection();
  };

  /**
   * Delete rows and offer an Undo. Deleting a transaction also moves account
   * balances (a received income is credited back, a paid bill refunded), so the
   * undo restores the exact pre-delete collections rather than re-creating a
   * lookalike record.
   */
  const deleteWithUndo = (targets: LedgerEntry[]) => {
    // Opening balances and balance adjustments are derived from account
    // records, not deletable transactions.
    const deletable = targets.filter(isDeletable);
    if (!deletable.length) {
      toast("Opening balances and adjustments can't be deleted from the ledger.");
      return;
    }
    const result = deleteLedgerEntries(state, deletable);
    if (!result.undo) return;
    const undo = result.undo;
    setState(() => result.state);
    toast.success(
      `${undo.count} transaction${undo.count === 1 ? "" : "s"} deleted`,
      {
        action: {
          label: "Undo",
          onClick: () => setState((s) => undoLedgerDelete(s, undo)),
        },
        duration: 10000,
      },
    );
  };

  const bulkDelete = () => {
    const targets = [...selectedIds]
      .map((id) => allEntries.find((e) => e.id === id))
      .filter((e): e is LedgerEntry => !!e);
    const deletable = targets.filter(isDeletable);
    if (!deletable.length) {
      toast("Opening balances and adjustments can't be deleted from the ledger.");
      return;
    }
    if (
      !confirm(
        `Delete ${deletable.length} selected transaction${deletable.length === 1 ? "" : "s"}?`,
      )
    )
      return;
    deleteWithUndo(deletable);
    clearSelection();
  };

  // Swipe-left on a row (mobile) — no confirm dialog, the toast's Undo is the
  // safety net, which is what makes the gesture feel instant.
  const onDeleteEntry = (entry: LedgerEntry) => deleteWithUndo([entry]);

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
    setActiveViewId(null);
  };

  // ---- Saved filter views -------------------------------------------------
  const savedViews = getSavedViews(state);
  const currentSnapshot: LedgerFilterSnapshot = {
    account,
    types,
    confirm: confirmFilter,
    search,
    from,
    to,
    view,
  };

  const applySavedView = (v: SavedLedgerView) => {
    setAccount(v.account);
    setTypes(v.types as LedgerType[]);
    setConfirmFilter(v.confirm);
    setSearch(v.search);
    setFrom(v.from);
    setTo(v.to);
    viewTouched.current = true;
    setView(v.view as ViewMode);
    setQuickFilter("");
    setActiveViewId(v.id);
    toast(`Applied “${v.name}”`);
  };

  const saveCurrentView = (name: string) => {
    setState((s) => ({ ...s, savedLedgerViews: saveLedgerView(s, name, currentSnapshot) }));
    toast.success(`Saved view “${name}”`);
  };

  const deleteSavedView = (id: string) => {
    setState((s) => ({ ...s, savedLedgerViews: removeLedgerView(s, id) }));
    if (activeViewId === id) setActiveViewId(null);
  };

  const chooseView = (v: ViewMode) => {
    viewTouched.current = true;
    setView(v);
  };

  const onInlineEdit = useLedgerInlineEdit();

  // "Where you are today" actions — scroll to the Today divider, filter to
  // today's rows, or clear everything already due.
  const jumpToToday = () => {
    const el = document.getElementById("ledger-today-marker");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setQuickFilter("");
    setFrom(today);
    setTo("");
    toast("No rows before today — showing today onward.");
  };

  const showTodayOnly = () => {
    setQuickFilter("today");
    setFrom("");
    setTo("");
  };

  const confirmDue = (ids: string[]) => {
    if (!ids.length) return;
    setState((s) => confirmAll(s, ids));
    toast.success(`Confirmed ${ids.length} due transaction${ids.length === 1 ? "" : "s"}.`);
  };

  const rowHandlers = {
    onConfirm,
    onUnconfirm,
    onEdit: setEditingEntry,
    onNote: setNoteEntry,
    onDelete: onDeleteEntry,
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
      <LedgerActionBar
        onAddIncome={() => setAddIncome(true)}
        onAddExpense={() => setAddExpense(true)}
        onAddBill={() => setAddBill(true)}
        onAddTransfer={() => setAddTransfer(true)}
        onAddDebt={() => setAddDebt(true)}
        onAddGoal={() => setAddGoal(true)}
        onAddRefund={() => setAddRefund(true)}
        onAddCredit={() => setAddCredit(true)}
      />
      <LedgerTodayPanel
        onJumpToToday={jumpToToday}
        onShowTodayOnly={showTodayOnly}
        onConfirmDue={confirmDue}
      />
      <LedgerQuickFilters
        quickFilter={quickFilter}
        setQuickFilter={setQuickFilter}
        allEntries={allEntries}
        runningBalance={runningBalance}
      />
      <LedgerSavedViews
        views={savedViews}
        accounts={state.accounts}
        current={currentSnapshot}
        activeId={activeViewId}
        onApply={applySavedView}
        onSave={saveCurrentView}
        onDelete={deleteSavedView}
      />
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
              onClick={() => chooseView(m.value)}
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
          <SyncNowButton />
          <Button
            size="sm"
            variant="outline"
            onClick={onClearConfirmed}
            disabled={!state.confirmedLedgerIds?.length}
            title="Clears the confirmation checkmarks. Paid bills and received income stay as they are, so balances do not change."
          >
            <Undo2 className="h-4 w-4" /> Clear confirm marks
          </Button>
        </div>
      </div>

      <LedgerFiltersPanel
        accounts={state.accounts}
        account={account}
        setAccount={setAccount}
        confirmFilter={confirmFilter}
        setConfirmFilter={setConfirmFilter}
        types={types}
        onToggleType={toggleType}
        search={search}
        setSearch={setSearch}
        from={from}
        setFrom={setFrom}
        to={to}
        setTo={setTo}
        view={view}
        columns={columns}
        setColumns={setColumns}
        onReset={reset}
        onExportCsv={exportCsv}
        onExportPdf={exportPdf}
        canExport={sorted.length > 0}
      />

      <div id="entries" className="mt-6 scroll-mt-24">
        <SectionCard
          title={`Ledger (${sorted.length})`}
          action={
            <Button size="sm" variant="ghost" onClick={jumpToToday} title="Jump to today">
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
              <CompactView
                entries={sorted}
                today={today}
                todayMarkerIndex={todayMarkerIndex}
                {...rowHandlers}
              />
            ) : (
              <DetailView
                entries={sorted}
                columns={columns}
                today={today}
                todayMarkerIndex={todayMarkerIndex}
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
