// "Can I Afford It?" — the deterministic purchase-affordability engine.
//
// This is the single source of truth for every affordability answer in the app:
// the simulator dialog, the dashboard's Safe-to-Spend card, the Cash Flow
// Forecast page, and the Ask My Money assistant all call into this module, so
// they can never disagree with each other.
//
// The simulation injects the proposed purchase into a TEMPORARY forecast — it
// never creates or modifies a real transaction. Affordability is judged on the
// lowest point of the balance series and the balance immediately after the
// purchase, never on the ending balance alone.

import type { FinanceState, Frequency, AffordabilityStatus } from "./types";
import { addDays, daysBetween, todayISO } from "./money";
import {
  buildDailySeries,
  collectAccountEvents,
  defaultAccountId,
  fmtCents,
  lowestOf,
  purchaseDatesFor,
  startingBalanceFor,
  type DailyPoint,
  type ForecastEvent,
} from "./forecast-events";

export interface AffordabilityInput {
  name: string;
  amount: number; // cents
  date: string; // ISO planned purchase date
  accountId: string | null;
  categoryId: string | null;
  recurring: boolean;
  frequency: Frequency;
  minReserve: number; // cents
  horizonDays: number; // 7 | 14 | 30 | 60 | 90
  includeExpectedIncome: boolean;
}

export interface AffectedObligation {
  date: string;
  label: string;
  amount: number;
  shortfall: number; // how far below the reserve that day lands
}

export interface AffordabilityResult {
  status: AffordabilityStatus;
  explanation: string;
  accountId: string | null;
  accountName: string | null;
  startingBalance: number;
  purchaseDate: string;
  horizonDays: number;
  windowEnd: string;
  minReserve: number;
  balanceBeforePurchase: number;
  balanceAfterPurchase: number;
  lowestBefore: number;
  lowestBeforeDate: string | null;
  lowestAfter: number;
  lowestAfterDate: string | null;
  endingBefore: number;
  endingAfter: number;
  maxSafeAmount: number;
  additionalFundsNeeded: number;
  daysBelowReserve: number;
  overdraftDates: string[];
  affectedObligations: AffectedObligation[];
  dependsOnExpectedIncome: boolean;
  conservativeLowest: number;
  earliestAffordableDate: string | null;
  waitingDays: number;
  series: DailyPoint[];
  events: ForecastEvent[];
}

const EMPTY_RESULT: Omit<AffordabilityResult, "status" | "explanation"> = {
  accountId: null,
  accountName: null,
  startingBalance: 0,
  purchaseDate: todayISO(),
  horizonDays: 30,
  windowEnd: todayISO(),
  minReserve: 0,
  balanceBeforePurchase: 0,
  balanceAfterPurchase: 0,
  lowestBefore: 0,
  lowestBeforeDate: null,
  lowestAfter: 0,
  lowestAfterDate: null,
  endingBefore: 0,
  endingAfter: 0,
  maxSafeAmount: 0,
  additionalFundsNeeded: 0,
  daysBelowReserve: 0,
  overdraftDates: [],
  affectedObligations: [],
  dependsOnExpectedIncome: false,
  conservativeLowest: 0,
  earliestAffordableDate: null,
  waitingDays: 0,
  series: [],
  events: [],
};

/**
 * Run the full simulation. Pure function — it never mutates the finance state
 * and never creates a transaction.
 */
export function simulatePurchase(
  state: FinanceState,
  input: AffordabilityInput,
): AffordabilityResult {
  const today = todayISO();
  const horizonDays = Math.min(365, Math.max(1, Math.round(input.horizonDays) || 30));
  const accountId = input.accountId ?? defaultAccountId(state);
  const account = accountId ? state.accounts.find((a) => a.id === accountId) : undefined;

  if (!state.accounts.length || !accountId) {
    return {
      ...EMPTY_RESULT,
      status: "insufficient-info",
      explanation:
        "Add at least one account with a balance before simulating a purchase — there is no cash position to forecast yet.",
    };
  }
  if (input.amount <= 0) {
    return {
      ...EMPTY_RESULT,
      accountId,
      accountName: account?.name ?? null,
      status: "insufficient-info",
      explanation: "Enter a purchase amount greater than zero to run the simulation.",
    };
  }

  // A past date is treated as "today" — the money leaves now.
  const purchaseDate = input.date && input.date >= today ? input.date : today;
  let windowEnd = addDays(today, horizonDays - 1);
  if (purchaseDate > windowEnd) windowEnd = purchaseDate;

  const starting = startingBalanceFor(state, accountId);
  const events = collectAccountEvents(
    state,
    accountId,
    today,
    windowEnd,
    input.includeExpectedIncome,
  );
  const purchaseMap = purchaseDatesFor(
    input.amount,
    purchaseDate,
    input.recurring,
    input.frequency,
    windowEnd,
  );
  const series = buildDailySeries(starting, events, today, windowEnd, purchaseMap);

  // Conservative companion series: expected income removed entirely.
  const conservativeEvents = collectAccountEvents(state, accountId, today, windowEnd, false);
  const conservativeSeries = buildDailySeries(
    starting,
    conservativeEvents,
    today,
    windowEnd,
    purchaseMap,
  );

  const lowestBefore = lowestOf(series, "baseline");
  const lowestAfter = lowestOf(series, "withPurchase");
  const conservativeLowest = lowestOf(conservativeSeries, "withPurchase").amount;

  const idx = series.findIndex((p) => p.date === purchaseDate);
  const balanceBeforePurchase = idx > 0 ? (series[idx - 1]?.baseline ?? starting) : starting;
  const balanceAfterPurchase = idx >= 0 ? (series[idx]?.withPurchase ?? starting) : starting;

  const endingBefore = series.length ? (series[series.length - 1]?.baseline ?? starting) : starting;
  const endingAfter = series.length
    ? (series[series.length - 1]?.withPurchase ?? starting)
    : starting;

  // How many times the purchase debits the account inside the window.
  const occurrences = [...purchaseMap.keys()].filter((d) => d >= purchaseDate).length || 1;

  // Maximum safe purchase: the tightest headroom above the reserve across the
  // part of the window from the purchase date onward, divided across however
  // many times the purchase repeats.
  let suffixMin = Infinity;
  for (const p of series) {
    if (p.date < purchaseDate) continue;
    if (p.baseline < suffixMin) suffixMin = p.baseline;
  }
  if (suffixMin === Infinity) suffixMin = starting;
  const maxSafeAmount = Math.max(0, Math.floor((suffixMin - input.minReserve) / occurrences));

  const daysBelowReserve = series.filter((p) => p.withPurchase < input.minReserve).length;
  const overdraftDates = series.filter((p) => p.withPurchase < 0).map((p) => p.date);

  const affectedObligations: AffectedObligation[] = [];
  for (const p of series) {
    if (p.date < purchaseDate) continue;
    if (p.withPurchase >= input.minReserve) continue;
    for (const e of p.events) {
      if (e.amount >= 0) continue;
      affectedObligations.push({
        date: p.date,
        label: e.label,
        amount: e.amount,
        shortfall: input.minReserve - p.withPurchase,
      });
    }
  }

  const dependsOnExpectedIncome =
    input.includeExpectedIncome &&
    conservativeLowest < input.minReserve &&
    lowestAfter.amount >= input.minReserve;

  let status: AffordabilityStatus;
  if (lowestAfter.amount < 0 || balanceAfterPurchase < 0) status = "not-recommended";
  else if (lowestAfter.amount < input.minReserve || dependsOnExpectedIncome) status = "caution";
  else status = "affordable";

  // Earliest date the same purchase would be safe. One-time purchases only — a
  // recurring purchase's affordability depends on its whole cadence.
  let earliestAffordableDate: string | null = null;
  if (!input.recurring) {
    for (const p of series) {
      if (p.date < purchaseDate) continue;
      let min = Infinity;
      for (const q of series) {
        if (q.date < p.date) continue;
        if (q.baseline < min) min = q.baseline;
      }
      if (min === Infinity) min = starting;
      if (min - input.minReserve >= input.amount) {
        earliestAffordableDate = p.date;
        break;
      }
    }
  }
  const waitingDays = earliestAffordableDate
    ? Math.max(0, daysBetween(today, earliestAffordableDate))
    : 0;
  const additionalFundsNeeded = Math.max(0, input.amount - maxSafeAmount);

  const explanation = buildExplanation({
    status,
    name: input.name,
    amount: input.amount,
    accountName: account?.name ?? null,
    minReserve: input.minReserve,
    balanceBeforePurchase,
    balanceAfterPurchase,
    lowestAfter: lowestAfter.amount,
    lowestAfterDate: lowestAfter.date,
    daysBelowReserve,
    overdraftDates,
    dependsOnExpectedIncome,
    conservativeLowest,
    maxSafeAmount,
    additionalFundsNeeded,
    earliestAffordableDate,
    waitingDays,
    recurring: input.recurring,
    horizonDays,
  });

  return {
    status,
    explanation,
    accountId,
    accountName: account?.name ?? null,
    startingBalance: starting,
    purchaseDate,
    horizonDays,
    windowEnd,
    minReserve: input.minReserve,
    balanceBeforePurchase,
    balanceAfterPurchase,
    lowestBefore: lowestBefore.amount,
    lowestBeforeDate: lowestBefore.date,
    lowestAfter: lowestAfter.amount,
    lowestAfterDate: lowestAfter.date,
    endingBefore,
    endingAfter,
    maxSafeAmount,
    additionalFundsNeeded,
    daysBelowReserve,
    overdraftDates,
    affectedObligations,
    dependsOnExpectedIncome,
    conservativeLowest,
    earliestAffordableDate,
    waitingDays,
    series,
    events,
  };
}

function buildExplanation(r: {
  status: AffordabilityStatus;
  name: string;
  amount: number;
  accountName: string | null;
  minReserve: number;
  balanceBeforePurchase: number;
  balanceAfterPurchase: number;
  lowestAfter: number;
  lowestAfterDate: string | null;
  daysBelowReserve: number;
  overdraftDates: string[];
  dependsOnExpectedIncome: boolean;
  conservativeLowest: number;
  maxSafeAmount: number;
  additionalFundsNeeded: number;
  earliestAffordableDate: string | null;
  waitingDays: number;
  recurring: boolean;
  horizonDays: number;
}): string {
  const label = r.name.trim() || "This purchase";
  const acct = r.accountName ? ` from ${r.accountName}` : "";
  const parts: string[] = [];

  if (r.status === "affordable") {
    parts.push(
      `${label} for ${fmtCents(r.amount)}${acct} fits. Your balance would go from ${fmtCents(
        r.balanceBeforePurchase,
      )} to ${fmtCents(r.balanceAfterPurchase)} on the purchase date, and the lowest point over the next ${
        r.horizonDays
      } days stays at ${fmtCents(r.lowestAfter)} — above your ${fmtCents(r.minReserve)} reserve.`,
    );
  } else if (r.status === "caution") {
    if (r.dependsOnExpectedIncome) {
      parts.push(
        `${label} for ${fmtCents(r.amount)}${acct} only works if expected income arrives on time. Counting that income your lowest balance is ${fmtCents(
          r.lowestAfter,
        )}; without it the balance drops to ${fmtCents(r.conservativeLowest)} — below your ${fmtCents(
          r.minReserve,
        )} reserve.`,
      );
    } else {
      parts.push(
        `${label} for ${fmtCents(r.amount)}${acct} avoids a negative balance, but it dips into your cushion: the balance reaches ${fmtCents(
          r.lowestAfter,
        )}${r.lowestAfterDate ? ` on ${r.lowestAfterDate}` : ""}, below your ${fmtCents(
          r.minReserve,
        )} reserve, for ${r.daysBelowReserve} day${r.daysBelowReserve === 1 ? "" : "s"}.`,
      );
    }
  } else {
    parts.push(
      `${label} for ${fmtCents(r.amount)}${acct} is not recommended. ${
        r.overdraftDates.length
          ? `It would push the balance negative on ${r.overdraftDates.length} day${
              r.overdraftDates.length === 1 ? "" : "s"
            }, starting ${r.overdraftDates[0]}.`
          : `The balance immediately after the purchase would be ${fmtCents(
              r.balanceAfterPurchase,
            )}.`
      }`,
    );
  }

  if (r.status !== "affordable") {
    if (r.maxSafeAmount > 0) {
      parts.push(
        `A purchase of ${fmtCents(r.maxSafeAmount)} or less would keep you above the reserve${
          r.recurring ? " for each payment" : ""
        }.`,
      );
    } else {
      parts.push(
        `Even a small purchase would breach the reserve right now — you'd need about ${fmtCents(
          r.additionalFundsNeeded,
        )} more headroom.`,
      );
    }
    if (r.earliestAffordableDate) {
      parts.push(
        `Waiting until ${r.earliestAffordableDate} (${r.waitingDays} day${
          r.waitingDays === 1 ? "" : "s"
        }) would make the full amount affordable.`,
      );
    } else if (!r.recurring) {
      parts.push(`No date within the next ${r.horizonDays} days makes the full amount affordable.`);
    }
  }

  return parts.join(" ");
}

export const AFFORDABILITY_LABEL: Record<AffordabilityStatus, string> = {
  affordable: "Affordable",
  caution: "Affordable with caution",
  "not-recommended": "Not recommended",
  "insufficient-info": "Insufficient information",
};
