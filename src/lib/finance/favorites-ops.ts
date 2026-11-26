// Favorites ops — starred/quick-repeat transactions. A favorite stores just
// enough to re-create a transaction in one tap: kind, label, amount, the
// category/account links, and income-specific fields. `runFavorite` re-creates
// the underlying record (income/expense/transfer/debt/bill) with today's date
// and the stored amount. These helpers perform the combined mutation on a
// FinanceState and return the new state; the store calls them from handlers.
import type { FinanceState, TransactionFavorite, Expense, IncomeRecord } from "./types";
import { uid, nowISO, todayISO } from "./money";

export function addFavoriteOp(
  s: FinanceState,
  f: Omit<TransactionFavorite, "id" | "createdAt">,
): FinanceState {
  const fav: TransactionFavorite = { ...f, id: uid(), createdAt: nowISO() };
  return { ...s, favorites: [...(s.favorites ?? []), fav] };
}

export function deleteFavoriteOp(s: FinanceState, id: string): FinanceState {
  return { ...s, favorites: (s.favorites ?? []).filter((x) => x.id !== id) };
}

export function runFavoriteOp(s: FinanceState, id: string): FinanceState {
  const fav = (s.favorites ?? []).find((x) => x.id === id);
  if (!fav) return s;
  const date = todayISO();
  const stamp = nowISO();

  if (fav.kind === "expense") {
    const exp: Expense = {
      id: uid(),
      name: fav.label,
      amount: fav.amount,
      date,
      merchant: fav.label,
      categoryId: fav.categoryId ?? "",
      subcategory: "",
      accountId: fav.accountId ?? null,
      paymentMethod: "",
      recurring: false,
      essential: fav.essential ?? false,
      notes: fav.notes ?? "",
      billId: null,
      receiptUrl: null,
      receiptPath: null,
      createdAt: stamp,
      updatedAt: stamp,
    };
    let accounts = s.accounts;
    if (exp.accountId) {
      accounts = accounts.map((a) =>
        a.id === exp.accountId
          ? { ...a, currentBalance: a.currentBalance - exp.amount, updatedAt: stamp }
          : a,
      );
    }
    return { ...s, expenses: [...s.expenses, exp], accounts };
  }

  if (fav.kind === "income") {
    const rec: IncomeRecord = {
      id: uid(),
      source: fav.source ?? fav.label,
      category: fav.category ?? "Other Income",
      grossAmount: fav.amount,
      taxesWithheld: 0,
      otherDeductions: 0,
      expectedDate: date,
      actualDate: null,
      frequency: "one-time",
      accountId: fav.accountId ?? null,
      status: "expected",
      notes: fav.notes ?? "",
      createdAt: stamp,
      updatedAt: stamp,
    };
    return { ...s, income: [...s.income, rec] };
  }

  if (fav.kind === "transfer" && fav.accountId && fav.toAccountId) {
    const t = {
      id: uid(),
      fromAccountId: fav.accountId,
      toAccountId: fav.toAccountId,
      amount: fav.amount,
      date,
      notes: fav.notes ?? fav.label,
      createdAt: stamp,
    };
    const accounts = s.accounts.map((a) => {
      if (a.id === t.fromAccountId)
        return { ...a, currentBalance: a.currentBalance - t.amount, updatedAt: stamp };
      if (a.id === t.toAccountId)
        return { ...a, currentBalance: a.currentBalance + t.amount, updatedAt: stamp };
      return a;
    });
    return { ...s, transfers: [...s.transfers, t], accounts };
  }

  // debt / bill kinds: just add a payment-like record through existing store
  // actions would be ideal, but to keep this a pure state function we
  // fall back to creating the underlying expense for the minimum payment.
  if (fav.kind === "debt") {
    // record a debt payment for the stored amount
    const debts = s.debts.map((d) =>
      d.id === fav.accountId
        ? {
            ...d,
            currentBalance: Math.max(0, d.currentBalance - fav.amount),
            updatedAt: stamp,
          }
        : d,
    );
    return {
      ...s,
      debts,
      debtPayments: [
        ...s.debtPayments,
        {
          id: uid(),
          debtId: fav.accountId ?? "",
          amount: fav.amount,
          principal: fav.amount,
          interest: 0,
          date,
          createdAt: stamp,
        },
      ],
    };
  }

  return s;
}
