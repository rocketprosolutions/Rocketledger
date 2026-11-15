// Global search across all finance records. Returns a flat list of hits
// grouped by type so the search palette can render them and navigate to
// the corresponding record.

import type { FinanceState } from "./types";
import { money, shortDate } from "./money";

export type SearchType =
  | "expense"
  | "income"
  | "bill"
  | "debt"
  | "goal"
  | "account";

export interface SearchHit {
  id: string;
  type: SearchType;
  title: string;
  subtitle: string;
  amount?: number;
  date?: string;
  route: string;
}

function matches(query: string, ...fields: string[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  return fields.some((f) => f.toLowerCase().includes(q));
}

export function searchAll(state: FinanceState, query: string): SearchHit[] {
  const q = query.trim();
  if (q.length < 2) return [];
  const hits: SearchHit[] = [];

  for (const e of state.expenses) {
    const cat = state.categories.find((c) => c.id === e.categoryId)?.name || "";
    if (matches(q, e.name, e.merchant, cat, e.notes)) {
      hits.push({
        id: e.id,
        type: "expense",
        title: e.name,
        subtitle: `Expense · ${cat}${e.merchant ? ` · ${e.merchant}` : ""}`,
        amount: e.amount,
        date: e.date,
        route: "/expenses",
      });
    }
  }

  for (const i of state.income) {
    if (matches(q, i.source, i.category, i.notes)) {
      hits.push({
        id: i.id,
        type: "income",
        title: i.source,
        subtitle: `Income · ${i.category} · ${i.status}`,
        amount: i.grossAmount - i.taxesWithheld - i.otherDeductions,
        date: i.actualDate || i.expectedDate,
        route: "/income",
      });
    }
  }

  for (const b of state.bills) {
    const cat = state.categories.find((c) => c.id === b.categoryId)?.name || "";
    if (matches(q, b.name, b.payee, cat, b.notes)) {
      hits.push({
        id: b.id,
        type: "bill",
        title: b.name,
        subtitle: `Bill · ${b.payee}${cat ? ` · ${cat}` : ""}`,
        amount: b.amountDue,
        date: b.dueDate,
        route: "/bills",
      });
    }
  }

  for (const d of state.debts) {
    if (matches(q, d.creditor, d.nickname, d.notes)) {
      hits.push({
        id: d.id,
        type: "debt",
        title: d.nickname || d.creditor,
        subtitle: `Debt · ${d.creditor} · ${d.type}`,
        amount: d.currentBalance,
        date: d.dueDate,
        route: "/debt",
      });
    }
  }

  for (const g of state.goals) {
    if (matches(q, g.name, g.notes)) {
      hits.push({
        id: g.id,
        type: "goal",
        title: g.name,
        subtitle: `Savings goal · ${money(g.heldAmount)} of ${money(g.targetAmount)}`,
        amount: g.heldAmount,
        date: g.targetDate,
        route: "/savings",
      });
    }
  }

  for (const a of state.accounts) {
    if (matches(q, a.name, a.institution, a.type)) {
      hits.push({
        id: a.id,
        type: "account",
        title: a.name,
        subtitle: `Account · ${a.institution} · ${a.type}`,
        amount: a.currentBalance,
        route: "/accounts",
      });
    }
  }

  return hits.slice(0, 50);
}

export const SEARCH_TYPE_LABEL: Record<SearchType, string> = {
  expense: "Expense",
  income: "Income",
  bill: "Bill",
  debt: "Debt",
  goal: "Goal",
  account: "Account",
};
