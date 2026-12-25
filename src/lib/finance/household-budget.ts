// Household budgets — per-member envelopes inside one shared RocketLedger
// account. Expenses can be attributed to a household member (`memberId`), and
// a budget can be scoped either to the shared household (memberId null) or to
// one member. This module holds the roster mutations plus the member-scoped
// budget math (budgeted / spent / remaining per category).

import type { Budget, FinanceState, HouseholdMember, ID } from "./types";
import { isSameMonth, nowISO, uid } from "./money";

export const MEMBER_COLORS = [
  "#5b8def",
  "#e0779d",
  "#3fb59a",
  "#e2a13d",
  "#9b7ff0",
  "#e0735f",
  "#4aa8d8",
  "#88b04b",
];

export function householdMembers(state: FinanceState): HouseholdMember[] {
  return state.householdMembers ?? [];
}

export function memberById(state: FinanceState, id: ID | null | undefined) {
  if (!id) return undefined;
  return householdMembers(state).find((m) => m.id === id);
}

export function addMemberOp(
  s: FinanceState,
  member: { name: string; color?: string },
): FinanceState {
  const stamp = nowISO();
  const color =
    member.color ??
    MEMBER_COLORS[householdMembers(s).length % MEMBER_COLORS.length] ??
    MEMBER_COLORS[0] ??
    "#5b8def";
  return {
    ...s,
    householdMembers: [
      ...householdMembers(s),
      {
        id: uid(),
        name: member.name.trim(),
        color,
        createdAt: stamp,
        updatedAt: stamp,
      },
    ],
  };
}

export function updateMemberOp(
  s: FinanceState,
  id: ID,
  patch: Partial<Omit<HouseholdMember, "id" | "createdAt">>,
): FinanceState {
  return {
    ...s,
    householdMembers: householdMembers(s).map((m) =>
      m.id === id ? { ...m, ...patch, updatedAt: nowISO() } : m,
    ),
  };
}

/** Removes the member AND detaches them from budgets and expenses. */
export function deleteMemberOp(s: FinanceState, id: ID): FinanceState {
  return {
    ...s,
    householdMembers: householdMembers(s).filter((m) => m.id !== id),
    budgets: s.budgets.filter((b) => b.memberId !== id),
    memberBudgets: (s.memberBudgets ?? []).filter((b) => b.memberId !== id),
    expenses: s.expenses.map((e) => (e.memberId === id ? { ...e, memberId: null } : e)),
  };
}

/** The shared household budget for a month (not scoped to a member). */
export function getHouseholdBudget(
  state: FinanceState,
  year: number,
  month: number,
): Budget | undefined {
  return state.budgets.find(
    (b) => b.year === year && b.month === month && (b.memberId ?? null) === null,
  );
}

function memberBudgets(state: FinanceState): Budget[] {
  return state.memberBudgets ?? [];
}

/** A specific member's budget for a month. */
export function getMemberBudget(
  state: FinanceState,
  year: number,
  month: number,
  memberId: ID,
): Budget | undefined {
  return memberBudgets(state).find(
    (b) => b.year === year && b.month === month && b.memberId === memberId,
  );
}

/** Create or replace a member-scoped budget (kept out of `state.budgets`). */
export function upsertMemberBudgetOp(
  s: FinanceState,
  b: Omit<Budget, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  const existing = memberBudgets(s).find(
    (x) => x.year === b.year && x.month === b.month && x.memberId === b.memberId,
  );
  if (existing) {
    return {
      ...s,
      memberBudgets: memberBudgets(s).map((x) =>
        x.id === existing.id ? { ...x, ...b, updatedAt: stamp } : x,
      ),
    };
  }
  return {
    ...s,
    memberBudgets: [
      ...memberBudgets(s),
      { ...b, id: uid(), createdAt: stamp, updatedAt: stamp },
    ],
  };
}

export function deleteMemberBudgetOp(s: FinanceState, id: ID): FinanceState {
  return { ...s, memberBudgets: memberBudgets(s).filter((b) => b.id !== id) };
}

export function budgetTotalFor(budget: Budget | undefined): number {
  if (!budget) return 0;
  return budget.lines.reduce((s, l) => s + l.amount, 0);
}

/** Total this member spent in a month (all categories). */
export function memberSpent(state: FinanceState, memberId: ID, year: number, month: number): number {
  return state.expenses
    .filter((e) => e.memberId === memberId && isSameMonth(e.date, year, month))
    .reduce((s, e) => s + e.amount, 0);
}

/** Spending not attributed to any member — counts toward the household only. */
export function unattributedSpent(state: FinanceState, year: number, month: number): number {
  return state.expenses
    .filter((e) => !e.memberId && isSameMonth(e.date, year, month))
    .reduce((s, e) => s + e.amount, 0);
}

export type MemberBudgetStatus = "under" | "approaching" | "at" | "over" | "none";

export interface MemberBudgetRow {
  categoryId: ID;
  name: string;
  group: string;
  budgeted: number;
  spent: number;
  remaining: number;
  utilization: number; // percent
  status: MemberBudgetStatus;
}

export interface MemberSummary {
  memberId: ID | null;
  name: string;
  color: string;
  budgeted: number;
  spent: number;
  remaining: number;
  utilization: number; // percent (0 when no budget)
  status: MemberBudgetStatus;
  hasBudget: boolean;
}

function statusFor(budgeted: number, spent: number): MemberBudgetStatus {
  if (budgeted <= 0) return "none";
  if (spent > budgeted) return "over";
  if (spent >= budgeted) return "at";
  if (spent >= budgeted * 0.8) return "approaching";
  return "under";
}

/** Per-category budget vs. spent rows for a member-scoped budget. */
export function memberBudgetRows(
  state: FinanceState,
  budget: Budget | undefined,
  memberId: ID,
): MemberBudgetRow[] {
  if (!budget) return [];
  const spentByCategory = new Map<string, number>();
  for (const e of state.expenses) {
    if (e.memberId !== memberId) continue;
    if (!isSameMonth(e.date, budget.year, budget.month)) continue;
    spentByCategory.set(e.categoryId, (spentByCategory.get(e.categoryId) ?? 0) + e.amount);
  }
  return budget.lines.map((l) => {
    const cat = state.categories.find((c) => c.id === l.categoryId);
    const spent = spentByCategory.get(l.categoryId) ?? 0;
    return {
      categoryId: l.categoryId,
      name: cat?.name ?? "Other",
      group: cat?.group ?? "Other",
      budgeted: l.amount,
      spent,
      remaining: l.amount - spent,
      utilization: l.amount > 0 ? (spent / l.amount) * 100 : spent > 0 ? 100 : 0,
      status: statusFor(l.amount, spent),
    };
  });
}

/** Budget/spend rollup for every member plus the unattributed bucket. */
export function memberSummaries(
  state: FinanceState,
  year: number,
  month: number,
): MemberSummary[] {
  const rows: MemberSummary[] = householdMembers(state).map((m) => {
    const budget = getMemberBudget(state, year, month, m.id);
    const budgeted = budgetTotalFor(budget);
    const spent = memberSpent(state, m.id, year, month);
    return {
      memberId: m.id,
      name: m.name,
      color: m.color,
      budgeted,
      spent,
      remaining: budgeted - spent,
      utilization: budgeted > 0 ? (spent / budgeted) * 100 : 0,
      status: statusFor(budgeted, spent),
      hasBudget: Boolean(budget),
    };
  });
  const unattributed = unattributedSpent(state, year, month);
  if (unattributed > 0) {
    rows.push({
      memberId: null,
      name: "Unassigned",
      color: "#94a3b8",
      budgeted: 0,
      spent: unattributed,
      remaining: -unattributed,
      utilization: 0,
      status: "none",
      hasBudget: false,
    });
  }
  return rows;
}

/**
 * Detects members who are missing a budget for the month but have spending —
 * used by the Household tab to nudge you to set their envelope.
 */
export function membersNeedingBudget(
  state: FinanceState,
  year: number,
  month: number,
): HouseholdMember[] {
  return householdMembers(state).filter(
    (m) =>
      !getMemberBudget(state, year, month, m.id) && memberSpent(state, m.id, year, month) > 0,
  );
}
