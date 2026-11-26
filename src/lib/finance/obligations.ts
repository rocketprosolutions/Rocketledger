// Upcoming-obligations timeline — gathers paydays, bills, debt payments, and
// savings contributions due in the next 7 days into a single chronological
// list with a running projected balance after each event. Used on the
// dashboard so the user can see, at a glance, what is coming due and how it
// affects their cash.
import type { FinanceState } from "./types";
import { todayISO, addDays, daysBetween, money, shortDate } from "./money";
import { billStatus } from "./bill-status";
import { availableCash } from "./selectors";

export interface ObligationEvent {
  id: string;
  date: string;
  label: string;
  sub: string;
  amount: number; // positive = inflow, negative = outflow
  type: "income" | "bill" | "debt" | "savings" | "goal";
}

export function upcomingObligations(state: FinanceState, withinDays = 7): ObligationEvent[] {
  const today = todayISO();
  const limit = addDays(today, withinDays);
  const events: ObligationEvent[] = [];

  // Expected (not-yet-received) income due in the window
  for (const inc of state.income) {
    if (inc.status !== "expected") continue;
    if (inc.expectedDate >= today && inc.expectedDate <= limit) {
      events.push({
        id: `income-${inc.id}`,
        date: inc.expectedDate,
        label: inc.source || "Income",
        sub: inc.category,
        amount: inc.grossAmount - inc.taxesWithheld - inc.otherDeductions,
        type: "income",
      });
    }
  }

  // Upcoming bills (not paid/skipped) due in the window
  for (const b of state.bills) {
    const st = billStatus(b);
    if (st === "paid" || st === "skipped") continue;
    if (b.dueDate >= today && b.dueDate <= limit) {
      events.push({
        id: `bill-${b.id}`,
        date: b.dueDate,
        label: b.name,
        sub: b.payee,
        amount: -b.amountDue,
        type: "bill",
      });
    }
  }

  // Debt minimum payments due in the window (only active balances)
  for (const d of state.debts) {
    if (d.currentBalance <= 0) continue;
    if (d.dueDate >= today && d.dueDate <= limit) {
      events.push({
        id: `debt-${d.id}`,
        date: d.dueDate,
        label: d.nickname || d.creditor,
        sub: "Min payment",
        amount: -d.minimumPayment,
        type: "debt",
      });
    }
  }

  // Savings goal scheduled contributions due in the window (by target date)
  for (const g of state.goals) {
    if (g.monthlyContribution <= 0) continue;
    if (g.targetDate >= today && g.targetDate <= limit) {
      events.push({
        id: `goal-${g.id}`,
        date: g.targetDate,
        label: g.name,
        sub: "Savings contribution",
        amount: -g.monthlyContribution,
        type: "savings",
      });
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date));
}

export interface ObligationRow extends ObligationEvent {
  runningBalance: number;
  daysAway: number;
}

export function obligationsWithBalance(
  state: FinanceState,
  withinDays = 7,
): { rows: ObligationRow[]; starting: number } {
  const events = upcomingObligations(state, withinDays);
  const starting = availableCash(state);
  let balance = starting;
  const today = todayISO();
  const rows: ObligationRow[] = events.map((e) => {
    balance += e.amount;
    return { ...e, runningBalance: balance, daysAway: daysBetween(today, e.date) };
  });
  return { rows, starting };
}

export function obligationMoney(n: number): string {
  return money(n);
}

export function obligationDateLabel(d: string): string {
  return shortDate(d);
}
