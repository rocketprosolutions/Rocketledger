// Deleting ledger rows, with an undo snapshot.
//
// Deleting a transaction is not a single-array edit: removing a received income
// also credits the account back, removing a paid bill also removes its linked
// expense and refunds the account, and so on. Each of those lives in its own
// *-ops module, so this module routes a ledger row to the right op and — the
// part that did not exist before — captures the collections it touched so the
// delete can be undone exactly.
//
// Undo restores only the slices the delete actually changed (plus the account
// balances it moved), not the whole state, so a second edit made in the same
// few seconds is not rolled back with it.
import type { FinanceState } from "./types";
import type { LedgerEntry } from "./ledger";
import { deleteIncomeOp } from "./income-ops";
import { deleteExpenseOp } from "./expense-ops";
import { deleteBillOp } from "./bill-ops";
import { deleteTransferOp, deleteTaxPaymentOp } from "./transfer-ops";
import { deleteDebtPaymentOp } from "./debt-ops";
import { deleteSavingsContributionOp } from "./goal-ops";
import { deleteRefundOp } from "./refund-ops";

/** State slices a ledger delete can modify. */
const SLICES = [
  "income",
  "expenses",
  "bills",
  "transfers",
  "debtPayments",
  "savingsContributions",
  "taxPayments",
  "refunds",
] as const;

type SliceKey = (typeof SLICES)[number];

export interface LedgerUndo {
  /** How many rows were removed — used in the toast copy. */
  count: number;
  /** The pre-delete value of every collection the delete touched. */
  slices: Partial<Pick<FinanceState, SliceKey | "accounts">>;
}

export interface DeleteResult {
  state: FinanceState;
  undo: LedgerUndo | null;
}

/** Opening balances and adjustments are derived from accounts, not deletable. */
export function isDeletable(entry: LedgerEntry): boolean {
  return entry.type !== "opening" && entry.type !== "adjustment";
}

/**
 * Delete every ledger row in `entries`, routing each to its source record's
 * delete op. Rows sharing a `refId` (a transfer's two legs) are deleted once.
 */
export function deleteLedgerEntries(state: FinanceState, entries: LedgerEntry[]): DeleteResult {
  const targets = entries.filter(isDeletable);
  if (!targets.length) return { state, undo: null };

  const touched = new Set<SliceKey>();
  const seen = new Set<string>();
  let next = state;

  for (const entry of targets) {
    // A transfer produces two ledger rows (out of one account, into the other)
    // that share a refId — delete the transfer once, not twice.
    const kind =
      entry.type === "transfer-in" || entry.type === "transfer-out" ? "transfer" : entry.type;
    const key = `${kind}:${entry.refId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    switch (entry.type) {
      case "income":
        next = deleteIncomeOp(next, entry.refId);
        touched.add("income");
        break;
      case "expense":
        next = deleteExpenseOp(next, entry.refId);
        touched.add("expenses");
        break;
      case "bill":
        // A bill delete also removes its linked expense.
        next = deleteBillOp(next, entry.refId);
        touched.add("bills");
        touched.add("expenses");
        break;
      case "transfer-in":
      case "transfer-out":
        next = deleteTransferOp(next, entry.refId);
        touched.add("transfers");
        break;
      case "debt-payment":
        next = deleteDebtPaymentOp(next, entry.refId);
        touched.add("debtPayments");
        break;
      case "savings":
        next = deleteSavingsContributionOp(next, entry.refId);
        touched.add("savingsContributions");
        break;
      case "tax":
        next = deleteTaxPaymentOp(next, entry.refId);
        touched.add("taxPayments");
        break;
      case "refund":
        next = deleteRefundOp(next, entry.refId);
        touched.add("refunds");
        break;
      default:
        break;
    }
  }

  const slices: LedgerUndo["slices"] = { accounts: state.accounts };
  for (const key of touched) {
    (slices as Record<string, unknown>)[key] = state[key];
  }
  return { state: next, undo: { count: seen.size, slices } };
}

/** Put the pre-delete collections back. */
export function undoLedgerDelete(state: FinanceState, undo: LedgerUndo): FinanceState {
  return { ...state, ...undo.slices };
}
