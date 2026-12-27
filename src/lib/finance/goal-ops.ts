// Savings goal state-transform helpers for the store.
import type { FinanceState, SavingsGoal, SavingsContribution } from "./types";
import { uid, nowISO } from "./money";

export function addGoalOp(
  s: FinanceState,
  g: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  return { ...s, goals: [...s.goals, { ...g, id: uid(), createdAt: stamp, updatedAt: stamp }] };
}

export function updateGoalOp(
  s: FinanceState,
  id: string,
  patch: Partial<SavingsGoal>,
): FinanceState {
  return {
    ...s,
    goals: s.goals.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: nowISO() } : x)),
  };
}

export function deleteGoalOp(s: FinanceState, id: string): FinanceState {
  return { ...s, goals: s.goals.filter((x) => x.id !== id) };
}

export function contributeGoalOp(
  s: FinanceState,
  goalId: string,
  amount: number,
  date: string,
): FinanceState {
  const goal = s.goals.find((x) => x.id === goalId);
  if (!goal) return s;
  const goals = s.goals.map((x) =>
    x.id === goalId
      ? {
          ...x,
          currentAmount: x.currentAmount + amount,
          heldAmount: x.heldAmount + amount,
          updatedAt: nowISO(),
        }
      : x,
  );
  const contribution: SavingsContribution = {
    id: uid(),
    goalId,
    amount,
    date,
    createdAt: nowISO(),
  };
  return { ...s, goals, savingsContributions: [...s.savingsContributions, contribution] };
}

export function deleteSavingsContributionOp(s: FinanceState, id: string): FinanceState {
  const c = s.savingsContributions.find((x) => x.id === id);
  if (!c) return s;
  const goals = s.goals.map((g) =>
    g.id === c.goalId
      ? {
          ...g,
          currentAmount: Math.max(0, g.currentAmount - c.amount),
          heldAmount: Math.max(0, g.heldAmount - c.amount),
          updatedAt: nowISO(),
        }
      : g,
  );
  return { ...s, goals, savingsContributions: s.savingsContributions.filter((x) => x.id !== id) };
}

/** Patch a contribution record (the ledger's inline date edit). The amount is
 *  deliberately not patchable here — changing it would have to move the goal's
 *  current/held balances with it, which is what contribute/delete already do. */
export function updateSavingsContributionOp(
  s: FinanceState,
  id: string,
  patch: Partial<Omit<SavingsContribution, "id" | "goalId" | "createdAt">>,
): FinanceState {
  return {
    ...s,
    savingsContributions: s.savingsContributions.map((x) => (x.id === id ? { ...x, ...patch } : x)),
  };
}
