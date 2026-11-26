// Ledger confirmation helpers.
//
// The ledger derives its entries from every other finance record, so there is
// no "ledger row" to CRUD. Instead we track a set of confirmed ledger entry
// ids on FinanceState. Only confirmed entries move the running balance; the
// running balance starts at 0 and grows as the user confirms each row.
//
// Confirming a row also reconciles the underlying record so the balance
// actually moves:
//   - Expected/overdue income  → marked "received" (delta becomes +net, actualDate = datePaid)
//   - Unpaid bill              → marked "paid"     (delta becomes -amount, paidDate = datePaid)
// Unconfirming reverses those transitions so the running balance reverts.
//
// `datePaid` lets the user record the actual date a transaction was paid or
// received (defaults to today). For income it becomes `actualDate`; for bills
// it becomes `paidDate`, which the ledger uses as the row date once paid.
//
// Opening-balance entries are auto-confirmed (they seed a real balance), and
// entries are identified by their derived ledger `id`, so confirming is stable
// across reloads and safe to re-run.

import type { FinanceState } from "./types";
import { todayISO } from "./money";
import { isBillPaid } from "./bill-status";

export function isConfirmed(state: FinanceState, id: string): boolean {
  return (state.confirmedLedgerIds ?? []).includes(id);
}

/** Apply the side effects of confirming a ledger row to the source records.
 *  Exported so the ledger simulation can reuse the same logic the official
 *  ledger uses, keeping the simulation perfectly in sync. */
export function applyConfirm(state: FinanceState, id: string, datePaid?: string): FinanceState {
  let next = state;

  // income-<id> → mark the income record as received. The actual/received date
  // defaults to the income's own expected date (NOT today) so confirming a
  // transaction does not silently move its ledger row to today's date. The
  // user can still override the date via the confirm popover.
  if (id.startsWith("income-")) {
    const incomeId = id.slice("income-".length);
    next = {
      ...next,
      income: next.income.map((i) =>
        i.id === incomeId && i.status !== "received" && i.status !== "canceled"
          ? {
              ...i,
              status: "received",
              actualDate: datePaid ?? i.expectedDate,
              updatedAt: new Date().toISOString(),
            }
          : i,
      ),
    };
  }

  // bill-<id> → mark the bill as paid. The paid date defaults to the bill's
  // own due date (NOT today) for the same reason — confirming should not
  // relocate the row to today unless the user explicitly picks a date.
  if (id.startsWith("bill-")) {
    const billId = id.slice("bill-".length);
    next = {
      ...next,
      bills: next.bills.map((b) =>
        b.id === billId && !isBillPaid(b)
          ? {
              ...b,
              status: "paid",
              paidDate: datePaid ?? b.dueDate,
              updatedAt: new Date().toISOString(),
            }
          : b,
      ),
    };
  }

  return next;
}

/** Reverse the side effects of unconfirming a ledger row. Exported so the
 *  ledger simulation can reuse the same logic. */
export function applyUnconfirm(state: FinanceState, id: string): FinanceState {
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
        b.id === billId && isBillPaid(b)
          ? { ...b, status: "upcoming", paidDate: null, updatedAt: new Date().toISOString() }
          : b,
      ),
    };
  }

  return next;
}

export function confirmEntry(state: FinanceState, id: string, datePaid?: string): FinanceState {
  const set = new Set(state.confirmedLedgerIds ?? []);
  set.add(id);
  return applyConfirm({ ...state, confirmedLedgerIds: [...set] }, id, datePaid);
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
