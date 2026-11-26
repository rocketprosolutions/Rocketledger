// Smart Insights engine — AI-style anomaly detection, YoY comparisons,
// category trend alerts, and spending spike detection derived from real data.
// All computations are factual (no external model); suggestions are estimates.
import type { FinanceState } from "./types";
import { isSameMonth, monthKey } from "./money";
import { monthExpenses, currentYearMonth, monthIncome } from "./selectors";
import { splitAwareByCategory } from "./splits";

export interface SmartInsight {
  id: string;
  category: string;
  severity: "info" | "warning" | "positive" | "critical";
  title: string;
  detail: string;
  metric?: { label: string; value: string; trend?: number };
}

/** Number of months of history required before we trust a trend. */
const MIN_HISTORY = 3;

/**
 * Detect month-over-month spending spikes per category — flagged when this
 * month's spend in a category is at least 50% above the 3-month average AND
 * above a $20 absolute floor (avoids noise on tiny categories).
 */
export function detectCategorySpikes(state: FinanceState): SmartInsight[] {
  const { year, month } = currentYearMonth();
  const out: SmartInsight[] = [];
  if (state.expenses.length < 6) return out;

  // Build per-category monthly totals for the current month and the
  // trailing 3 months (excluding current).
  for (const cat of state.categories) {
    const thisAmt =
      splitAwareByCategory(state, year, month).find((c) => c.categoryId === cat.id)?.amount ?? 0;

    const trailing: number[] = [];
    for (let i = 1; i <= 3; i++) {
      const d = new Date(year, month - i, 1);
      const amt =
        splitAwareByCategory(state, d.getFullYear(), d.getMonth()).find(
          (c) => c.categoryId === cat.id,
        )?.amount ?? 0;
      if (amt > 0) trailing.push(amt);
    }
    if (trailing.length < 2) continue;
    const avg = trailing.reduce((s, x) => s + x, 0) / trailing.length;
    if (avg < 2000) continue; // skip noise on small categories
    if (thisAmt > avg * 1.5) {
      const pct = Math.round(((thisAmt - avg) / avg) * 100);
      out.push({
        id: `spike-${cat.id}`,
        category: "Category Spikes",
        severity: "warning",
        title: `${cat.name} spending up ${pct}% vs 3-mo average`,
        detail: `You've spent $${(thisAmt / 100).toFixed(0)} on ${cat.name.toLowerCase()} this month, $${((thisAmt - avg) / 100).toFixed(0)} above your recent average of $${(avg / 100).toFixed(0)}/mo. Worth a quick review.`,
        metric: {
          label: cat.name,
          value: `$${(thisAmt / 100).toFixed(0)}`,
          trend: pct,
        },
      });
    }
  }
  return out;
}

/** Year-over-year comparison: this month vs same month last year. */
export function yearOverYear(state: FinanceState): SmartInsight[] {
  const { year, month } = currentYearMonth();
  const out: SmartInsight[] = [];
  if (state.expenses.length < MIN_HISTORY) return out;

  const thisExp = monthExpenses(state, year, month);
  const lastYear = new Date(year - 1, month, 1);
  const lastExp = monthExpenses(state, lastYear.getFullYear(), lastYear.getMonth());

  if (lastExp <= 0 || thisExp <= 0) return out;
  const diff = ((thisExp - lastExp) / lastExp) * 100;

  if (Math.abs(diff) > 10) {
    out.push({
      id: "yoy-spending",
      category: "Year-over-Year",
      severity: diff > 0 ? "warning" : "positive",
      title:
        diff > 0
          ? `Spending up ${Math.abs(diff).toFixed(0)}% vs ${monthKey(lastYear)}`
          : `Spending down ${Math.abs(diff).toFixed(0)}% vs ${monthKey(lastYear)}`,
      detail: `This month you've spent $${(thisExp / 100).toFixed(0)} versus $${(lastExp / 100).toFixed(0)} the same month last year — a ${diff > 0 ? "higher" : "lower"} run rate. ${diff > 0 ? "Is the increase driven by one-offs or a new recurring cost?" : "Nice — your spending is trending down year-over-year."}`,
      metric: {
        label: "vs last year",
        value: `$${(thisExp / 100).toFixed(0)}`,
        trend: Math.round(diff),
      },
    });
  }

  // Income YoY
  const thisInc = monthIncome(state, year, month).received;
  const lastInc = monthIncome(state, lastYear.getFullYear(), lastYear.getMonth()).received;
  if (lastInc > 0 && thisInc > 0) {
    const incDiff = ((thisInc - lastInc) / lastInc) * 100;
    if (Math.abs(incDiff) > 10) {
      out.push({
        id: "yoy-income",
        category: "Year-over-Year",
        severity: incDiff > 0 ? "positive" : "warning",
        title:
          incDiff > 0
            ? `Income up ${incDiff.toFixed(0)}% vs same month last year`
            : `Income down ${Math.abs(incDiff).toFixed(0)}% vs same month last year`,
        detail: `Net income this month is $${(thisInc / 100).toFixed(0)} versus $${(lastInc / 100).toFixed(0)} a year ago. ${incDiff > 0 ? "Keep building on the gains." : "Plan around the lower income — trim discretionary or accelerate invoicing."}`,
        metric: {
          label: "net income",
          value: `$${(thisInc / 100).toFixed(0)}`,
          trend: Math.round(incDiff),
        },
      });
    }
  }
  return out;
}

/**
 * Category trend alerts — 3-month directional trend per category.
 * Slopes are computed via least-squares on the monthly totals; a category
 * trending consistently up or down over the trailing 3 months is flagged.
 */
export function categoryTrends(state: FinanceState): SmartInsight[] {
  const { year, month } = currentYearMonth();
  const out: SmartInsight[] = [];
  if (state.expenses.length < MIN_HISTORY * 2) return out;

  for (const cat of state.categories) {
    const pts: { x: number; y: number }[] = [];
    for (let i = 3; i >= 0; i--) {
      const d = new Date(year, month - i, 1);
      const amt =
        splitAwareByCategory(state, d.getFullYear(), d.getMonth()).find(
          (c) => c.categoryId === cat.id,
        )?.amount ?? 0;
      if (amt > 0) pts.push({ x: 3 - i, y: amt });
    }
    if (pts.length < 3) continue;
    // simple linear slope
    const n = pts.length;
    const sx = pts.reduce((s, p) => s + p.x, 0);
    const sy = pts.reduce((s, p) => s + p.y, 0);
    const sxy = pts.reduce((s, p) => s + p.x * p.y, 0);
    const sxx = pts.reduce((s, p) => s + p.x * p.x, 0);
    const denom = n * sxx - sx * sx;
    if (denom === 0) continue;
    const slope = (n * sxy - sx * sy) / denom;
    const avg = sy / n;
    if (avg < 2000) continue; // skip noise
    const pctSlope = (slope / avg) * 100;
    if (pctSlope > 15) {
      const firstPt = pts[0];
      const lastPt = pts[pts.length - 1];
      if (!firstPt || !lastPt) continue;
      out.push({
        id: `trend-up-${cat.id}`,
        category: "Category Trends",
        severity: "warning",
        title: `${cat.name} is trending up ~${pctSlope.toFixed(0)}%/mo`,
        detail: `Over the last 4 months ${cat.name} has risen steadily from $${(firstPt.y / 100).toFixed(0)} to $${(lastPt.y / 100).toFixed(0)}. If this continues it could strain your budget.`,
        metric: {
          label: cat.name,
          value: `$${(lastPt.y / 100).toFixed(0)}`,
          trend: Math.round(pctSlope),
        },
      });
    } else if (pctSlope < -15) {
      const firstPt = pts[0];
      const lastPt = pts[pts.length - 1];
      if (!firstPt || !lastPt) continue;
      out.push({
        id: `trend-down-${cat.id}`,
        category: "Category Trends",
        severity: "positive",
        title: `${cat.name} is trending down ~${Math.abs(pctSlope).toFixed(0)}%/mo`,
        detail: `Over the last 4 months ${cat.name} has fallen from $${(firstPt.y / 100).toFixed(0)} to $${(lastPt.y / 100).toFixed(0)}. Great discipline — keep it up.`,
        metric: {
          label: cat.name,
          value: `$${(lastPt.y / 100).toFixed(0)}`,
          trend: Math.round(pctSlope),
        },
      });
    }
  }
  return out;
}

/**
 * "This time last year" summary card data — a compact comparison so the
 * insights page can show a clean before/after snapshot.
 */
export function lastYearComparison(state: FinanceState) {
  const { year, month } = currentYearMonth();
  const thisInc = monthIncome(state, year, month).received;
  const thisExp = monthExpenses(state, year, month);
  const last = new Date(year - 1, month, 1);
  const lastInc = monthIncome(state, last.getFullYear(), last.getMonth()).received;
  const lastExp = monthExpenses(state, last.getFullYear(), last.getMonth());
  return {
    thisIncome: thisInc,
    lastIncome: lastInc,
    thisExpenses: thisExp,
    lastExpenses: lastExp,
    incomeDiffPct: lastInc > 0 ? ((thisInc - lastInc) / lastInc) * 100 : 0,
    expenseDiffPct: lastExp > 0 ? ((thisExp - lastExp) / lastExp) * 100 : 0,
    label: monthKey(last),
  };
}

/** Aggregate all smart insights in a stable order. */
export function generateSmartInsights(state: FinanceState): SmartInsight[] {
  return [...detectCategorySpikes(state), ...yearOverYear(state), ...categoryTrends(state)];
}
