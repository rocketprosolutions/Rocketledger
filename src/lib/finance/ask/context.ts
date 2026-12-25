// Shared types + parsing helpers for the "Ask My Money" engine.

import type { FinanceState } from "../types";
import { currentYearMonth } from "../selectors";

export type FigureTone = "default" | "positive" | "negative" | "warning";

export interface AskFigure {
  label: string;
  value: string;
  tone?: FigureTone;
}

export interface AskAnswer {
  title: string;
  summary: string;
  figures: AskFigure[];
  points: string[];
  followUps: string[];
}

export interface Period {
  label: string;
  from: string; // ISO date, inclusive
  to: string; // ISO date, inclusive
  year: number;
  month: number; // month used for month-based reports
  singleMonth: boolean;
  months: number; // months covered (>=1), used for averaging
}

export const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "how",
  "much",
  "did",
  "does",
  "what",
  "whats",
  "when",
  "where",
  "why",
  "who",
  "was",
  "were",
  "are",
  "our",
  "you",
  "your",
  "get",
  "got",
  "have",
  "has",
  "had",
  "any",
  "all",
  "this",
  "that",
  "last",
  "next",
  "past",
  "from",
  "with",
  "into",
  "about",
  "total",
  "month",
  "monthly",
  "year",
  "yearly",
  "week",
  "day",
  "days",
  "weeks",
  "months",
  "years",
  "money",
  "spend",
  "spent",
  "spending",
  "expense",
  "expenses",
  "income",
  "cost",
  "costs",
  "paid",
  "pay",
  "make",
  "made",
  "bill",
  "bills",
  "show",
  "tell",
  "currently",
  "current",
  "right",
  "now",
  "account",
  "accounts",
  "many",
]);

export function iso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function firstDay(year: number, month: number): Date {
  return new Date(year, month, 1);
}

export function lastDay(year: number, month: number): Date {
  return new Date(year, month + 1, 0);
}

export function cap(s: string): string {
  return s.replace(/^./, (c) => c.toUpperCase());
}

export function pct(part: number, whole: number): string {
  if (whole <= 0) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

export function inRange(dateISO: string, from: string, to: string): boolean {
  return dateISO >= from && dateISO <= to;
}

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

/** Resolve the time period a question refers to (defaults to this month). */
export function resolvePeriod(q: string): Period {
  const now = new Date();
  const { year: cy, month: cm } = currentYearMonth();

  const monthCount = (n: number): Period => ({
    label: `the last ${n} months`,
    from: iso(firstDay(cy, cm - (n - 1))),
    to: iso(now),
    year: cy,
    month: cm,
    singleMonth: n === 1,
    months: n,
  });

  const num = q.match(/(?:last|past|previous)\s+(\d{1,2})\s+(day|week|month|year)s?/);
  if (num) {
    const n = Math.max(1, Math.min(60, Number(num[1])));
    const unit = num[2] ?? "month";
    if (unit === "month") return monthCount(n);
    if (unit === "year") return monthCount(n * 12);
    const days = unit === "week" ? n * 7 : n;
    const start = new Date(now);
    start.setDate(start.getDate() - (days - 1));
    return {
      label: `the last ${days} days`,
      from: iso(start),
      to: iso(now),
      year: cy,
      month: cm,
      singleMonth: false,
      months: Math.max(1, Math.round(days / 30)),
    };
  }

  if (/\b(this|current)\s+week\b/.test(q)) {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return {
      label: "this week",
      from: iso(start),
      to: iso(now),
      year: cy,
      month: cm,
      singleMonth: false,
      months: 1,
    };
  }
  if (/\btoday\b/.test(q)) {
    return {
      label: "today",
      from: iso(now),
      to: iso(now),
      year: cy,
      month: cm,
      singleMonth: false,
      months: 1,
    };
  }
  if (/\b(this|current)\s+year\b|\bytd\b/.test(q)) {
    return {
      label: `${cy} year to date`,
      from: iso(firstDay(cy, 0)),
      to: iso(now),
      year: cy,
      month: cm,
      singleMonth: false,
      months: cm + 1,
    };
  }
  if (/\blast\s+year\b/.test(q)) {
    return {
      label: String(cy - 1),
      from: iso(firstDay(cy - 1, 0)),
      to: iso(lastDay(cy - 1, 11)),
      year: cy - 1,
      month: 11,
      singleMonth: false,
      months: 12,
    };
  }
  if (/\b(last|previous)\s+month\b/.test(q)) {
    const d = new Date(cy, cm - 1, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    return {
      label: `${cap(MONTH_NAMES[m] ?? "")} ${y}`,
      from: iso(firstDay(y, m)),
      to: iso(lastDay(y, m)),
      year: y,
      month: m,
      singleMonth: true,
      months: 1,
    };
  }

  const yearMatch = q.match(/\b(20\d{2})\b/);
  let matchMonth = -1;
  for (let i = 0; i < MONTH_NAMES.length; i++) {
    if (new RegExp(`\\b${MONTH_NAMES[i] ?? ""}\\b`).test(q)) {
      matchMonth = i;
      break;
    }
  }
  if (matchMonth >= 0) {
    const y = yearMatch ? Number(yearMatch[1]) : matchMonth <= cm ? cy : cy - 1;
    return {
      label: `${cap(MONTH_NAMES[matchMonth] ?? "")} ${y}`,
      from: iso(firstDay(y, matchMonth)),
      to: iso(lastDay(y, matchMonth)),
      year: y,
      month: matchMonth,
      singleMonth: true,
      months: 1,
    };
  }

  return {
    label: `${cap(MONTH_NAMES[cm] ?? "")} ${cy}`,
    from: iso(firstDay(cy, cm)),
    to: iso(now),
    year: cy,
    month: cm,
    singleMonth: true,
    months: 1,
  };
}

/** Parse the first dollar amount (or bare number + "dollars") mentioned, in cents. */
export function parseAmount(q: string): number | null {
  const dollar = q.match(/\$\s?([\d,]+(?:\.\d{1,2})?)/);
  const bare = q.match(/([\d,]+(?:\.\d{1,2})?)\s*(?:dollars?|bucks|usd)/);
  const raw = dollar?.[1] ?? bare?.[1];
  if (!raw) return null;
  const value = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

export function expensesIn(state: FinanceState, period: Period) {
  return state.expenses.filter((e) => inRange(e.date, period.from, period.to));
}

export function incomeIn(state: FinanceState, period: Period) {
  return state.income.filter((i) =>
    inRange(i.actualDate || i.expectedDate, period.from, period.to),
  );
}

export function sumByCategory(state: FinanceState, period: Period) {
  const totals = new Map<string, number>();
  for (const e of expensesIn(state, period)) {
    totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amount);
  }
  return [...totals.entries()]
    .map(([categoryId, amount]) => ({
      categoryId,
      name: state.categories.find((c) => c.id === categoryId)?.name ?? "Uncategorized",
      amount,
    }))
    .sort((a, b) => b.amount - a.amount);
}

/** Best matching category for the words in the question, if any. */
export function matchCategory(state: FinanceState, q: string) {
  const qLower = ` ${q} `;
  let best: { id: string; name: string; score: number } | null = null;
  for (const c of state.categories) {
    const name = c.name.toLowerCase();
    let score = 0;
    if (qLower.includes(` ${name} `)) score = 100;
    else {
      const qTokens = new Set(tokens(q));
      for (const t of tokens(name)) {
        if (qTokens.has(t)) score += 40;
        else if (qTokens.has(`${t}s`) || (t.endsWith("s") && qTokens.has(t.slice(0, -1))))
          score += 30;
      }
    }
    if (score > 0 && (!best || score > best.score)) best = { id: c.id, name: c.name, score };
  }
  return best;
}
