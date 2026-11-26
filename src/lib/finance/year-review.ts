import type { FinanceState } from "./types";
import { monthIncome, monthExpenses } from "./selectors";
import { monthLabel } from "./money";

export function yearInReview(state: FinanceState, year: number) {
  const months = Array.from({ length: 12 }, (_, m) => m);
  const income = months.map((m) => monthIncome(state, year, m).received);
  const expenses = months.map((m) => monthExpenses(state, year, m));
  const totalIncome = income.reduce((s, x) => s + x, 0);
  const totalExpenses = expenses.reduce((s, x) => s + x, 0);
  const totalSaved = state.savingsContributions
    .filter((c) => new Date(c.date + "T00:00:00").getFullYear() === year)
    .reduce((s, c) => s + c.amount, 0);
  const debtPaid = state.debtPayments
    .filter((p) => new Date(p.date + "T00:00:00").getFullYear() === year)
    .reduce((s, p) => s + p.principal, 0);
  const net = totalIncome - totalExpenses;

  const bestMonth = income.indexOf(Math.max(...income));
  const worstMonth = expenses.indexOf(Math.max(...expenses));
  const topCats: { name: string; amount: number }[] = [];

  // Category totals across the whole year
  const catTotals = new Map<string, number>();
  for (const e of state.expenses) {
    const d = new Date(e.date + "T00:00:00");
    if (d.getFullYear() !== year) continue;
    catTotals.set(e.categoryId, (catTotals.get(e.categoryId) || 0) + e.amount);
  }
  const topCategory = [...catTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 1)
    .map(([id, amount]) => {
      const cat = state.categories.find((c) => c.id === id);
      return { name: cat?.name || "Other", amount };
    })[0];

  const chartData = months.map((m) => ({
    label: monthLabel(year, m),
    income: income[m] ?? 0,
    expenses: expenses[m] ?? 0,
  }));

  return {
    totalIncome,
    totalExpenses,
    totalSaved,
    debtPaid,
    net,
    bestMonth,
    worstMonth,
    topCategory: topCategory || { name: "—", amount: 0 },
    topCats,
    chartData,
    hasData: totalIncome > 0 || totalExpenses > 0,
  };
}
