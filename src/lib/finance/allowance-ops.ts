// Kids allowance — pure state-transform helpers for the store.
//
// A kid has chores (each with a pay amount and a reset cadence) and a history
// of allowance payouts. Chores live in `state.chores` (a flat array keyed by
// kidId) so a kid's chore list and earned total are O(n) to derive without a
// nested lookup. Toggling a chore flips its status; cadence-based chores
// record lastCompletedAt for reset scheduling.

import type { FinanceState, Kid, Chore, AllowancePayment, GreenlightLoad } from "./types";
import { uid, nowISO, todayISO } from "./money";

export function addKidOp(
  s: FinanceState,
  k: Omit<Kid, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  return {
    ...s,
    kids: [...(s.kids ?? []), { ...k, id: uid(), createdAt: stamp, updatedAt: stamp }],
  };
}

export function updateKidOp(s: FinanceState, id: string, patch: Partial<Kid>): FinanceState {
  return {
    ...s,
    kids: (s.kids ?? []).map((x) => (x.id === id ? { ...x, ...patch, updatedAt: nowISO() } : x)),
  };
}

export function deleteKidOp(s: FinanceState, id: string): FinanceState {
  return {
    ...s,
    kids: (s.kids ?? []).filter((x) => x.id !== id),
    chores: (s.chores ?? []).filter((c) => c.kidId !== id),
    allowancePayments: (s.allowancePayments ?? []).filter((p) => p.kidId !== id),
  };
}

export function addChoreOp(
  s: FinanceState,
  c: Omit<Chore, "id" | "createdAt" | "updatedAt">,
): FinanceState {
  const stamp = nowISO();
  return {
    ...s,
    chores: [...(s.chores ?? []), { ...c, id: uid(), createdAt: stamp, updatedAt: stamp }],
  };
}

export function updateChoreOp(s: FinanceState, id: string, patch: Partial<Chore>): FinanceState {
  return {
    ...s,
    chores: (s.chores ?? []).map((x) =>
      x.id === id ? { ...x, ...patch, updatedAt: nowISO() } : x,
    ),
  };
}

export function deleteChoreOp(s: FinanceState, id: string): FinanceState {
  return {
    ...s,
    chores: (s.chores ?? []).filter((x) => x.id !== id),
  };
}

/** Toggle a chore between pending ↔ done. Done records lastCompletedAt. */
export function toggleChoreOp(s: FinanceState, id: string): FinanceState {
  const now = nowISO();
  return {
    ...s,
    chores: (s.chores ?? []).map((x) =>
      x.id === id
        ? {
            ...x,
            status: x.status === "done" ? "pending" : "done",
            lastCompletedAt: x.status === "pending" ? now : x.lastCompletedAt,
            updatedAt: now,
          }
        : x,
    ),
  };
}

export function payAllowanceOp(
  s: FinanceState,
  kidId: string,
  amount: number,
  date: string,
  note?: string,
): FinanceState {
  const payment: AllowancePayment = {
    id: uid(),
    kidId,
    amount,
    date,
    ...(note ? { note } : {}),
    createdAt: nowISO(),
  };
  return {
    ...s,
    allowancePayments: [...(s.allowancePayments ?? []), payment],
  };
}

export function deleteAllowancePaymentOp(s: FinanceState, id: string): FinanceState {
  return {
    ...s,
    allowancePayments: (s.allowancePayments ?? []).filter((x) => x.id !== id),
  };
}

// ── Greenlight sync ops ────────────────────────────────────────────────

export function addGreenlightLoadOp(
  s: FinanceState,
  kidId: string,
  amount: number,
  date: string,
  note?: string,
): FinanceState {
  const load: GreenlightLoad = {
    id: uid(),
    kidId,
    amount,
    date,
    ...(note ? { note } : {}),
    createdAt: nowISO(),
  };
  return {
    ...s,
    greenlightLoads: [...(s.greenlightLoads ?? []), load],
  };
}

export function deleteGreenlightLoadOp(s: FinanceState, id: string): FinanceState {
  return {
    ...s,
    greenlightLoads: (s.greenlightLoads ?? []).filter((x) => x.id !== id),
  };
}

// ── Selectors (pure, no state mutation) ────────────────────────────────

export function kidAge(kid: Kid): number {
  const d = new Date(kid.birthdate + "T00:00:00");
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

/** All chores for a kid, sorted: pending first (by due date), then done. */
export function choresForKid(state: FinanceState, kidId: string): Chore[] {
  return (state.chores ?? [])
    .filter((c) => c.kidId === kidId)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
      const ad = a.dueDate ?? "9999";
      const bd = b.dueDate ?? "9999";
      return ad.localeCompare(bd);
    });
}

/** Total earned from completed (done) chores — the pending payout. */
export function earnedPending(state: FinanceState, kidId: string): number {
  return (state.chores ?? [])
    .filter((c) => c.kidId === kidId && c.status === "done")
    .reduce((sum, c) => sum + c.payAmount, 0);
}

/** Total paid out to a kid across all allowance payments. */
export function totalPaid(state: FinanceState, kidId: string): number {
  return (state.allowancePayments ?? [])
    .filter((p) => p.kidId === kidId)
    .reduce((sum, p) => sum + p.amount, 0);
}

/** Allowance history for a kid, newest first. */
export function paymentsForKid(state: FinanceState, kidId: string): AllowancePayment[] {
  return (state.allowancePayments ?? [])
    .filter((p) => p.kidId === kidId)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Greenlight loads for a kid, newest first. */
export function greenlightLoadsForKid(state: FinanceState, kidId: string): GreenlightLoad[] {
  return (state.greenlightLoads ?? [])
    .filter((l) => l.kidId === kidId)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Total loaded to a kid's Greenlight card across all loads. */
export function totalGreenlightLoaded(state: FinanceState, kidId: string): number {
  return (state.greenlightLoads ?? [])
    .filter((l) => l.kidId === kidId)
    .reduce((sum, l) => sum + l.amount, 0);
}

export { todayISO };
