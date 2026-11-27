// Advisory & knowledge insights — savings rate, debt-to-income, cash runway,
// net worth, tax reserve, spending concentration, income stability, and
// rotating educational financial-literacy tips. All derived from real data;
// suggestions are estimates, not financial advice.
import type { FinanceState } from "./types";
import {
  currentYearMonth,
  monthIncome,
  monthExpenses,
  savingsRate,
  debtToIncome,
  totalDebtMinPayments,
  essentialMonthlyExpenses,
  availableCash,
  netWorth,
  totalAssets,
  totalLiabilities,
  incomeAverages,
  expensesByCategory,
  taxData,
  type Insight,
} from "./selectors";
import { isSameMonth } from "./money";

/** Savings-rate advisor — how much of income is being kept. */
function savingsRateInsights(state: FinanceState): Insight[] {
  const { year, month } = currentYearMonth();
  const out: Insight[] = [];
  const sr = savingsRate(state);
  const inc = monthIncome(state, year, month).received;
  if (inc <= 0) return out;
  if (sr >= 20) {
    out.push({
      id: "savings-rate-strong",
      category: "Savings Rate",
      severity: "positive",
      title: `You're saving ${sr.toFixed(0)}% of your income — excellent`,
      detail:
        "Financial planners recommend saving 15–20% of gross income. You're exceeding that. Consider investing the surplus for long-term growth, or accelerating a savings goal.",
    });
  } else if (sr >= 10) {
    out.push({
      id: "savings-rate-ok",
      category: "Savings Rate",
      severity: "info",
      title: `You're saving ${sr.toFixed(0)}% of your income`,
      detail:
        "You're on track but below the recommended 20%. Even an extra $50–100/mo would meaningfully accelerate your goals. The 50/30/20 rule suggests 50% needs, 30% wants, 20% savings.",
    });
  } else if (sr > 0) {
    out.push({
      id: "savings-rate-low",
      category: "Savings Rate",
      severity: "warning",
      title: `Your savings rate is only ${sr.toFixed(0)}%`,
      detail:
        "Aim for at least 10–15% to build real momentum. Automate a transfer on payday so saving happens before you can spend it. Start small — even $25/week adds up to $1,300/year.",
    });
  } else {
    out.push({
      id: "savings-rate-zero",
      category: "Savings Rate",
      severity: "warning",
      title: `You're not saving anything this month`,
      detail:
        "Review your expense breakdown and identify one category to trim. Pay yourself first — set up an automatic transfer to savings the day you get paid, even if it's just $20.",
    });
  }
  return out;
}

/** Debt-to-income ratio advisor. */
function debtHealthInsights(state: FinanceState): Insight[] {
  const { year, month } = currentYearMonth();
  const out: Insight[] = [];
  const inc = monthIncome(state, year, month).received;
  if (inc <= 0) return out;
  const dti = debtToIncome(state);
  if (dti <= 0) return out;
  void totalDebtMinPayments;
  if (dti >= 43) {
    out.push({
      id: "dti-high",
      category: "Debt Health",
      severity: "critical",
      title: `Debt-to-income ratio is ${dti.toFixed(0)}% — high risk`,
      detail:
        "Lenders typically want DTI under 36% (max 43% for mortgages). Focus on paying down balances, especially high-APR cards. Avoid taking on new debt until this improves.",
    });
  } else if (dti >= 36) {
    out.push({
      id: "dti-borderline",
      category: "Debt Health",
      severity: "warning",
      title: `Debt-to-income ratio is ${dti.toFixed(0)}% — borderline`,
      detail:
        "You're at the upper threshold lenders prefer. Prioritize the avalanche method (highest APR first) to free up cash flow. Even $100 extra/month on your highest-rate debt makes a big difference.",
    });
  } else {
    out.push({
      id: "dti-healthy",
      category: "Debt Health",
      severity: "positive",
      title: `Debt-to-income ratio is a healthy ${dti.toFixed(0)}%`,
      detail:
        "Your minimum debt payments are well within the recommended 36%. Keep this momentum; redirect any surplus to savings or investments.",
    });
  }
  return out;
}

/** Cash runway — how long cash lasts if income stops. */
function cashRunwayInsights(state: FinanceState): Insight[] {
  const out: Insight[] = [];
  const essential = essentialMonthlyExpenses(state);
  const cash = availableCash(state);
  if (essential <= 0 || cash <= 0) return out;
  const runwayDays = Math.round((cash / essential) * 30);
  if (runwayDays < 30) {
    out.push({
      id: "runway-short",
      category: "Cash Resilience",
      severity: runwayDays < 14 ? "critical" : "warning",
      title: `If income stopped today, cash lasts ~${runwayDays} days`,
      detail: `You have $${(cash / 100).toFixed(0)} liquid covering $${(essential / 100).toFixed(0)}/mo in essentials. Aim for 3–6 months of expenses as an emergency fund. Start by building a $1,000 starter buffer.`,
    });
  } else if (runwayDays < 90) {
    out.push({
      id: "runway-ok",
      category: "Cash Resilience",
      severity: "info",
      title: `Cash runway is ~${runwayDays} days if income stops`,
      detail:
        "You're building a solid cushion. Push toward 90 days (3 months) for a robust emergency fund. The rule of thumb: keep this in a separate, easily accessible savings account.",
    });
  } else {
    out.push({
      id: "runway-strong",
      category: "Cash Resilience",
      severity: "positive",
      title: `Cash runway is ~${runwayDays} days — well protected`,
      detail:
        "Excellent resilience. Consider investing surplus cash beyond 6 months of expenses — keeping too much in low-yield savings can lose ground to inflation.",
    });
  }
  return out;
}

/** Net worth snapshot. */
function netWorthInsights(state: FinanceState): Insight[] {
  const out: Insight[] = [];
  const nw = netWorth(state);
  const assets = totalAssets(state);
  const liabilities = totalLiabilities(state);
  if (assets <= 0 && liabilities <= 0) return out;
  if (nw > 0) {
    const equityRatio = assets > 0 ? ((assets - liabilities) / assets) * 100 : 100;
    out.push({
      id: "net-worth-positive",
      category: "Net Worth",
      severity: equityRatio > 70 ? "positive" : "info",
      title: `Net worth is $${(nw / 100).toFixed(0)} (${equityRatio.toFixed(0)}% equity)`,
      detail: `Your assets of $${(assets / 100).toFixed(0)} outweigh liabilities of $${(liabilities / 100).toFixed(0)}. ${
        equityRatio > 70
          ? "A strong equity ratio — you're in great shape."
          : "Your leverage is moderate. Paying down debt will improve your equity ratio."
      } Track net worth monthly to see your wealth-building trend.`,
    });
  } else if (nw < 0) {
    out.push({
      id: "net-worth-negative",
      category: "Net Worth",
      severity: "warning",
      title: `Net worth is negative — $${(Math.abs(nw) / 100).toFixed(0)} in debt`,
      detail:
        "You owe more than you own. Don't panic — focus on the highest-APR debt first and build income. Even small positive monthly cash flow will turn this around over time. Track it monthly to see progress.",
    });
  }
  return out;
}

/** Tax reserve readiness for self-employment / 1099 income. */
function taxReserveInsights(state: FinanceState): Insight[] {
  const out: Insight[] = [];
  const { year } = currentYearMonth();
  const tax = taxData(state, year);
  if (tax.seGross <= 0) return out;
  const pct = tax.reserveTarget > 0 ? (tax.paymentsMade / tax.reserveTarget) * 100 : 0;
  if (pct < 50) {
    out.push({
      id: "tax-reserve-behind",
      category: "Tax Readiness",
      severity: pct < 25 ? "critical" : "warning",
      title: `Tax reserve is only ${pct.toFixed(0)}% funded`,
      detail: `You've set aside $${(tax.paymentsMade / 100).toFixed(0)} of an estimated $${(tax.reserveTarget / 100).toFixed(0)} for self-employment/1099 tax. Underpayment can mean penalties. Transfer ${
        pct < 25 ? "urgently" : "soon"
      } to stay on track — aim to reserve 25–30% of 1099 income.`,
    });
  } else if (pct < 100) {
    out.push({
      id: "tax-reserve-progress",
      category: "Tax Readiness",
      severity: "info",
      title: `Tax reserve is ${pct.toFixed(0)}% funded`,
      detail:
        "Good progress on your estimated tax reserve. Keep setting aside a portion of each 1099 payment. Quarterly estimated tax deadlines are key — mark them on your calendar.",
    });
  } else {
    out.push({
      id: "tax-reserve-done",
      category: "Tax Readiness",
      severity: "positive",
      title: `Tax reserve fully funded`,
      detail:
        "You've set aside enough to cover your estimated tax liability. Any surplus can go to savings or debt. Consider adjusting your reserve percentage if your income changes.",
    });
  }
  return out;
}

/** Spending concentration — over-reliance on one category. */
function spendingConcentrationInsights(state: FinanceState): Insight[] {
  const out: Insight[] = [];
  const { year, month } = currentYearMonth();
  const cats = expensesByCategory(state, year, month);
  if (cats.length === 0) return out;
  const top = cats[0];
  if (!top) return out;
  const topName = state.categories.find((c) => c.id === top.categoryId)?.name || "top category";
  const totalSpend = cats.reduce((s, c) => s + c.amount, 0);
  const share = (top.amount / totalSpend) * 100;
  if (share > 40) {
    out.push({
      id: "concentration",
      category: "Spending Diversification",
      severity: "info",
      title: `${topName} is ${share.toFixed(0)}% of your spending`,
      detail:
        "Over 40% of expenses in one category creates concentration risk. If that category is housing, it may be unavoidable — but if it's discretionary, trimming it can improve resilience.",
    });
  }
  return out;
}

/** Income stability — recent vs trailing average. */
function incomeStabilityInsights(state: FinanceState): Insight[] {
  const out: Insight[] = [];
  const avg3 = incomeAverages(state, 3);
  const avg12 = incomeAverages(state, 12);
  if (avg12 <= 0 || avg3 <= 0) return out;
  const stability = ((avg3 - avg12) / avg12) * 100;
  if (stability < -15) {
    out.push({
      id: "income-declining",
      category: "Income Stability",
      severity: "warning",
      title: `3-month income is ${Math.abs(stability).toFixed(0)}% below your 12-month average`,
      detail:
        "Your recent income is trending down. Review your income sources — is this seasonal, or a real decline? Build a buffer and diversify income streams so one dip doesn't derail your budget.",
    });
  } else if (stability > 15) {
    out.push({
      id: "income-growing",
      category: "Income Stability",
      severity: "positive",
      title: `Recent income is ${stability.toFixed(0)}% above your 12-month average`,
      detail:
        "Great momentum — your income is growing. Bank the difference rather than lifestyle-creeping your spending. Redirecting raises to savings or investments accelerates wealth building.",
    });
  }
  return out;
}

/** Rotating educational financial-literacy tips (one per month). */
function educationalTips(state: FinanceState): Insight[] {
  void state;
  const { month } = currentYearMonth();
  const tips: Insight[] = [
    {
      id: "edu-50-30-20",
      category: "Financial Knowledge",
      severity: "info",
      title: "The 50/30/20 budgeting rule",
      detail:
        "Allocate ~50% of take-home pay to needs (housing, food, utilities), 30% to wants (dining, entertainment), and 20% to savings & debt repayment. Adjust the ratios to your goals — but keep 'pay yourself first' as the core principle.",
    },
    {
      id: "edu-emergency-fund",
      category: "Financial Knowledge",
      severity: "info",
      title: "Why an emergency fund matters",
      detail:
        "A 3–6 month emergency fund prevents one surprise (job loss, medical, car repair) from becoming a debt spiral. Keep it in a separate high-yield savings account so it's accessible but not mixed with spending cash.",
    },
    {
      id: "edu-compound-interest",
      category: "Financial Knowledge",
      severity: "info",
      title: "Compound interest is your superpower",
      detail:
        "Investing $300/mo at 7% average return grows to ~$365k in 25 years. Starting early matters more than starting big — time in the market beats timing the market. The sooner debt is cleared, the sooner that cash can compound for you.",
    },
    {
      id: "edu-avalanche-snowball",
      category: "Financial Knowledge",
      severity: "info",
      title: "Avalanche vs. snowball debt payoff",
      detail:
        "Avalanche (highest APR first) saves the most interest mathematically. Snowball (smallest balance first) builds motivation with quick wins. Pick the method you'll stick with — consistency beats optimization.",
    },
    {
      id: "edu-sinking-funds",
      category: "Financial Knowledge",
      severity: "info",
      title: "Sinking funds smooth big expenses",
      detail:
        "Annual costs like insurance, car registration, or holidays are predictable. Divide each by 12 and save that amount monthly — when the bill arrives, the money's already there. No surprise scrambles.",
    },
    {
      id: "edu-lifestyle-creep",
      category: "Financial Knowledge",
      severity: "info",
      title: "Guard against lifestyle creep",
      detail:
        "As income rises, the temptation is to raise spending to match. Instead, save or invest each raise. Your future self keeps the lifestyle but builds wealth — the best of both worlds.",
    },
    {
      id: "edu-pay-yourself-first",
      category: "Financial Knowledge",
      severity: "info",
      title: "Pay yourself first",
      detail:
        "Instead of saving what's left after spending, spend what's left after saving. Automate a transfer to savings/investments the day you get paid. What you don't see, you don't miss.",
    },
  ];
  const tip = tips[month % tips.length];
  return tip ? [tip] : [];
}

/** Aggregate all advisory insights in a stable order. */
export function generateAdvisoryInsights(state: FinanceState): Insight[] {
  return [
    ...savingsRateInsights(state),
    ...debtHealthInsights(state),
    ...cashRunwayInsights(state),
    ...netWorthInsights(state),
    ...taxReserveInsights(state),
    ...spendingConcentrationInsights(state),
    ...incomeStabilityInsights(state),
    ...educationalTips(state),
  ];
}

// Re-export helpers used elsewhere
export { isSameMonth };
