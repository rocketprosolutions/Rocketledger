// Money-position answers (cash, debt, bills, budget, income, savings) for the
// "Ask My Money" engine.

import type { FinanceState } from "../types";
import { isSameMonth, money } from "../money";
import {
  availableCash,
  budgetTotal,
  currentYearMonth,
  emergencyFundCoverage,
  essentialMonthlyExpenses,
  monthExpenses,
  monthIncome,
  netWorth,
  overdueBills,
  totalAssets,
  totalDebt,
  totalDebtMinPayments,
  totalLiabilities,
  upcomingBills,
  savingsRate,
} from "../selectors";
import { householdMembers, memberSpent, unattributedSpent } from "../household-budget";
import {
  cap,
  incomeIn,
  iso,
  parseAmount,
  pct,
  type AskAnswer,
  type FigureTone,
  type Period,
} from "./context";

export function answerAfford(state: FinanceState, q: string): AskAnswer | null {
  const amount = parseAmount(q);
  if (!amount) return null;
  const now = new Date();
  const horizon = iso(new Date(now.getTime() + 30 * 86_400_000));
  const billsDue = state.bills
    .filter((b) => b.status !== "paid" && b.dueDate <= horizon)
    .reduce((s, b) => s + b.amountDue, 0);
  const buffer = state.preferences.cashBufferTarget ?? 0;
  const cash = availableCash(state);
  const free = cash - billsDue - buffer;
  const ok = free >= amount;
  return {
    title: ok ? `Yes — ${money(amount)} fits` : `Careful — ${money(amount)} is tight`,
    summary: ok
      ? `After bills due in the next 30 days (${money(billsDue)}) and your ${money(buffer)} cash buffer, about ${money(free)} is free — enough for ${money(amount)}.`
      : `After bills due in the next 30 days (${money(billsDue)}) and your ${money(buffer)} buffer, only about ${money(Math.max(0, free))} is free — short by ${money(amount - free)}.`,
    figures: [
      { label: "Cash available", value: money(cash) },
      { label: "Bills next 30 days", value: money(billsDue), tone: "warning" },
      { label: "Cash buffer target", value: money(buffer) },
      {
        label: "Free to spend",
        value: money(free),
        tone: ok ? "positive" : "negative",
      },
      { label: "Purchase", value: money(amount) },
      {
        label: ok ? "Left afterwards" : "Shortfall",
        value: money(Math.abs(free - amount)),
        tone: ok ? "positive" : "negative",
      },
    ],
    points: ok
      ? [
          "Buying this still leaves your cash buffer intact — that's the right way to spend.",
          "If it's a want rather than a need, check the budget category before buying.",
          "Anything over ~1% of monthly income is worth sleeping on for a day.",
        ]
      : [
          "Protect essentials and the buffer first — dipping in is how a purchase becomes a credit-card balance.",
          "Check the Bills page: shifting one due date can free up room quickly.",
          "If it's essential, split the payment across two paychecks.",
        ],
    followUps: [
      "What bills are due in the next 30 days?",
      "What's left in my budget?",
      "How much cash do I have?",
    ],
  };
}

export function answerCash(state: FinanceState): AskAnswer {
  const liquid = state.accounts.filter(
    (a) => a.active && ["checking", "savings", "cash"].includes(a.type),
  );
  return {
    title: `${money(availableCash(state))} available in cash`,
    summary: `Across ${liquid.length} liquid account${liquid.length === 1 ? "" : "s"}. Total assets are ${money(totalAssets(state))} against ${money(totalLiabilities(state))} of liabilities.`,
    figures: [
      ...liquid.map((a) => ({ label: a.name, value: money(a.currentBalance) })),
      { label: "Total cash", value: money(availableCash(state)), tone: "positive" },
      { label: "Assets", value: money(totalAssets(state)) },
      { label: "Liabilities", value: money(totalLiabilities(state)), tone: "negative" },
      { label: "Net worth", value: money(netWorth(state)) },
    ],
    points: [
      "Keep 1–2 months of expenses in checking and park the rest in savings where it earns interest.",
      `Your cash buffer target is ${money(state.preferences.cashBufferTarget ?? 0)} — anything above that can go to goals or debt.`,
      "Update balances after each payday so the running balance stays trustworthy.",
    ],
    followUps: ["What's my net worth?", "How much do I owe on debts?", "What bills are due?"],
  };
}

export function answerNetWorth(state: FinanceState): AskAnswer {
  const assets = state.accounts.filter((a) => a.includeInNetWorth && a.type !== "credit");
  return {
    title: `Net worth: ${money(netWorth(state))}`,
    summary: `${money(totalAssets(state))} in assets minus ${money(totalLiabilities(state))} in liabilities (including ${money(totalDebt(state))} of tracked debt).`,
    figures: [
      { label: "Assets", value: money(totalAssets(state)), tone: "positive" },
      { label: "Liabilities", value: money(totalLiabilities(state)), tone: "negative" },
      { label: "Net worth", value: money(netWorth(state)) },
      ...assets
        .slice()
        .sort((a, b) => b.currentBalance - a.currentBalance)
        .slice(0, 5)
        .map((a) => ({ label: a.name, value: money(a.currentBalance) })),
    ],
    points: [
      "Net worth moves with debt payoff as much as with saving — both count.",
      "Aim to grow net worth every quarter; small consistent contributions compound.",
      "Only include assets you update regularly (house, retirement, brokerage).",
    ],
    followUps: [
      "How much do I owe on debts?",
      "How much cash do I have?",
      "What's my savings rate?",
    ],
  };
}

export function answerDebt(state: FinanceState): AskAnswer {
  const debts = state.debts.slice().sort((a, b) => b.apr - a.apr);
  const top = debts[0];
  const label = (d: NonNullable<typeof top>) => d.nickname || d.creditor || "Debt";
  return {
    title: `${money(totalDebt(state))} of debt across ${debts.length} account${debts.length === 1 ? "" : "s"}`,
    summary: debts.length
      ? `Minimum payments total ${money(totalDebtMinPayments(state))}/month. Highest rate: ${top ? label(top) : "—"} at ${top?.apr ?? 0}%.`
      : "No debts are tracked — nothing to pay off.",
    figures: [
      { label: "Total balance", value: money(totalDebt(state)), tone: "negative" },
      { label: "Minimum payments", value: `${money(totalDebtMinPayments(state))}/mo` },
      ...debts.slice(0, 5).map((d) => ({
        label: `${label(d)} · ${d.apr}%`,
        value: money(d.currentBalance),
      })),
    ],
    points: [
      debts.length
        ? `Attack ${top ? label(top) : "the highest-rate debt"} first — the avalanche method saves the most interest.`
        : "No debt is a great position: send what you'd have paid toward goals.",
      "Always cover minimums on every account to protect your credit score.",
      `Every extra ${money(10000)}/month toward the top rate shortens the payoff materially.`,
    ],
    followUps: ["How much cash do I have?", "What bills are due?", "What's left in my budget?"],
  };
}

export function answerBills(state: FinanceState): AskAnswer {
  const overdue = overdueBills(state);
  const upcoming = upcomingBills(state, 30);
  const upcomingTotal = upcoming.reduce((s, b) => s + b.amountDue, 0);
  return {
    title: overdue.length
      ? `${overdue.length} overdue bill${overdue.length === 1 ? "" : "s"} need attention`
      : `${money(upcomingTotal)} of bills due in 30 days`,
    summary: `${upcoming.length} upcoming bill${upcoming.length === 1 ? "" : "s"} totalling ${money(upcomingTotal)}${overdue.length ? `, plus ${overdue.length} already overdue` : ""}.`,
    figures: [
      { label: "Due in 30 days", value: money(upcomingTotal), tone: "warning" },
      {
        label: "Overdue",
        value: String(overdue.length),
        tone: overdue.length ? "negative" : "positive",
      },
      ...overdue
        .slice(0, 3)
        .map((b) => ({ label: `Overdue: ${b.name}`, value: money(b.amountDue) })),
      ...upcoming
        .slice(0, 5)
        .map((b) => ({ label: `${b.name} · ${b.dueDate}`, value: money(b.amountDue) })),
    ],
    points: [
      overdue.length
        ? "Clear overdue bills first — late fees are the most expensive money you can pay."
        : "Nothing is overdue. Confirm bills in the ledger on the due date to keep it that way.",
      upcomingTotal > availableCash(state) / 2
        ? "Upcoming bills are a big share of your cash — hold off discretionary spending."
        : "Upcoming bills fit comfortably inside your current cash.",
      "Autopay bills still need confirming in the ledger so your running balance stays right.",
    ],
    followUps: [
      "How much cash do I have?",
      "What's left in my budget?",
      "How much do I owe on debts?",
    ],
  };
}

export function answerBudget(state: FinanceState): AskAnswer {
  const { year, month } = currentYearMonth();
  const budget = state.budgets.find(
    (b) => b.year === year && b.month === month && (b.memberId ?? null) === null,
  );
  const spent = monthExpenses(state, year, month);
  if (!budget) {
    return {
      title: "No budget set for this month",
      summary: `You've spent ${money(spent)} this month without a budget, so there's nothing to measure against yet.`,
      figures: [
        { label: "Spent this month", value: money(spent) },
        { label: "Income", value: money(monthIncome(state, year, month).received) },
      ],
      points: [
        "A zero-based budget gives every dollar a job before you spend it.",
        "Start with your three biggest categories and add the rest next month.",
      ],
      followUps: ["Where did my money go this month?", "What's my savings rate?"],
    };
  }
  const total = budgetTotal(budget);
  const rows = budget.lines
    .map((l) => {
      const cat = state.categories.find((c) => c.id === l.categoryId);
      const used = state.expenses
        .filter((e) => e.categoryId === l.categoryId && isSameMonth(e.date, year, month))
        .reduce((s, e) => s + e.amount, 0);
      return { name: cat?.name ?? "Other", budgeted: l.amount, used, over: used > l.amount };
    })
    .sort((a, b) => b.used - a.used);
  const over = rows.filter((r) => r.over);
  const remaining = total - spent;
  const daysLeft = new Date(year, month + 1, 0).getDate() - new Date().getDate() + 1;
  const perDay = Math.round(Math.max(0, remaining) / Math.max(1, daysLeft));
  return {
    title: over.length
      ? `${over.length} envelope${over.length === 1 ? "" : "s"} over budget`
      : `${money(remaining)} left in the budget`,
    summary: `${money(spent)} spent of ${money(total)} budgeted (${pct(spent, total)}). ${over.length ? `Over in: ${over.map((o) => o.name).join(", ")}.` : "Every envelope is still inside its limit."}`,
    figures: [
      { label: "Budgeted", value: money(total) },
      { label: "Spent", value: money(spent), tone: over.length ? "negative" : "warning" },
      {
        label: "Remaining",
        value: money(remaining),
        tone: remaining >= 0 ? "positive" : "negative",
      },
      { label: "Safe to spend/day", value: money(perDay) },
      ...rows.slice(0, 5).map((r) => ({
        label: r.name,
        value: `${money(r.used)} / ${money(r.budgeted)}`,
        tone: (r.over ? "negative" : "default") as FigureTone,
      })),
    ],
    points: [
      over.length
        ? `Shift ${money(over.reduce((s, o) => s + (o.used - o.budgeted), 0))} from a discretionary line to cover the overspend, or stop spending in ${over[0]?.name}.`
        : "Nothing is over — keep logging expenses so this stays accurate.",
      `With ${daysLeft} day${daysLeft === 1 ? "" : "s"} left, ${money(perDay)}/day keeps you on plan.`,
      "Envelope rollover carries unspent money into next month instead of losing it.",
    ],
    followUps: [
      "Where did my money go this month?",
      "What bills are due?",
      "What's my savings rate?",
    ],
  };
}

export function answerSavings(state: FinanceState): AskAnswer {
  const rate = savingsRate(state);
  const { year, month } = currentYearMonth();
  const income = monthIncome(state, year, month).received;
  const spent = monthExpenses(state, year, month);
  const goals = state.goals;
  return {
    title: `Savings rate: ${rate.toFixed(0)}%`,
    summary: `You kept ${money(income - spent)} of ${money(income)} income this month. Goals hold ${money(goals.reduce((s, g) => s + g.heldAmount, 0))}.`,
    figures: [
      {
        label: "Savings rate",
        value: `${rate.toFixed(0)}%`,
        tone: rate >= 20 ? "positive" : rate >= 10 ? "warning" : "negative",
      },
      { label: "Net kept", value: money(income - spent) },
      { label: "Emergency fund", value: `${emergencyFundCoverage(state).toFixed(1)} months` },
      ...goals.slice(0, 4).map((g) => ({
        label: g.name,
        value: `${money(g.heldAmount)} / ${money(g.targetAmount)}`,
      })),
    ],
    points: [
      rate >= 20
        ? "At 20%+ you're meeting the classic target — direct the excess to retirement."
        : "The 50/30/20 rule says 20% to savings: 50% needs, 30% wants.",
      `Essentials run ${money(essentialMonthlyExpenses(state))}/month; a 3-month fund is ${money(essentialMonthlyExpenses(state) * 3)}.`,
      "Automate the transfer on payday — saving what's left over rarely happens.",
    ],
    followUps: ["Where did my money go this month?", "What's my net worth?"],
  };
}

export function answerIncome(state: FinanceState, period: Period): AskAnswer {
  const rows = incomeIn(state, period);
  const net = (gross: number, tax: number, other: number) => gross - tax - other;
  const received = rows
    .filter((i) => i.status === "received")
    .reduce((s, i) => s + net(i.grossAmount, i.taxesWithheld, i.otherDeductions), 0);
  const expected = rows
    .filter((i) => i.status === "expected")
    .reduce((s, i) => s + net(i.grossAmount, i.taxesWithheld, i.otherDeductions), 0);
  const gross = rows.reduce((s, i) => s + i.grossAmount, 0);
  const tax = rows.reduce((s, i) => s + i.taxesWithheld + i.otherDeductions, 0);
  return {
    title: `${money(received)} received in ${period.label}`,
    summary: rows.length
      ? `Take-home was ${money(received)}${expected ? ` with another ${money(expected)} still expected` : ""}. Gross ${money(gross)} with ${money(tax)} to taxes and deductions.`
      : `No income recorded for ${period.label}.`,
    figures: [
      { label: "Net received", value: money(received), tone: "positive" },
      { label: "Still expected", value: money(expected) },
      { label: "Gross", value: money(gross) },
      { label: "Taxes & deductions", value: money(tax), tone: "warning" },
      { label: "Take-home rate", value: pct(received, gross) },
      ...rows.slice(0, 4).map((i) => ({
        label: i.source,
        value: money(net(i.grossAmount, i.taxesWithheld, i.otherDeductions)),
      })),
    ],
    points: [
      `Keeping ${pct(received, gross)} of gross is normal; raising pre-tax contributions lowers the tax share.`,
      expected > 0
        ? "Expected income isn't spendable yet — plan purchases around received funds."
        : "All recorded income is confirmed received, so your cash picture is accurate.",
      "Irregular income? Average the last three months and budget against that floor.",
    ],
    followUps: ["What's my savings rate?", "Where did my money go this month?"],
  };
}

export function answerHousehold(state: FinanceState): AskAnswer {
  const { year, month } = currentYearMonth();
  const members = householdMembers(state);
  if (!members.length) {
    return {
      title: "No household members yet",
      summary:
        "Add members on the Budget page to give each person their own envelope and spending view.",
      figures: [],
      points: [
        "Member budgets measure each person's spending separately inside the shared account.",
        "Tag expenses with 'Paid by' so the per-member numbers stay accurate.",
      ],
      followUps: ["What's left in my budget?", "Where did my money go this month?"],
    };
  }
  const unassigned = unattributedSpent(state, year, month);
  return {
    title: "Household spending by member",
    summary: members
      .map((m) => `${cap(m.name)} ${money(memberSpent(state, m.id, year, month))}`)
      .join(" · "),
    figures: [
      ...members.map((m) => ({
        label: m.name,
        value: money(memberSpent(state, m.id, year, month)),
      })),
      {
        label: "Unassigned",
        value: money(unassigned),
        tone: unassigned > 0 ? "warning" : "positive",
      },
    ],
    points: [
      unassigned > 0
        ? `${money(unassigned)} of spending isn't attributed to anyone — tag it with 'Paid by' for accurate per-person budgets.`
        : "Every expense is attributed to a member.",
      "Give each member an envelope so overspending is visible before month end.",
    ],
    followUps: ["Am I over budget?", "Where did my money go this month?"],
  };
}
