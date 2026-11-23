// Live notification/alert derivation from the current finance state.
// Mirrors the Insights engine but is scoped to actionable, time-sensitive
// alerts (bills due/overdue, budget over, cash shortfalls, goals off-track).

import type { FinanceState } from "./types";
import { billStatus } from "./bill-status";
import { todayISO, daysBetween, money as moneyFmt } from "./money";
import {
  upcomingBills,
  overdueBills,
  budgetLineStatus,
  getBudget,
  currentYearMonth,
  lowestProjectedCash,
  essentialMonthlyExpenses,
  emergencyFundCoverage,
} from "./selectors";
import { breachedSpendingAlerts } from "./spending-alerts";

export type AlertSeverity = "info" | "warning" | "critical" | "positive";

export interface AppAlert {
  id: string;
  category: "Bill" | "Budget" | "Cash Flow" | "Savings" | "Debt";
  severity: AlertSeverity;
  title: string;
  detail: string;
  refType?: "bill" | "budget" | "goal" | "forecast" | undefined;
  refId?: string | undefined;
  amount?: number;
  dueDate?: string | undefined;
}

export function deriveAlerts(state: FinanceState): AppAlert[] {
  const alerts: AppAlert[] = [];
  const today = todayISO();

  // Bills due within 7 days (not paid/skipped)
  const dueSoon7 = state.bills.filter((b) => {
    const st = billStatus(b);
    if (st === "paid" || st === "skipped") return false;
    const diff = daysBetween(today, b.dueDate);
    return diff >= 0 && diff <= 7;
  });
  if (dueSoon7.length > 0) {
    const total = dueSoon7.reduce((s, b) => s + b.amountDue, 0);
    const overdueCount = dueSoon7.filter((b) => billStatus(b) === "overdue").length;
    alerts.push({
      id: "bills-7d",
      category: "Bill",
      severity: overdueCount > 0 ? "critical" : "warning",
      title: `${dueSoon7.length} bill${dueSoon7.length > 1 ? "s" : ""} due within 7 days`,
      detail: `Total due: scheduled outflow within the next week${
        overdueCount > 0 ? ` — ${overdueCount} overdue.` : "."
      } Review and schedule payments.`,
      refType: "bill",
      amount: total,
    });
  }

  // Overdue bills (individual)
  const overdue = overdueBills(state);
  for (const b of overdue.slice(0, 5)) {
    alerts.push({
      id: `overdue-${b.id}`,
      category: "Bill",
      severity: "critical",
      title: `${b.name} is overdue`,
      detail: `Past due since ${b.dueDate}. Pay promptly to avoid late fees.`,
      refType: "bill",
      refId: b.id,
      amount: b.amountDue,
      dueDate: b.dueDate,
    });
  }

  // Bills due today
  const dueTodayBills = state.bills.filter((b) => {
    const st = billStatus(b);
    return st !== "paid" && st !== "skipped" && daysBetween(today, b.dueDate) === 0;
  });
  if (dueTodayBills.length > 0) {
    const total = dueTodayBills.reduce((s, b) => s + b.amountDue, 0);
    alerts.push({
      id: "bills-today",
      category: "Bill",
      severity: "warning",
      title: `${dueTodayBills.length} bill${dueTodayBills.length > 1 ? "s" : ""} due today`,
      detail: `Total due today. Mark them paid to keep your ledger accurate.`,
      refType: "bill",
      amount: total,
    });
  }

  // Budget over limit this month
  const { year, month } = currentYearMonth();
  const budget = getBudget(state, year, month);
  if (budget) {
    const overLines = budget.lines
      .map((l) => ({ l, st: budgetLineStatus(state, budget, l.categoryId) }))
      .filter((x) => x.st.status === "over");
    for (const { l, st } of overLines) {
      const name = state.categories.find((c) => c.id === l.categoryId)?.name || l.categoryId;
      alerts.push({
        id: `budget-over-${l.categoryId}`,
        category: "Budget",
        severity: "critical",
        title: `${name} is over budget`,
        detail: `Spent ${st.utilization.toFixed(0)}% of the monthly ${name} budget (over by ${Math.abs(st.remaining)}).`,
        refType: "budget",
        refId: l.categoryId,
        amount: st.spent,
      });
    }
  }

  // Per-category spending alerts (independent of budgets)
  const breached = breachedSpendingAlerts(state);
  for (const b of breached) {
    if (b.over > 0) {
      alerts.push({
        id: `spend-alert-${b.categoryId}`,
        category: "Budget",
        severity: "critical",
        title: `${b.categoryName} spending alert`,
        detail: `Spent ${moneyFmt(b.spent)} of your ${moneyFmt(b.limit)} monthly cap — over by ${moneyFmt(b.over)}.`,
        refType: "budget",
        refId: b.categoryId,
        amount: b.spent,
      });
    } else if (b.pct >= 80) {
      alerts.push({
        id: `spend-alert-${b.categoryId}`,
        category: "Budget",
        severity: "warning",
        title: `${b.categoryName} nearing spending limit`,
        detail: `Spent ${b.pct.toFixed(0)}% of your ${moneyFmt(b.limit)} monthly cap.`,
        refType: "budget",
        refId: b.categoryId,
        amount: b.spent,
      });
    }
  }

  // Cash flow shortfall risk (next 30 days)
  const lowest = lowestProjectedCash(state, 30);
  if (lowest.amount < state.preferences.cashBufferTarget) {
    alerts.push({
      id: "cash-shortfall",
      category: "Cash Flow",
      severity: lowest.amount < 0 ? "critical" : "warning",
      title:
        lowest.amount < 0
          ? "Projected cash shortfall within 30 days"
          : "Projected cash dips below your buffer",
      detail: lowest.date
        ? `Lowest projected balance around ${lowest.date}. Consider delaying discretionary spending or scheduling income earlier.`
        : "Review upcoming bills against available cash.",
      refType: "forecast",
      amount: lowest.amount,
      dueDate: lowest.date || undefined,
    });
  }

  // Savings goals off-track (behind pace for target date)
  for (const g of state.goals) {
    if (g.targetAmount <= 0) continue;
    const monthsLeft = Math.max(1, Math.ceil(daysBetween(today, g.targetDate) / 30));
    const expectedHeld = Math.min(
      g.targetAmount,
      g.currentAmount + g.monthlyContribution * Math.max(0, monthsLeft),
    );
    void expectedHeld;
    const neededMonthly = Math.ceil(Math.max(0, g.targetAmount - g.heldAmount) / monthsLeft);
    if (g.heldAmount < g.targetAmount && neededMonthly > g.monthlyContribution * 1.15) {
      alerts.push({
        id: `goal-offtrack-${g.id}`,
        category: "Savings",
        severity: "warning",
        title: `${g.name} goal is behind pace`,
        detail: `To hit ${g.targetDate}, contribute ~${neededMonthly}/mo vs. your planned ${g.monthlyContribution}/mo.`,
        refType: "goal",
        refId: g.id,
      });
    }
  }

  // Emergency fund below target months
  const ef = emergencyFundCoverage(state);
  if (state.preferences.emergencyFundMonths > 0 && ef < state.preferences.emergencyFundMonths) {
    const ess = essentialMonthlyExpenses(state);
    alerts.push({
      id: "ef-below-target",
      category: "Savings",
      severity: ef < 1 ? "critical" : "warning",
      title: `Emergency fund covers ~${ef.toFixed(1)} months`,
      detail: `Below your ${state.preferences.emergencyFundMonths}-month target${
        ess > 0 ? `; target ${state.preferences.emergencyFundMonths * ess} to reach it.` : "."
      }`,
      refType: "goal",
    });
  }

  // Positive: no urgent alerts
  if (alerts.length === 0) {
    alerts.push({
      id: "all-clear",
      category: "Cash Flow",
      severity: "positive",
      title: "You're all caught up",
      detail: "No overdue bills, over-budget categories, or projected shortfalls. Nice work.",
    });
  }

  return alerts;
}

export function alertCount(alerts: AppAlert[]): number {
  return alerts.filter((a) => a.severity !== "positive").length;
}

// Convenience: upcoming bills within N days, used by the bell panel header.
export function upcomingWithin(state: FinanceState, days: number): number {
  return upcomingBills(state, days).length;
}
