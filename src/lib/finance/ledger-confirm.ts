// Ledger confirmation helpers.
//
// The ledger derives its entries from every other finance record, so there is
// no "ledger row" to CRUD. Instead we track a set of confirmed ledger entry
// ids on FinanceState. Only confirmed entries move the running balance; the
// running balance starts at 0 and grows as the user confirms each row.
//
// Confirming a row also reconciles the underlying record so the balance
// actually moves:
//   - Expected/overdue income  → marked "received" (delta becomes +net)
//   - Unpaid bill              → marked "paid"     (delta becomes -amount)
// Unconfirming reverses those transitions so the running balance reverts.
//
// Opening-balance entries are auto-confirmed (they seed a real balance), and
// entries are identified by their derived ledger `id`, so confirming is stable
// across reloads and safe to re-run.

import type { FinanceState } from "./types";
import { todayISO } from "./money";

export function isConfirmed(state: FinanceState, id: string): boolean {
  return (state.confirmedLedgerIds ?? []).includes(id);
}

/** Apply the side effects of confirming a ledger row to the source records. */
function applyConfirm(state: FinanceState, id: string): FinanceState {
  let next = state;

  // income-<id> → mark the income record as received
  if (id.startsWith("income-")) {
    const incomeId = id.slice("income-".length);
    next = {
      ...next,
      income: next.income.map((i) =>
        i.id === incomeId && i.status !== "received" && i.status !== "canceled"
          ? {
              ...i,
              status: "received",
              actualDate: i.actualDate ?? todayISO(),
              updatedAt: new Date().toISOString(),
            }
          : i,
      ),
    };
  }

  // bill-<id> → mark the bill as paid
  if (id.startsWith("bill-")) {
    const billId = id.slice("bill-".length);
    next = {
      ...next,
      bills: next.bills.map((b) =>
        b.id === billId && b.status !== "paid"
          ? { ...b, status: "paid", updatedAt: new Date().toISOString() }
          : b,
      ),
    };
  }

  return next;
}

/** Reverse the side effects of unconfirming a ledger row. */
function applyUnconfirm(state: FinanceState, id: string): FinanceState {
  let next = state;

  if (id.startsWith("income-")) {
    const incomeId = id.slice("income-".length);
    next = {
      ...next,
      income: next.income.map((i) =>
        i.id === incomeId && i.status === "received"
          ? { ...i, status: "expected", actualDate: null, updatedAt: new Date().toISOString() }
          : i,
      ),
    };
  }

  if (id.startsWith("bill-")) {
    const billId = id.slice("bill-".length);
    next = {
      ...next,
      bills: next.bills.map((b) =>
        b.id === billId && b.status === "paid"
          ? { ...b, status: "upcoming", updatedAt: new Date().toISOString() }
          : b,
      ),
    };
  }

  return next;
}

export function confirmEntry(state: FinanceState, id: string): FinanceState {
  const set = new Set(state.confirmedLedgerIds ?? []);
  set.add(id);
  return applyConfirm({ ...state, confirmedLedgerIds: [...set] }, id);
}

export function unconfirmEntry(state: FinanceState, id: string): FinanceState {
  return applyUnconfirm(
    {
      ...state,
      confirmedLedgerIds: (state.confirmedLedgerIds ?? []).filter((x) => x !== id),
    },
    id,
  );
}

export function confirmAll(state: FinanceState, ids: string[]): FinanceState {
  const set = new Set([...(state.confirmedLedgerIds ?? []), ...ids]);
  let next: FinanceState = { ...state, confirmedLedgerIds: [...set] };
  for (const id of ids) next = applyConfirm(next, id);
  return next;
}

export function clearConfirmed(state: FinanceState): FinanceState {
  return { ...state, confirmedLedgerIds: [] };
}
