// Weekly financial summary digest — generates a plain-text weekly recap
// from real stored data: income received, expenses, budget status, and top
// insights. Rendered in-app (Insights page) and formatted so it can be
// copied/emailed. Pure derivation, no invented numbers.
import type { FinanceState } from "./types";
import {
  monthIncome,
  monthExpenses,
  currentYearMonth,
  budgetUtilization,
  upcomingBills,
  overdueBills,
  totalDebt,
  totalSavings,
} from "./selectors";
import { money } from "./money";

export function weeklySummary(state: FinanceState): {
  lines: string[];
  text: string;
} {
  const { year, month } = currentYearMonth();
  const inc = monthIncome(state, year, month).received;
  const exp = monthExpenses(state, year, month);
  const util = budgetUtilization(state);
  const upcoming = upcomingBills(state, 7);
  const overdue = overdueBills(state);

  const lines: string[] = [];
  lines.push("WEEKLY FINANCIAL SUMMARY — RocketLedger");
  lines.push(`Week of ${new Date().toLocaleDateString()}`);
  lines.push("");
  lines.push(`Income received this month: ${money(inc)}`);
  lines.push(`Expenses this month: ${money(exp)}`);
  lines.push(`Net cash flow: ${money(inc - exp)}`);
  lines.push(`Budget utilization: ${util.toFixed(0)}%`);
  lines.push(`Total savings: ${money(totalSavings(state))}`);
  lines.push(`Total debt remaining: ${money(totalDebt(state))}`);
  lines.push("");
  if (upcoming.length) {
    lines.push(
      `Bills due in 7 days: ${upcoming.length} totaling ${money(upcoming.reduce((s, b) => s + b.amountDue, 0))}`,
    );
  } else {
    lines.push("Bills due in 7 days: none");
  }
  if (overdue.length) {
    lines.push(
      `Overdue bills: ${overdue.length} totaling ${money(overdue.reduce((s, b) => s + b.amountDue, 0))}`,
    );
  } else {
    lines.push("Overdue bills: none");
  }
  lines.push("");
  lines.push("Estimates for planning only — not financial advice or guarantees.");

  return { lines, text: lines.join("\n") };
}
