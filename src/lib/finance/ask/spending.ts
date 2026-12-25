// Spending / cash-flow answers for the "Ask My Money" engine.

import type { FinanceState } from "../types";
import { money } from "../money";
import {
  availableCash,
  budgetTotal,
  currentYearMonth,
  emergencyFundCoverage,
  monthExpenses,
  monthIncome,
  netWorth,
  savingsRate,
  totalDebt,
  totalDebtMinPayments,
} from "../selectors";
import {
  expensesIn,
  incomeIn,
  pct,
  resolvePeriod,
  sumByCategory,
  type AskAnswer,
  type AskFigure,
  type FigureTone,
  type Period,
} from "./context";

/** Threshold-based advisory bullets shared by several answers. */
export function adviceFromHealth(state: FinanceState): string[] {
  const out: string[] = [];
  const rate = savingsRate(state);
  if (rate >= 20) out.push(`Savings rate is ${rate.toFixed(0)}% — that beats the 20% target.`);
  else if (rate > 0)
    out.push(
      `Savings rate is ${rate.toFixed(0)}%. Trimming 10% off discretionary spending pushes you toward the 20% benchmark.`,
    );
  else out.push("No savings recorded yet this month — spending is at or above income.");

  const coverage = emergencyFundCoverage(state);
  if (coverage < 1)
    out.push("Emergency fund covers less than one month of essentials — build to 3 months.");
  else if (coverage < 3)
    out.push(`Emergency fund covers ${coverage.toFixed(1)} months. Target is 3 months.`);
  else out.push(`Emergency fund covers ${coverage.toFixed(1)} months — a solid cushion.`);

  const { year, month } = currentYearMonth();
  const income = monthIncome(state, year, month).received;
  if (income > 0 && totalDebtMinPayments(state) / income > 0.15)
    out.push(
      `Debt payments take ${pct(totalDebtMinPayments(state), income)} of monthly income — above the 15% comfort line.`,
    );
  return out;
}

export function overview(state: FinanceState): AskAnswer {
  const period = resolvePeriod("this month");
  const income = monthIncome(state, period.year, period.month).received;
  const spent = monthExpenses(state, period.year, period.month);
  const budget = state.budgets.find(
    (b) => b.year === period.year && b.month === period.month && (b.memberId ?? null) === null,
  );
  const budgeted = budgetTotal(budget);
  return {
    title: `Your money in ${period.label}`,
    summary: `You've brought in ${money(income)} and spent ${money(spent)} so far this month, leaving ${money(income - spent)} of net cash flow.`,
    figures: [
      { label: "Income received", value: money(income), tone: "positive" },
      { label: "Spending", value: money(spent), tone: "warning" },
      {
        label: "Net cash flow",
        value: money(income - spent),
        tone: income - spent >= 0 ? "positive" : "negative",
      },
      { label: "Cash available", value: money(availableCash(state)) },
      { label: "Total debt", value: money(totalDebt(state)), tone: "negative" },
      { label: "Net worth", value: money(netWorth(state)) },
      ...(budgeted > 0
        ? [
            {
              label: "Budget left",
              value: money(budgeted - spent),
              tone: (budgeted - spent >= 0 ? "positive" : "negative") as FigureTone,
            },
          ]
        : []),
    ],
    points: adviceFromHealth(state),
    followUps: [
      "Where did my money go this month?",
      "Am I over budget?",
      "How much do I owe on debts?",
      "What bills are due in the next 30 days?",
    ],
  };
}

export function answerTopSpending(state: FinanceState, period: Period): AskAnswer {
  const byCategory = sumByCategory(state, period);
  const total = byCategory.reduce((s, c) => s + c.amount, 0);
  const topExpenses = expensesIn(state, period)
    .slice()
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);
  const top = byCategory[0];
  return {
    title: top ? `${top.name} took the biggest bite in ${period.label}` : "No spending found",
    summary: top
      ? `You spent ${money(total)} across ${byCategory.length} categories, and ${top.name} alone was ${money(top.amount)} (${pct(top.amount, total)}).`
      : `No expenses are recorded for ${period.label}.`,
    figures: [
      { label: "Total spent", value: money(total) },
      ...byCategory.slice(0, 5).map((c) => ({
        label: c.name,
        value: `${money(c.amount)} · ${pct(c.amount, total)}`,
      })),
    ],
    points: [
      ...(top
        ? [
            `${top.name} is your largest category — a 10% cut there saves ${money(Math.round(top.amount * 0.1))}.`,
          ]
        : []),
      ...topExpenses.map(
        (e) =>
          `Largest single charge: ${e.name}${e.merchant ? ` at ${e.merchant}` : ""} — ${money(e.amount)}.`,
      ),
      "Compare each category against its budget envelope to see which one is stretched.",
    ],
    followUps: top
      ? [
          `How much did I spend on ${top.name.toLowerCase()}?`,
          "Am I over budget?",
          "How did last month compare?",
        ]
      : ["How much did I spend this month?"],
  };
}

export function answerCategorySpend(state: FinanceState, period: Period, name: string): AskAnswer {
  const cat = state.categories.find((c) => c.name === name);
  const rows = expensesIn(state, period).filter((e) => e.categoryId === cat?.id);
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const avg = Math.round(total / Math.max(1, period.months));
  const budgetLine = state.budgets
    .find(
      (b) => b.year === period.year && b.month === period.month && (b.memberId ?? null) === null,
    )
    ?.lines.find((l) => l.categoryId === cat?.id);
  const over = budgetLine ? total > budgetLine.amount : false;
  return {
    title: `${name}: ${money(total)} in ${period.label}`,
    summary: rows.length
      ? `${rows.length} transaction${rows.length === 1 ? "" : "s"} averaging ${money(Math.round(total / rows.length))} each (${money(avg)}/month).`
      : `No ${name.toLowerCase()} spending recorded in ${period.label}.`,
    figures: [
      { label: "Total", value: money(total) },
      { label: "Transactions", value: String(rows.length) },
      { label: "Average per month", value: money(avg) },
      ...(budgetLine
        ? [
            {
              label: "Budgeted",
              value: money(budgetLine.amount),
              tone: (over ? "negative" : "positive") as FigureTone,
            },
            {
              label: over ? "Over budget" : "Budget left",
              value: money(Math.abs(budgetLine.amount - total)),
              tone: (over ? "negative" : "positive") as FigureTone,
            },
          ]
        : []),
      ...rows
        .slice()
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 4)
        .map((e) => ({
          label: `${e.name}${e.merchant ? ` · ${e.merchant}` : ""}`,
          value: money(e.amount),
        })),
    ],
    points: [
      over && budgetLine
        ? `You're ${money(total - budgetLine.amount)} over the ${name.toLowerCase()} envelope — shift money from a discretionary line or pause spending here.`
        : `You have ${money(Math.max(0, (budgetLine?.amount ?? 0) - total))} left in this envelope.`,
      rows.length > 0
        ? "Recurring charges hide in here — check for subscriptions you no longer use."
        : "Nothing here yet — log purchases as they happen so the ledger stays accurate.",
      `A monthly cap on ${name.toLowerCase()} makes overspending visible before month end.`,
    ],
    followUps: ["Where did my money go this month?", "Am I over budget?"],
  };
}

export function answerTotalSpend(state: FinanceState, period: Period): AskAnswer {
  const rows = expensesIn(state, period);
  const total = rows.reduce((s, e) => s + e.amount, 0);
  const income = incomeIn(state, period)
    .filter((i) => i.status === "received")
    .reduce((s, i) => s + (i.grossAmount - i.taxesWithheld - i.otherDeductions), 0);
  const prevMonth = new Date(period.year, period.month - 1, 1);
  const prev = monthExpenses(state, prevMonth.getFullYear(), prevMonth.getMonth());
  const change = prev > 0 ? ((total - prev) / prev) * 100 : 0;
  const essential = rows.filter((e) => e.essential).reduce((s, e) => s + e.amount, 0);
  return {
    title: `${money(total)} spent in ${period.label}`,
    summary: rows.length
      ? `${rows.length} transactions, ${money(Math.round(total / Math.max(1, rows.length)))} average. Essential spending is ${money(essential)} (${pct(essential, total)}).`
      : `No expenses recorded for ${period.label}.`,
    figures: [
      { label: "Total spent", value: money(total) },
      { label: "Transactions", value: String(rows.length) },
      { label: "Essential", value: `${money(essential)} · ${pct(essential, total)}` },
      { label: "Discretionary", value: money(total - essential) },
      ...(prev > 0
        ? [
            {
              label: "Vs. previous month",
              value: `${change >= 0 ? "+" : ""}${change.toFixed(0)}%`,
              tone: (change > 0 ? "warning" : "positive") as FigureTone,
            },
          ]
        : []),
      ...(income > 0
        ? [
            {
              label: "Kept of income",
              value: `${money(income - total)} · ${pct(income - total, income)}`,
              tone: (income - total >= 0 ? "positive" : "negative") as FigureTone,
            },
          ]
        : []),
    ],
    points: adviceFromHealth(state),
    followUps: [
      "Where did my money go this month?",
      "How did last month compare?",
      "What's my savings rate?",
    ],
  };
}

export function answerComparison(state: FinanceState): AskAnswer {
  const { year, month } = currentYearMonth();
  const prev = new Date(year, month - 1, 1);
  const thisSpent = monthExpenses(state, year, month);
  const lastSpent = monthExpenses(state, prev.getFullYear(), prev.getMonth());
  const delta = thisSpent - lastSpent;
  const change = lastSpent > 0 ? (delta / lastSpent) * 100 : 0;
  const rows: AskFigure[] = [
    { label: "This month", value: money(thisSpent) },
    { label: "Last month", value: money(lastSpent) },
    {
      label: "Change",
      value: `${change >= 0 ? "+" : ""}${change.toFixed(0)}%`,
      tone: change > 0 ? "negative" : "positive",
    },
  ];
  return {
    title:
      delta > 0
        ? `Spending is up ${money(delta)} vs last month`
        : `Spending is down ${money(-delta)}`,
    summary: `This month: ${money(thisSpent)}. Last month: ${money(lastSpent)} (${change >= 0 ? "+" : ""}${change.toFixed(0)}%).`,
    figures: rows,
    points: [
      "Month-to-month swings are usually one-off purchases — check your largest expense first.",
      "Compare the same category across both months to spot the real driver.",
      "If the increase is in an essential category, raise the budget instead of fighting it.",
    ],
    followUps: ["Where did my money go this month?", "How much did I spend last month?"],
  };
}
