// "Ask My Money" entry point — classifies a free-text question about the
// user's finances and returns a computed, structured answer. Entirely local:
// every figure comes from the live FinanceState, so it works offline.

import type { FinanceState } from "../types";
import { matchCategory, resolvePeriod, type AskAnswer } from "./context";
import {
  answerCategorySpend,
  answerComparison,
  answerTotalSpend,
  answerTopSpending,
  overview,
} from "./spending";
import {
  answerAfford,
  answerBills,
  answerBudget,
  answerCash,
  answerDebt,
  answerHousehold,
  answerIncome,
  answerNetWorth,
  answerSavings,
} from "./money";
import { answerAllowance } from "./allowance";

export function askMoney(question: string, state: FinanceState): AskAnswer {
  const q = question.toLowerCase().trim();
  const period = resolvePeriod(q);

  if (/\b(afford|should i buy|can i buy|enough (?:money )?for)\b/.test(q)) {
    const afford = answerAfford(state, q);
    if (afford) return afford;
  }

  if (/\b(net ?worth|am i worth)\b/.test(q)) return answerNetWorth(state);

  if (/\b(household|family|per ?member|by member|who spent)\b/.test(q))
    return answerHousehold(state);

  if (/\b(kid|kids|child|children|chore|chores|allowance)\b/.test(q))
    return answerAllowance(state);

  if (/\b(compare|vs last month|versus last month)\b/.test(q)) return answerComparison(state);

  if (/\b(budget|over budget|envelope|left to spend|remaining)\b/.test(q)) return answerBudget(state);

  if (/\b(bill|bills|due|overdue)\b/.test(q)) return answerBills(state);

  if (/\b(debt|debts|owe|loan|loans|payoff|credit card)\b/.test(q)) return answerDebt(state);

  if (/\b(savings? rate|save|saving|saved|savings)\b/.test(q)) return answerSavings(state);

  if (/\b(income|earn|earned|paycheck|salary|take ?home|made)\b/.test(q))
    return answerIncome(state, period);

  if (/\b(cash|balance|checking|how much money|in my account|accounts?)\b/.test(q))
    return answerCash(state);

  if (/\b(where.*(go|going)|biggest|largest|top|most|breakdown|categories|category)\b/.test(q))
    return answerTopSpending(state, period);

  const category = matchCategory(state, q);
  if (category && /\b(spend|spent|spending|expenses?|cost|paid|charge)\b/.test(q))
    return answerCategorySpend(state, period, category.name);

  if (/\b(spend|spent|spending|expenses?|cost)\b/.test(q))
    return answerTotalSpend(state, period);

  if (category) return answerCategorySpend(state, period, category.name);

  return overview(state);
}

export const SUGGESTED_QUESTIONS: string[] = [
  "How am I doing this month?",
  "Where did my money go?",
  "Can I afford $400?",
  "Am I over budget?",
  "How much do I owe on debts?",
  "What bills are due in the next 30 days?",
  "What's my savings rate?",
  "How much cash do I have?",
  "What's my net worth?",
  "Who spent what this month?",
  "How did last month compare?",
  "What do I owe the kids in allowance?",
];

export type { AskAnswer, AskFigure } from "./context";
