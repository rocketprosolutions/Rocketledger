// Dashboard alerts — deterministic, deduplicated financial warnings.
//
// Every alert is derived from the same forecast/ledger engine the rest of the
// app uses, so the dashboard can never disagree with the ledger. Each alert has
// a stable id so a dismissal sticks across reloads, and a route so the user can
// jump straight to the record that needs attention.

import type { FinanceState } from "./types";
import { isBillPaid } from "./bill-status";
import { daysBetween, money, shortDate, todayISO } from "./money";
import { safeToSpend } from "./forecast-metrics";

export type AlertSeverity = "critical" | "warning" | "info";

export interface DashboardAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  to?: string;
  amount?: number;
}

export interface AlertOptions {
  accountId?: string | null;
  horizonDays?: number;
  minReserve?: number | null;
  highSpendMultiplier?: number;
  /** Forecast across every account, matching the dashboard's "All accounts"
   *  scope. Without it the reserve/negative-balance alert silently forecast a
   *  single default account and reported a different low than the card above
   *  it ($1,599 vs $1,528 on the same day). */
  allAccounts?: boolean;
}

function monthKeyOf(iso: string): string {
  return iso.slice(0, 7);
}

export function generateDashboardAlerts(
  state: FinanceState,
  opts: AlertOptions = {},
): DashboardAlert[] {
  const today = todayISO();
  const alerts: DashboardAlert[] = [];
  const seen = new Set<string>();
  const push = (a: DashboardAlert) => {
    if (seen.has(a.id)) return;
    seen.add(a.id);
    alerts.push(a);
  };

  // 1. Projected negative balance inside the forecast window.
  const forecast = safeToSpend(state, {
    accountId: opts.accountId ?? null,
    horizonDays: opts.horizonDays ?? 30,
    minReserve: opts.minReserve ?? null,
    allAccounts: opts.allAccounts ?? false,
  });
  if (forecast.lowest < 0 && forecast.lowestDate) {
    push({
      id: `negative-${forecast.lowestDate}`,
      severity: "critical",
      title: "Projected negative balance",
      detail: `Your balance is projected to reach ${money(forecast.lowest)} on ${shortDate(
        forecast.lowestDate,
      )}.`,
      to: "/forecast",
      amount: forecast.lowest,
    });
  } else if (forecast.lowest < forecast.minReserve && forecast.lowestDate) {
    push({
      id: `reserve-${forecast.lowestDate}`,
      severity: "warning",
      title: "Below your cash reserve",
      detail: `Balance dips to ${money(forecast.lowest)} on ${shortDate(
        forecast.lowestDate,
      )}, under your ${money(forecast.minReserve)} reserve.`,
      to: "/forecast",
      amount: forecast.lowest,
    });
  }

  // 2. Overdue bills.
  const overdue = state.bills.filter(
    (b) => !isBillPaid(b) && b.status !== "skipped" && b.dueDate < today,
  );
  if (overdue.length) {
    const total = overdue.reduce((s, b) => s + b.amountDue, 0);
    push({
      id: `overdue-${overdue.length}`,
      severity: "critical",
      title: `${overdue.length} overdue bill${overdue.length === 1 ? "" : "s"}`,
      detail: `${money(total)} past due — ${overdue
        .slice(0, 3)
        .map((b) => b.name)
        .join(", ")}${overdue.length > 3 ? "…" : ""}.`,
      to: "/bills",
      amount: total,
    });
  }

  // 3. Expected income that hasn't been confirmed received.
  const uncertain = state.income.filter((i) => i.status === "expected" || i.status === "overdue");
  if (uncertain.length) {
    const total = uncertain.reduce(
      (s, i) => s + (i.grossAmount - i.taxesWithheld - i.otherDeductions),
      0,
    );
    push({
      id: `uncertain-income-${uncertain.length}`,
      severity: "info",
      title: "Unconfirmed expected income",
      detail: `${money(total)} across ${uncertain.length} record${
        uncertain.length === 1 ? "" : "s"
      } is still expected, not received.`,
      to: "/income",
      amount: total,
    });
  }

  // 4. Budget categories over their limit this month.
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const budget = state.budgets.find((b) => b.year === year && b.month === month && !b.memberId);
  if (budget) {
    const spentByCat = new Map<string, number>();
    for (const e of state.expenses) {
      const d = new Date(e.date + "T00:00:00");
      if (d.getFullYear() !== year || d.getMonth() !== month) continue;
      spentByCat.set(e.categoryId, (spentByCat.get(e.categoryId) ?? 0) + e.amount);
    }
    const over = budget.lines.filter((l) => (spentByCat.get(l.categoryId) ?? 0) > l.amount);
    if (over.length) {
      push({
        id: `budget-over-${over.length}`,
        severity: "warning",
        title: `${over.length} budget categor${over.length === 1 ? "y" : "ies"} over limit`,
        detail: over
          .slice(0, 3)
          .map((l) => {
            const name = state.categories.find((c) => c.id === l.categoryId)?.name ?? "Category";
            return `${name} ${money((spentByCat.get(l.categoryId) ?? 0) - l.amount)} over`;
          })
          .join(" · "),
        to: "/budget",
      });
    }
  }

  // 5. Unusually high spending in a category vs the prior three months.
  const mult = opts.highSpendMultiplier ?? 1.5;
  const thisMonth = `${year}-${String(month + 1).padStart(2, "0")}`;
  const priorMonths: string[] = [];
  for (let i = 1; i <= 3; i++) {
    const d = new Date(year, month - i, 1);
    priorMonths.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const currentByCat = new Map<string, number>();
  const priorByCat = new Map<string, number>();
  for (const e of state.expenses) {
    const key = monthKeyOf(e.date);
    if (key === thisMonth) {
      currentByCat.set(e.categoryId, (currentByCat.get(e.categoryId) ?? 0) + e.amount);
    } else if (priorMonths.includes(key)) {
      priorByCat.set(e.categoryId, (priorByCat.get(e.categoryId) ?? 0) + e.amount);
    }
  }
  for (const [catId, spend] of currentByCat) {
    const prior = priorByCat.get(catId) ?? 0;
    const avg = prior / 3;
    if (avg > 0 && spend > avg * mult && spend - avg > 5000) {
      const name = state.categories.find((c) => c.id === catId)?.name ?? "A category";
      push({
        id: `high-spend-${catId}`,
        severity: "info",
        title: `${name} spending is high`,
        detail: `${money(spend)} this month vs ${money(Math.round(avg))} average.`,
        to: "/expenses",
        amount: spend,
      });
      break; // one high-spend alert at a time — avoid a wall of duplicates
    }
  }

  // 6. Debt minimums due within 7 days.
  const debtDue = state.debts.filter(
    (d) => d.currentBalance > 0 && d.dueDate >= today && daysBetween(today, d.dueDate) <= 7,
  );
  if (debtDue.length) {
    const total = debtDue.reduce((s, d) => s + d.minimumPayment, 0);
    push({
      id: `debt-due-${debtDue.length}`,
      severity: "warning",
      title: `${debtDue.length} debt payment${debtDue.length === 1 ? "" : "s"} due soon`,
      detail: `${money(total)} in minimums — ${debtDue
        .slice(0, 3)
        .map((d) => d.nickname)
        .join(", ")}.`,
      to: "/debt",
      amount: total,
    });
  }

  // 7. Possible duplicate expenses (same amount within 3 days).
  const byAmount = new Map<number, { id: string; date: string; name: string }[]>();
  for (const e of state.expenses) {
    const list = byAmount.get(e.amount) ?? [];
    list.push({ id: e.id, date: e.date, name: e.name });
    byAmount.set(e.amount, list);
  }
  for (const [, list] of byAmount) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      if (!prev || !cur) continue;
      if (Math.abs(daysBetween(prev.date, cur.date)) <= 3) {
        push({
          id: `duplicate-${cur.id}`,
          severity: "info",
          title: "Possible duplicate expense",
          detail: `"${cur.name}" appears twice within 3 days.`,
          to: "/expenses",
        });
        break;
      }
    }
    if (alerts.some((a) => a.id.startsWith("duplicate-"))) break;
  }

  // 8. Estimated tax reserve not yet covered.
  const reservePct =
    (state.preferences.taxReservePercent ?? 0) + (state.preferences.stateTaxReservePercent ?? 0);
  if (reservePct > 0) {
    const receivedYTD = state.income
      .filter(
        (i) => i.status === "received" && (i.actualDate ?? i.expectedDate).startsWith(String(year)),
      )
      .reduce((s, i) => s + (i.grossAmount - i.taxesWithheld - i.otherDeductions), 0);
    const paid = state.taxPayments.filter((t) => t.year === year).reduce((s, t) => s + t.amount, 0);
    const owed = Math.round((receivedYTD * reservePct) / 100) - paid;
    if (owed > 10000) {
      push({
        id: `tax-reserve-${year}`,
        severity: "warning",
        title: "Estimated tax reserve shortfall",
        detail: `${money(owed)} of your ${reservePct}% reserve is not yet set aside for ${year}.`,
        to: "/tax",
        amount: owed,
      });
    }
  }

  // 9. Accounts that haven't been reconciled in 30+ days.
  const stale = state.accounts.filter((a) => {
    if (!a.active) return false;
    const history = a.balanceHistory ?? [];
    const last = history.length
      ? history.reduce((latest, s) => (s.date > latest ? s.date : latest), history[0]!.date)
      : a.balanceAsOf;
    return daysBetween(last, today) > 30;
  });
  if (stale.length) {
    push({
      id: `reconcile-${stale.length}`,
      severity: "info",
      title: `${stale.length} account${stale.length === 1 ? "" : "s"} need reconciliation`,
      detail: `No balance update in over 30 days — ${stale
        .slice(0, 3)
        .map((a) => a.name)
        .join(", ")}.`,
      to: "/accounts",
    });
  }

  const rank: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
