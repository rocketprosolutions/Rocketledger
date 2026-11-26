// Transaction templates — save a transaction as a reusable template and
// one-click re-apply it (great for repeated rent, payroll, subscriptions).
import type { FinanceState, TransactionTemplate } from "./types";
import { uid, nowISO } from "./money";

export function addTemplate(
  state: FinanceState,
  t: Omit<TransactionTemplate, "id" | "createdAt">,
): FinanceState {
  const tpl: TransactionTemplate = { ...t, id: uid(), createdAt: nowISO() };
  return { ...state, templates: [...(state.templates || []), tpl] };
}

export function deleteTemplate(state: FinanceState, id: string): FinanceState {
  return { ...state, templates: (state.templates || []).filter((t) => t.id !== id) };
}

export function applyTemplate(
  state: FinanceState,
  tpl: TransactionTemplate,
  date: string,
): FinanceState {
  if (tpl.kind === "income") {
    const rec = {
      id: uid(),
      source: tpl.source || tpl.description,
      category: "Income",
      grossAmount: tpl.amount,
      taxesWithheld: 0,
      otherDeductions: 0,
      expectedDate: date,
      actualDate: date,
      frequency: "one-time" as const,
      accountId: tpl.accountId ?? null,
      status: "received" as const,
      notes: "",
      createdAt: nowISO(),
      updatedAt: nowISO(),
    };
    let accounts = state.accounts;
    if (rec.accountId) {
      accounts = accounts.map((a) =>
        a.id === rec.accountId ? { ...a, currentBalance: a.currentBalance + rec.grossAmount } : a,
      );
    }
    return { ...state, income: [...state.income, rec], accounts };
  }
  if (tpl.kind === "expense") {
    const rec = {
      id: uid(),
      name: tpl.description,
      amount: tpl.amount,
      date,
      merchant: tpl.description,
      categoryId: tpl.categoryId || state.categories[0]?.id || "",
      subcategory: "",
      accountId: tpl.accountId ?? null,
      paymentMethod: "",
      recurring: false,
      essential: false,
      notes: "",
      createdAt: nowISO(),
      updatedAt: nowISO(),
    };
    let accounts = state.accounts;
    if (rec.accountId) {
      accounts = accounts.map((a) =>
        a.id === rec.accountId ? { ...a, currentBalance: a.currentBalance - rec.amount } : a,
      );
    }
    return { ...state, expenses: [...state.expenses, rec], accounts };
  }
  // transfer
  const rec = {
    id: uid(),
    fromAccountId: tpl.accountId || "",
    toAccountId: tpl.toAccountId || "",
    amount: tpl.amount,
    date,
    notes: tpl.description,
    createdAt: nowISO(),
  };
  const accounts = state.accounts.map((a) => {
    if (a.id === rec.fromAccountId) return { ...a, currentBalance: a.currentBalance - rec.amount };
    if (a.id === rec.toAccountId) return { ...a, currentBalance: a.currentBalance + rec.amount };
    return a;
  });
  return { ...state, transfers: [...state.transfers, rec], accounts };
}
