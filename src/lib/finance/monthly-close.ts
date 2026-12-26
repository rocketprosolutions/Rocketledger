// Monthly Close — a guided month-end ritual.
//
// Closing a month is not a new source of truth: every figure here is derived
// from the same records the ledger, dashboard, and reports already use, so the
// checklist can never disagree with them.
//
//   confirm   → the ledger's own pending rows for that month (unpaid bills,
//               expected income) — the exact rows the ledger shows as pending
//   reconcile → reconcileCandidates(), the same diff the Accounts page uses
//   budget    → the month's budget and its over-budget lines
//   review    → the month's income / expenses / net, from flowTotals()
//   sweep     → the unallocated surplus (net of savings already contributed)
//   close     → stamps closedAt once the blocking steps are done
//
// Only the user's own acknowledgements (review, sweep) and the close stamp are
// stored; everything else is recomputed from live data on every render.

import type { Budget, FinanceState, MonthlyCloseRecord } from "./types";
import { buildLedger } from "./ledger";
import { flowTotals, type FlowTotals, type PeriodRange } from "./dashboard-metrics";
import { reconcileCandidates, type ReconcileCandidate } from "./reconcile";
import { budgetLineStatus, budgetTotal, getBudget } from "./selectors";
import { money, monthLabel, nowISO } from "./money";

export type CloseStepId = "confirm" | "reconcile" | "budget" | "review" | "sweep" | "close";

export interface CloseStep {
  id: CloseStepId;
  title: string;
  detail: string;
  done: boolean;
  /** Blocking steps must be done before the month can be closed. */
  blocking: boolean;
}

export interface PendingRow {
  id: string; // derived ledger entry id — what confirmAll() expects
  type: "income" | "bill";
  description: string;
  date: string;
  amount: number; // cents
}

export interface CloseSummary {
  year: number;
  month: number;
  label: string;
  range: PeriodRange;
  flows: FlowTotals;
  pending: PendingRow[];
  reconcile: ReconcileCandidate[];
  budget: Budget | undefined;
  budgetTotal: number;
  budgetUsed: number;
  overBudget: { name: string; spent: number; budgeted: number }[];
  /** Unallocated surplus for the month — what "sweep to savings" offers. */
  leftover: number;
  steps: CloseStep[];
  doneCount: number;
  totalCount: number;
  progress: number; // 0-100
  closedAt: string | null;
  note: string;
  sweptAmount: number;
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The inclusive calendar window for a month (month is 0-11). */
export function monthRange(year: number, month: number): PeriodRange {
  const days = new Date(year, month + 1, 0).getDate();
  return {
    from: isoDate(year, month, 1),
    to: isoDate(year, month, days),
    label: monthLabel(year, month),
    future: false,
    days,
  };
}

export function closeRecordId(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

export function closeRecord(
  state: FinanceState,
  year: number,
  month: number,
): MonthlyCloseRecord | undefined {
  const id = closeRecordId(year, month);
  return (state.monthlyCloses ?? []).find((r) => r.id === id);
}

/** Ledger rows still pending inside the month — the rows the confirm step clears. */
export function pendingInMonth(state: FinanceState, year: number, month: number): PendingRow[] {
  const range = monthRange(year, month);
  const rows: PendingRow[] = [];
  for (const e of buildLedger(state)) {
    if (e.type !== "income" && e.type !== "bill") continue;
    if (e.settled !== false) continue;
    if (e.date < range.from || e.date > range.to) continue;
    rows.push({
      id: e.id,
      type: e.type,
      description: e.description,
      date: e.date,
      amount: e.amount,
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Which month the user most likely wants to close: early in the month the one
 * that just ended, otherwise the current one.
 */
export function suggestedCloseMonth(today = new Date()): { year: number; month: number } {
  if (today.getDate() <= 7) {
    const d = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  }
  return { year: today.getFullYear(), month: today.getMonth() };
}

/** Everything the Monthly Close page and its dashboard prompt need. */
export function closeSummary(state: FinanceState, year: number, month: number): CloseSummary {
  const range = monthRange(year, month);
  const flows = flowTotals(state, range);
  const pending = pendingInMonth(state, year, month);
  const reconcile = reconcileCandidates(state);
  const budget = getBudget(state, year, month);
  const record = closeRecord(state, year, month);
  const acked = new Set(record?.acknowledged ?? []);
  const closedAt = record?.closedAt ?? null;

  let budgetUsed = 0;
  const overBudget: { name: string; spent: number; budgeted: number }[] = [];
  if (budget) {
    for (const line of budget.lines) {
      const st = budgetLineStatus(state, budget, line.categoryId);
      budgetUsed += st.spent;
      if (st.status === "over") {
        overBudget.push({
          name: state.categories.find((c) => c.id === line.categoryId)?.name ?? "Category",
          spent: st.spent,
          budgeted: st.budgeted,
        });
      }
    }
  }
  const budgeted = budgetTotal(budget);

  // Surplus already nets out savings contributions and tax payments, because
  // flowTotals counts those as outflows — so this is genuinely unallocated.
  const leftover = Math.max(0, flows.net);

  const confirmDone = pending.length === 0;
  const reconcileDone = reconcile.length === 0;
  const budgetDone = !!budget && budgeted > 0 && overBudget.length === 0;
  const reviewDone = acked.has("review");
  const sweepDone = leftover <= 0 || acked.has("sweep");
  const closeDone = !!closedAt;

  const steps: CloseStep[] = [
    {
      id: "confirm",
      title: "Confirm pending transactions",
      detail: confirmDone
        ? "Every transaction dated this month is confirmed."
        : `${pending.length} transaction${pending.length === 1 ? "" : "s"} still pending — confirming settles them into your running balance.`,
      done: confirmDone,
      blocking: true,
    },
    {
      id: "reconcile",
      title: "Reconcile accounts",
      detail: reconcileDone
        ? "Every account's ledger balance matches its recorded balance."
        : `${reconcile.length} account${reconcile.length === 1 ? " differs" : "s differ"} from the ledger — record the real balance so the month closes clean.`,
      done: reconcileDone,
      blocking: true,
    },
    {
      id: "budget",
      title: "Review the budget",
      detail: !budget
        ? "No budget set for this month."
        : budgeted === 0
          ? "This month's budget has no amounts yet."
          : overBudget.length
            ? `${overBudget.length} categor${overBudget.length === 1 ? "y is" : "ies are"} over budget.`
            : `Budget on track — ${Math.round((budgetUsed / budgeted) * 100)}% used.`,
      done: budgetDone,
      blocking: true,
    },
    {
      id: "review",
      title: "Review the month",
      detail: `${money(flows.income)} in, ${money(flows.expenses)} out — net ${money(flows.net)} (${flows.savingsRate.toFixed(0)}% savings rate).`,
      done: reviewDone,
      blocking: true,
    },
    {
      id: "sweep",
      title: "Sweep leftover to savings",
      detail:
        leftover <= 0
          ? "No unallocated surplus this month — nothing to sweep."
          : `${money(leftover)} of unallocated surplus is available to move into savings.`,
      done: sweepDone,
      blocking: false,
    },
    {
      id: "close",
      title: "Close the month",
      detail: closeDone
        ? `Closed ${new Date(closedAt as string).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.`
        : "Locks in the month as reviewed. You can reopen it at any time.",
      done: closeDone,
      blocking: false,
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  return {
    year,
    month,
    label: monthLabel(year, month),
    range,
    flows,
    pending,
    reconcile,
    budget,
    budgetTotal: budgeted,
    budgetUsed,
    overBudget,
    leftover,
    steps,
    doneCount,
    totalCount: steps.length,
    progress: Math.round((doneCount / steps.length) * 100),
    closedAt,
    note: record?.note ?? "",
    sweptAmount: record?.sweptAmount ?? 0,
  };
}

/** True when every blocking step is done, so "Close the month" can be enabled. */
export function canClose(summary: CloseSummary): boolean {
  return summary.steps.filter((s) => s.blocking).every((s) => s.done);
}

function upsertClose(
  state: FinanceState,
  year: number,
  month: number,
  patch: Partial<MonthlyCloseRecord>,
): FinanceState {
  const id = closeRecordId(year, month);
  const existing = closeRecord(state, year, month);
  const next: MonthlyCloseRecord = {
    id,
    year,
    month,
    acknowledged: existing?.acknowledged ?? [],
    closedAt: existing?.closedAt ?? null,
    sweptAmount: existing?.sweptAmount ?? 0,
    note: existing?.note ?? "",
    ...patch,
    updatedAt: nowISO(),
  };
  const rest = (state.monthlyCloses ?? []).filter((r) => r.id !== id);
  return { ...state, monthlyCloses: [...rest, next] };
}

/** Tick or untick a manual step (review / sweep). */
export function toggleCloseStep(
  state: FinanceState,
  year: number,
  month: number,
  step: CloseStepId,
): FinanceState {
  const existing = closeRecord(state, year, month);
  const acked = new Set(existing?.acknowledged ?? []);
  if (acked.has(step)) acked.delete(step);
  else acked.add(step);
  return upsertClose(state, year, month, { acknowledged: [...acked] });
}

/** Record a sweep to savings: marks the step done and tracks the amount moved. */
export function recordSweep(
  state: FinanceState,
  year: number,
  month: number,
  amount: number,
): FinanceState {
  const existing = closeRecord(state, year, month);
  const acked = new Set(existing?.acknowledged ?? []);
  acked.add("sweep");
  return upsertClose(state, year, month, {
    acknowledged: [...acked],
    sweptAmount: (existing?.sweptAmount ?? 0) + amount,
  });
}

export function closeMonth(state: FinanceState, year: number, month: number): FinanceState {
  return upsertClose(state, year, month, { closedAt: nowISO() });
}

export function reopenMonth(state: FinanceState, year: number, month: number): FinanceState {
  return upsertClose(state, year, month, { closedAt: null });
}

export function setCloseNote(
  state: FinanceState,
  year: number,
  month: number,
  note: string,
): FinanceState {
  return upsertClose(state, year, month, { note });
}
