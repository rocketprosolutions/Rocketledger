import type {
  FinanceState,
  Account,
  Expense,
  IncomeRecord,
  Bill,
  Debt,
  SavingsGoal,
  Budget,
} from "./types";
import {
  todayISO,
  addDays,
  isSameMonth,
  monthKey,
  daysBetween,
  addMonths,
  monthsBetween,
} from "./money";

export function isAsset(a: Account): boolean {
  return ["checking", "savings", "cash", "investment", "retirement", "asset"].includes(a.type);
}

export function totalAssets(state: FinanceState): number {
  return state.accounts
    .filter((a) => a.active && a.includeInNetWorth && isAsset(a))
    .reduce((s, a) => s + Math.max(0, a.currentBalance), 0);
}

export function totalLiabilities(state: FinanceState): number {
  const accLiab = state.accounts
    .filter((a) => a.active && a.includeInNetWorth && !isAsset(a))
    .reduce((s, a) => s + Math.abs(a.currentBalance), 0);
  const debtLiab = state.debts.reduce((s, d) => s + d.currentBalance, 0);
  return accLiab + debtLiab;
}

export function netWorth(state: FinanceState): number {
  return totalAssets(state) - totalLiabilities(state);
}

export function availableCash(state: FinanceState): number {
  // Liquid cash only: checking + savings + cash (not investments/retirement)
  return state.accounts
    .filter((a) => a.active && ["checking", "savings", "cash"].includes(a.type))
    .reduce((s, a) => s + a.currentBalance, 0);
}

export function currentYearMonth(): { year: number; month: number } {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function monthIncome(
  state: FinanceState,
  year: number,
  month: number,
): { received: number; expected: number; gross: number } {
  const recs = state.income.filter((i) => {
    const d = new Date((i.actualDate || i.expectedDate) + "T00:00:00");
    return d.getFullYear() === year && d.getMonth() === month;
  });
  const received = recs
    .filter((i) => i.status === "received")
    .reduce((s, i) => s + (i.grossAmount - i.taxesWithheld - i.otherDeductions), 0);
  const expected = recs
    .filter((i) => i.status === "expected" || i.status === "received")
    .reduce((s, i) => s + (i.grossAmount - i.taxesWithheld - i.otherDeductions), 0);
  const gross = recs.reduce((s, i) => s + i.grossAmount, 0);
  return { received, expected, gross };
}

export function monthExpenses(state: FinanceState, year: number, month: number): number {
  return state.expenses
    .filter((e) => isSameMonth(e.date, year, month))
    .reduce((s, e) => s + e.amount, 0);
}

export function expensesByCategory(
  state: FinanceState,
  year: number,
  month: number,
): { categoryId: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const e of state.expenses) {
    if (!isSameMonth(e.date, year, month)) continue;
    map.set(e.categoryId, (map.get(e.categoryId) || 0) + e.amount);
  }
  return [...map.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function expensesByGroup(
  state: FinanceState,
  year: number,
  month: number,
): { group: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const e of state.expenses) {
    if (!isSameMonth(e.date, year, month)) continue;
    const cat = state.categories.find((c) => c.id === e.categoryId);
    const group = cat?.group || "Other";
    map.set(group, (map.get(group) || 0) + e.amount);
  }
  return [...map.entries()]
    .map(([group, amount]) => ({ group, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function getBudget(state: FinanceState, year: number, month: number): Budget | undefined {
  return state.budgets.find((b) => b.year === year && b.month === month);
}

export function budgetTotal(budget: Budget | undefined): number {
  return budget?.lines.reduce((s, l) => s + l.amount, 0) || 0;
}

export function budgetLineStatus(
  state: FinanceState,
  budget: Budget,
  categoryId: string,
): {
  spent: number;
  budgeted: number;
  remaining: number;
  utilization: number;
  status: "under" | "approaching" | "at" | "over" | "none";
} {
  const line = budget.lines.find((l) => l.categoryId === categoryId);
  const budgeted = line?.amount || 0;
  const spent = state.expenses
    .filter((e) => e.categoryId === categoryId && isSameMonth(e.date, budget.year, budget.month))
    .reduce((s, e) => s + e.amount, 0);
  const remaining = budgeted - spent;
  const utilization = budgeted > 0 ? (spent / budgeted) * 100 : 0;
  let status: "under" | "approaching" | "at" | "over" | "none" = "none";
  if (budgeted > 0) {
    if (spent > budgeted) status = "over";
    else if (spent >= budgeted * 0.99) status = "at";
    else if (spent >= budgeted * (state.preferences.warningThreshold / 100)) status = "approaching";
    else status = "under";
  }
  return { spent, budgeted, remaining, utilization, status };
}

import { billStatus } from "./bill-status";
export { billStatus };
export function upcomingBills(state: FinanceState, withinDays = 30): Bill[] {
  const today = todayISO();
  const limit = addDays(today, withinDays);
  return state.bills
    .filter((b) => {
      const st = billStatus(b);
      return st !== "paid" && st !== "skipped";
    })
    .filter((b) => b.dueDate >= today && b.dueDate <= limit)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function overdueBills(state: FinanceState): Bill[] {
  return state.bills
    .filter((b) => billStatus(b) === "overdue")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function totalDebt(state: FinanceState): number {
  return state.debts.reduce((s, d) => s + d.currentBalance, 0);
}

export function totalDebtMinPayments(state: FinanceState): number {
  return state.debts.reduce((s, d) => s + d.minimumPayment, 0);
}

export function totalSavings(state: FinanceState): number {
  return state.goals.reduce((s, g) => s + g.heldAmount, 0);
}

export function savingsRate(state: FinanceState): number {
  const { year, month } = currentYearMonth();
  const inc = monthIncome(state, year, month).received;
  const exp = monthExpenses(state, year, month);
  if (inc <= 0) return 0;
  return Math.max(0, ((inc - exp) / inc) * 100);
}

export function debtToIncome(state: FinanceState): number {
  const { year, month } = currentYearMonth();
  const inc = monthIncome(state, year, month).received;
  if (inc <= 0) return 0;
  return (totalDebtMinPayments(state) / inc) * 100;
}

export function essentialMonthlyExpenses(state: FinanceState): number {
  const { year, month } = currentYearMonth();
  return state.expenses
    .filter((e) => isSameMonth(e.date, year, month) && e.essential)
    .reduce((s, e) => s + e.amount, 0);
}

export function emergencyFundCoverage(state: FinanceState): number {
  const essential = essentialMonthlyExpenses(state);
  if (essential <= 0) return 0;
  // Use emergency fund goal held amount, or savings
  const ef = state.goals.find((g) => g.name.toLowerCase().includes("emergency"));
  const fund = ef ? ef.heldAmount : totalSavings(state);
  return fund / essential;
}

export function budgetUtilization(state: FinanceState): number {
  const { year, month } = currentYearMonth();
  const budget = getBudget(state, year, month);
  if (!budget) return 0;
  const total = budgetTotal(budget);
  const spent = state.expenses
    .filter(
      (e) =>
        isSameMonth(e.date, year, month) && budget.lines.some((l) => l.categoryId === e.categoryId),
    )
    .reduce((s, e) => s + e.amount, 0);
  return total > 0 ? (spent / total) * 100 : 0;
}

export function incomeAverages(state: FinanceState, months: number): number {
  const { year, month } = currentYearMonth();
  let total = 0;
  let count = 0;
  for (let i = 0; i < months; i++) {
    const d = new Date(year, month - i, 1);
    const inc = monthIncome(state, d.getFullYear(), d.getMonth()).received;
    total += inc;
    count++;
  }
  return count > 0 ? total / count : 0;
}

// Cash flow forecast
export interface ForecastDay {
  date: string;
  inflow: number;
  outflow: number;
  balance: number;
}

export function cashFlowForecast(state: FinanceState, days: number): ForecastDay[] {
  const start = availableCash(state);
  const today = todayISO();
  const result: ForecastDay[] = [];
  let balance = start;

  // Build a map of dated events
  const inflows: { date: string; amount: number }[] = [];
  const outflows: { date: string; amount: number }[] = [];

  // Expected income
  for (const i of state.income) {
    if (i.status === "expected") {
      inflows.push({
        date: i.expectedDate,
        amount: i.grossAmount - i.taxesWithheld - i.otherDeductions,
      });
    }
  }

  // Upcoming bills (derived status excludes paid/skipped even if stale)
  for (const b of state.bills) {
    const st = billStatus(b);
    if (st === "paid" || st === "skipped") continue;
    outflows.push({ date: b.dueDate, amount: b.amountDue });
    // recurring future occurrences within window
    if (b.frequency === "monthly") {
      let d = addMonths(b.dueDate, 1);
      while (daysBetween(today, d) < days) {
        outflows.push({ date: d, amount: b.amountDue });
        d = addMonths(d, 1);
      }
    }
  }

  // Debt minimum payments
  for (const d of state.debts) {
    if (d.currentBalance <= 0) continue;
    outflows.push({ date: d.dueDate, amount: d.minimumPayment });
    let next = addMonths(d.dueDate, 1);
    while (daysBetween(today, next) < days) {
      outflows.push({ date: next, amount: d.minimumPayment });
      next = addMonths(next, 1);
    }
  }

  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const inflow = inflows.filter((x) => x.date === date).reduce((s, x) => s + x.amount, 0);
    const outflow = outflows.filter((x) => x.date === date).reduce((s, x) => s + x.amount, 0);
    balance += inflow - outflow;
    result.push({ date, inflow, outflow, balance });
  }
  return result;
}

export function lowestProjectedCash(
  state: FinanceState,
  days: number,
): { amount: number; date: string | null } {
  const forecast = cashFlowForecast(state, days);
  let lowest = Infinity;
  let date: string | null = null;
  for (const d of forecast) {
    if (d.balance < lowest) {
      lowest = d.balance;
      date = d.date;
    }
  }
  return { amount: lowest === Infinity ? availableCash(state) : lowest, date };
}

// Debt payoff simulation
export interface PayoffResult {
  months: number;
  totalInterest: number;
  payoffDate: string;
  perDebt: { id: string; name: string; months: number; totalInterest: number; balance: number }[];
}

export function simulatePayoff(
  state: FinanceState,
  extraPayment: number,
  strategy: "snowball" | "avalanche" | "custom" = "avalanche",
  customOrder?: string[],
): PayoffResult {
  const debts = state.debts.map((d) => ({ ...d }));
  if (debts.length === 0)
    return { months: 0, totalInterest: 0, payoffDate: todayISO(), perDebt: [] };

  let totalInterest = 0;
  let months = 0;
  const today = todayISO();
  const perDebt = debts.map((d) => ({
    id: d.id,
    name: d.nickname,
    months: 0,
    totalInterest: 0,
    balance: d.currentBalance,
  }));

  while (debts.some((d) => d.currentBalance > 0) && months < 600) {
    months++;
    // Apply interest
    for (const d of debts) {
      if (d.currentBalance <= 0) continue;
      const interest = Math.round(d.currentBalance * (d.apr / 100 / 12));
      d.currentBalance += interest;
      totalInterest += interest;
      const pd = perDebt.find((p) => p.id === d.id);
      if (pd) pd.totalInterest += interest;
    }
    // Determine order
    let order = [...debts];
    if (strategy === "snowball") order.sort((a, b) => a.currentBalance - b.currentBalance);
    else if (strategy === "avalanche") order.sort((a, b) => b.apr - a.apr);
    else if (customOrder)
      order.sort((a, b) => customOrder.indexOf(a.id) - customOrder.indexOf(b.id));
    order = order.filter((d) => d.currentBalance > 0);

    // Pay minimums
    let remainingExtra = extraPayment;
    for (const d of order) {
      const minPay = Math.min(d.minimumPayment, d.currentBalance);
      d.currentBalance -= minPay;
      if (d.currentBalance <= 0) {
        const pd = perDebt.find((p) => p.id === d.id);
        if (pd && pd.months === 0) pd.months = months;
      }
    }
    // Apply extra to first in order
    for (const d of order) {
      if (remainingExtra <= 0) break;
      if (d.currentBalance <= 0) continue;
      const applied = Math.min(remainingExtra, d.currentBalance);
      d.currentBalance -= applied;
      remainingExtra -= applied;
      if (d.currentBalance <= 0) {
        const pd = perDebt.find((p) => p.id === d.id);
        if (pd && pd.months === 0) pd.months = months;
      }
    }
  }
  // Fill months for debts that finished
  for (const pd of perDebt) {
    if (pd.months === 0) pd.months = months;
    pd.balance = 0;
  }
  const payoffDate = addMonths(today, months);
  return { months, totalInterest, payoffDate, perDebt };
}

// Tax calculations
export function taxData(state: FinanceState, year: number) {
  const ytdGross = state.income
    .filter((i) => new Date((i.actualDate || i.expectedDate) + "T00:00:00").getFullYear() === year)
    .reduce((s, i) => s + i.grossAmount, 0);
  // Self-employment / 1099 income (freelance, contract, commissions, business)
  const seCategories = [
    "Freelance Income",
    "Contract/1099 Income",
    "Insurance Commissions",
    "Renewal Commissions",
    "Business Distributions",
    "Bonuses",
  ];
  const seGross = state.income
    .filter(
      (i) =>
        seCategories.includes(i.category) &&
        new Date((i.actualDate || i.expectedDate) + "T00:00:00").getFullYear() === year,
    )
    .reduce((s, i) => s + i.grossAmount, 0);
  const seTaxWithheld = state.income
    .filter(
      (i) =>
        seCategories.includes(i.category) &&
        new Date((i.actualDate || i.expectedDate) + "T00:00:00").getFullYear() === year,
    )
    .reduce((s, i) => s + i.taxesWithheld, 0);
  const reserveTarget = Math.round(
    seGross * (state.preferences.taxReservePercent / 100) +
      seGross * (state.preferences.stateTaxReservePercent / 100),
  );
  const paymentsMade = state.taxPayments
    .filter((t) => t.year === year)
    .reduce((s, t) => s + t.amount, 0);
  const remaining = Math.max(0, reserveTarget - paymentsMade);
  return {
    ytdGross,
    seGross,
    seTaxWithheld,
    netSe: seGross - seTaxWithheld,
    reserveTarget,
    paymentsMade,
    remaining,
  };
}

// Insights engine
export interface Insight {
  id: string;
  category: string;
  severity: "info" | "warning" | "positive" | "critical";
  title: string;
  detail: string;
}

export function generateInsights(state: FinanceState): Insight[] {
  const insights: Insight[] = [];
  const { year, month } = currentYearMonth();
  const today = todayISO();

  // Bills due within 7 days (derived status, not stale stored status)
  const dueSoon = state.bills.filter((b) => {
    const st = billStatus(b);
    if (st === "paid" || st === "skipped") return false;
    const diff = daysBetween(today, b.dueDate);
    return diff >= 0 && diff <= 7;
  });
  if (dueSoon.length > 0) {
    const total = dueSoon.reduce((s, b) => s + b.amountDue, 0);
    insights.push({
      id: "bills-7",
      category: "Upcoming Obligations",
      severity: "warning",
      title: `${dueSoon.length} bills due within 7 days`,
      detail: `You have ${dueSoon.map((b) => b.name).join(", ")} totaling a scheduled outflow coming due soon. Plan your cash accordingly.`,
    });
    void total;
  }

  // Overdue bills
  const overdue = overdueBills(state);
  if (overdue.length > 0) {
    insights.push({
      id: "overdue",
      category: "Upcoming Obligations",
      severity: "critical",
      title: `${overdue.length} overdue bill${overdue.length > 1 ? "s" : ""}`,
      detail: `${overdue.map((b) => b.name).join(", ")} ${overdue.length > 1 ? "are" : "is"} overdue. Pay promptly to avoid late fees.`,
    });
  }

  // Spending vs last month
  const lastMonthDate = new Date(year, month - 1, 1);
  const thisExp = monthExpenses(state, year, month);
  const lastExp = monthExpenses(state, lastMonthDate.getFullYear(), lastMonthDate.getMonth());
  if (lastExp > 0 && thisExp > 0) {
    const diff = ((thisExp - lastExp) / lastExp) * 100;
    if (Math.abs(diff) > 5) {
      // Find biggest category change
      const thisCats = expensesByCategory(state, year, month);
      const lastCats = expensesByCategory(
        state,
        lastMonthDate.getFullYear(),
        lastMonthDate.getMonth(),
      );
      let biggestChange = "";
      let biggestPct = 0;
      for (const tc of thisCats) {
        const lc = lastCats.find((c) => c.categoryId === tc.categoryId);
        const prev = lc?.amount || 0;
        if (prev > 0) {
          const p = ((tc.amount - prev) / prev) * 100;
          if (Math.abs(p) > Math.abs(biggestPct)) {
            biggestPct = p;
            biggestChange =
              state.categories.find((c) => c.id === tc.categoryId)?.name || tc.categoryId;
          }
        }
      }
      insights.push({
        id: "spending-trend",
        category: "Spending Alerts",
        severity: diff > 0 ? "warning" : "positive",
        title: `Spending is ${diff > 0 ? "up" : "down"} ${Math.abs(diff).toFixed(0)}% vs last month`,
        detail: biggestChange
          ? `Your ${biggestChange} spending changed the most (${biggestPct > 0 ? "+" : ""}${biggestPct.toFixed(0)}%).`
          : "Review your category breakdown for details.",
      });
    }
  }

  // Budget warnings
  const budget = getBudget(state, year, month);
  if (budget) {
    for (const line of budget.lines) {
      const st = budgetLineStatus(state, budget, line.categoryId);
      if (st.status === "over") {
        const name = state.categories.find((c) => c.id === line.categoryId)?.name || "a category";
        insights.push({
          id: `budget-over-${line.categoryId}`,
          category: "Budget Warnings",
          severity: "critical",
          title: `${name} is over budget`,
          detail: `You've spent ${st.utilization.toFixed(0)}% of the ${name} budget. Consider reducing spending in this category.`,
        });
      } else if (st.status === "approaching") {
        const name = state.categories.find((c) => c.id === line.categoryId)?.name || "a category";
        insights.push({
          id: `budget-near-${line.categoryId}`,
          category: "Budget Warnings",
          severity: "warning",
          title: `${name} is approaching its limit`,
          detail: `You've used ${st.utilization.toFixed(0)}% of the ${name} budget this month.`,
        });
      }
    }
  }

  // Cash flow risk
  const lowest = lowestProjectedCash(state, 30);
  if (lowest.amount < state.preferences.cashBufferTarget && lowest.date) {
    insights.push({
      id: "cash-risk",
      category: "Cash Flow Risks",
      severity: lowest.amount < 0 ? "critical" : "warning",
      title: `Projected cash may fall to a low point around ${new Date(lowest.date + "T00:00:00").toLocaleDateString()}`,
      detail:
        lowest.amount < 0
          ? "Your forecast shows a potential shortfall. Consider delaying discretionary spending or scheduling income earlier."
          : "Your 30-day forecast dips close to your cash buffer target. Keep an eye on upcoming bills.",
    });
  }

  // Emergency fund
  const ef = emergencyFundCoverage(state);
  insights.push({
    id: "emergency-fund",
    category: "Savings Opportunities",
    severity: ef >= 3 ? "positive" : "warning",
    title: `Emergency savings cover ~${ef.toFixed(1)} months of essential expenses`,
    detail:
      ef >= 3
        ? "Great — you've met the recommended 3-month minimum."
        : `You're below the recommended 3-month target. Aim to save toward ${Math.ceil(3 * essentialMonthlyExpenses(state)) / 100} to cover 3 months.`,
  });

  // Debt opportunity
  if (state.debts.length > 0) {
    const highApr = [...state.debts].sort((a, b) => b.apr - a.apr)[0];
    if (highApr && highApr.apr >= 15) {
      insights.push({
        id: "debt-opp",
        category: "Debt Reduction Opportunities",
        severity: "info",
        title: `Focus extra payments on ${highApr.nickname} (${highApr.apr}% APR)`,
        detail:
          "Using the avalanche method on your highest-interest debt saves the most interest over time.",
      });
    }
  }

  // Subscription review
  const subs = state.bills.filter(
    (b) =>
      b.frequency === "monthly" &&
      b.amountDue < 5000 &&
      (b.name.toLowerCase().includes("netflix") ||
        b.name.toLowerCase().includes("gym") ||
        b.name.toLowerCase().includes("spotify") ||
        b.categoryId === "cat-subscriptions"),
  );
  if (subs.length >= 3) {
    const annual = subs.reduce((s, b) => s + b.amountDue * 12, 0);
    insights.push({
      id: "subs",
      category: "Subscription Reviews",
      severity: "info",
      title: `You have ${subs.length} recurring subscriptions (~$${(annual / 100).toFixed(0)}/year)`,
      detail: "Review whether you actively use all of them. Cutting one frees up cash every month.",
    });
  }

  // Savings opportunity — discretionary
  const discExp = state.expenses
    .filter((e) => isSameMonth(e.date, year, month) && !e.essential)
    .reduce((s, e) => s + e.amount, 0);
  if (discExp > 20000) {
    insights.push({
      id: "disc-save",
      category: "Savings Opportunities",
      severity: "info",
      title: `Reducing discretionary spending by $150/mo could free up $1,800/year`,
      detail: `You've spent $${(discExp / 100).toFixed(0)} on non-essentials this month. Small cuts compound quickly.`,
    });
  }

  return insights;
}

// Calendar events
export interface CalEvent {
  id: string;
  date: string;
  title: string;
  type: "income" | "bill" | "debt" | "savings" | "tax" | "goal";
  amount: number;
  refId: string;
}

export function calendarEvents(state: FinanceState, year: number, month: number): CalEvent[] {
  const events: CalEvent[] = [];
  const start = new Date(year, month, 1).toISOString().slice(0, 10);
  const end = addMonths(start, 1);

  for (const i of state.income) {
    const d = i.actualDate || i.expectedDate;
    if (d >= start && d < end) {
      events.push({
        id: `inc-${i.id}`,
        date: d,
        title: i.source,
        type: "income",
        amount: i.grossAmount - i.taxesWithheld - i.otherDeductions,
        refId: i.id,
      });
    }
  }
  for (const b of state.bills) {
    if (b.dueDate >= start && b.dueDate < end) {
      events.push({
        id: `bill-${b.id}-${b.dueDate}`,
        date: b.dueDate,
        title: b.name,
        type: "bill",
        amount: b.amountDue,
        refId: b.id,
      });
    }
  }
  for (const d of state.debts) {
    if (d.dueDate >= start && d.dueDate < end && d.currentBalance > 0) {
      events.push({
        id: `debt-${d.id}-${d.dueDate}`,
        date: d.dueDate,
        title: d.nickname,
        type: "debt",
        amount: d.minimumPayment,
        refId: d.id,
      });
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date));
}

// Annual summary
export function annualSummary(state: FinanceState, year: number) {
  let totalIncome = 0;
  let totalSpending = 0;
  const monthlyIncome: number[] = new Array(12).fill(0);
  const monthlySpending: number[] = new Array(12).fill(0);
  const catTotals = new Map<string, number>();

  for (const i of state.income) {
    const d = new Date((i.actualDate || i.expectedDate) + "T00:00:00");
    if (d.getFullYear() === year) {
      const net = i.grossAmount - i.taxesWithheld - i.otherDeductions;
      totalIncome += net;
      monthlyIncome[d.getMonth()] = (monthlyIncome[d.getMonth()] ?? 0) + net;
    }
  }
  for (const e of state.expenses) {
    const d = new Date(e.date + "T00:00:00");
    if (d.getFullYear() === year) {
      totalSpending += e.amount;
      monthlySpending[d.getMonth()] = (monthlySpending[d.getMonth()] ?? 0) + e.amount;
      catTotals.set(e.categoryId, (catTotals.get(e.categoryId) || 0) + e.amount);
    }
  }
  const netCashFlow = totalIncome - totalSpending;
  const topCats = [...catTotals.entries()]
    .map(([id, amt]) => ({
      name: state.categories.find((c) => c.id === id)?.name || id,
      amount: amt,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);
  const maxIncome = Math.max(...monthlyIncome, 0);
  const highestMonth = maxIncome > 0 ? monthlyIncome.indexOf(maxIncome) : -1;
  const positiveMonths = monthlyIncome.filter((m) => m > 0);
  const minIncome = positiveMonths.length ? Math.min(...positiveMonths) : 0;
  const lowestMonth = minIncome > 0 ? monthlyIncome.indexOf(minIncome) : -1;

  // Debt reduction this year
  const debtReduction = state.debtPayments
    .filter((p) => new Date(p.date + "T00:00:00").getFullYear() === year)
    .reduce((s, p) => s + p.principal, 0);
  const savingsContrib = state.savingsContributions
    .filter((c) => new Date(c.date + "T00:00:00").getFullYear() === year)
    .reduce((s, c) => s + c.amount, 0);

  return {
    totalIncome,
    totalSpending,
    netCashFlow,
    debtReduction,
    savingsContrib,
    monthlyIncome,
    monthlySpending,
    topCats,
    highestMonth,
    lowestMonth,
  };
}
