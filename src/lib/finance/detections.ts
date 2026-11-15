// Recurring & duplicate expense detection — pure functions over FinanceState.
import type { FinanceState, Expense } from "./types";

export interface RecurringPattern {
  key: string;
  name: string;
  merchant: string;
  amount: number;
  occurrences: number;
  monthsActive: number;
  lastDate: string;
  monthlyAvg: number;
  annualEstimate: number;
  expenseIds: string[];
}

export interface DuplicateGroup {
  key: string;
  amount: number;
  name: string;
  merchant: string;
  expenses: Expense[];
}

// Group expenses by normalized name + merchant + amount; surface groups that
// repeat across months OR are explicitly marked recurring, so users can review
// subscriptions and repeats in one place.
export function detectRecurring(state: FinanceState): RecurringPattern[] {
  const groups = new Map<string, RecurringPattern>();
  for (const e of state.expenses) {
    const nameKey = e.name.trim().toLowerCase();
    const merchantKey = (e.merchant || "").trim().toLowerCase();
    const key = `${nameKey}|${merchantKey}|${e.amount}`;
    const g = groups.get(key);
    if (g) {
      g.expenseIds.push(e.id);
      g.occurrences += 1;
      if (e.date > g.lastDate) g.lastDate = e.date;
    } else {
      groups.set(key, {
        key,
        name: e.name,
        merchant: e.merchant || "",
        amount: e.amount,
        occurrences: 1,
        monthsActive: 0,
        lastDate: e.date,
        monthlyAvg: 0,
        annualEstimate: 0,
        expenseIds: [e.id],
      });
    }
  }
  const result: RecurringPattern[] = [];
  for (const g of groups.values()) {
    const months = new Set<string>();
    let flaggedRecurring = false;
    for (const id of g.expenseIds) {
      const e = state.expenses.find((x) => x.id === id);
      if (!e) continue;
      months.add(e.date.slice(0, 7));
      if (e.recurring) flaggedRecurring = true;
    }
    g.monthsActive = months.size;
    g.monthlyAvg =
      g.monthsActive > 0 ? Math.round((g.occurrences * g.amount) / g.monthsActive) : g.amount;
    g.annualEstimate = g.monthlyAvg * 12;
    if (g.monthsActive >= 2 || flaggedRecurring) result.push(g);
  }
  return result.sort((a, b) => b.annualEstimate - a.annualEstimate);
}

// Likely duplicate entries: same amount + matching merchant or name within 3
// days. Legitimate monthly recurring payments (~30 days apart) are not flagged.
export function detectDuplicates(state: FinanceState): DuplicateGroup[] {
  const sorted = [...state.expenses].sort((a, b) => a.date.localeCompare(b.date));
  const used = new Set<string>();
  const groups: DuplicateGroup[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    if (!a || used.has(a.id)) continue;
    const matches: Expense[] = [a];
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      if (!b || used.has(b.id)) continue;
      const daysApart = Math.abs(
        new Date(a.date + "T00:00:00").getTime() - new Date(b.date + "T00:00:00").getTime(),
      );
      if (
        a.amount === b.amount &&
        daysApart <= 3 * 86400000 &&
        ((a.merchant || "").toLowerCase() === (b.merchant || "").toLowerCase() ||
          a.name.toLowerCase() === b.name.toLowerCase())
      ) {
        matches.push(b);
      }
    }
    if (matches.length >= 2) {
      for (const m of matches) used.add(m.id);
      groups.push({
        key: a.id,
        amount: a.amount,
        name: a.name,
        merchant: a.merchant || "",
        expenses: matches.sort((x, y) => x.date.localeCompare(y.date)),
      });
    }
  }
  return groups;
}

// Unusually large expenses: outliers at least 3x the median transaction and
// above $150, so genuine anomalies stand out without flagging routine bills.
export function detectLargeExpenses(state: FinanceState): Expense[] {
  if (state.expenses.length < 4) return [];
  const amounts = state.expenses.map((e) => e.amount).sort((a, b) => a - b);
  const median = amounts[Math.floor(amounts.length / 2)] ?? 0;
  const threshold = Math.max(median * 3, 15000);
  return state.expenses
    .filter((e) => e.amount >= threshold)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8);
}
