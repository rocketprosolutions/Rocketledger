// Budget state-transform helpers for the store.
import type { FinanceState, Budget } from "./types";
import { uid, nowISO } from "./money";

export function upsertBudgetOp(
  s: FinanceState,
  b: Omit<Budget, "id" | "createdAt" | "updatedAt"> & { id?: string },
): FinanceState {
  const stamp = nowISO();
  const existing = b.id
    ? s.budgets.find((x) => x.id === b.id)
    : s.budgets.find((x) => x.year === b.year && x.month === b.month);
  if (existing) {
    return {
      ...s,
      budgets: s.budgets.map((x) =>
        x.id === existing.id ? { ...x, ...b, id: existing.id, updatedAt: stamp } : x,
      ),
    };
  }
  return {
    ...s,
    budgets: [...s.budgets, { ...b, id: uid(), createdAt: stamp, updatedAt: stamp }],
  };
}

export function deleteBudgetOp(s: FinanceState, id: string): FinanceState {
  return { ...s, budgets: s.budgets.filter((x) => x.id !== id) };
}
