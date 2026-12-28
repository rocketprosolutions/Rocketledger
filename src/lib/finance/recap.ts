// Monthly recap — compares last month vs this month across income received,
// expenses, savings contributions, debt reduction, and net worth change.
// All figures are derived from stored records so the recap is always live.
//
// Income and expenses come from the LEDGER (via `flowTotals`), the same engine
// the dashboard's Total Income / Total Expenses cards use. They used to come
// from `monthExpenses`, which sums every bill's linked expense record —
// including bills that have not been paid yet — so the recap reported $2,571.93
// of December expenses beside a Total Expenses card reading $1,034.93.
import type { FinanceState } from "./types";
import { currentYearMonth, netWorth, totalDebt } from "./selectors";
import { flowTotals, monthRange } from "./dashboard-metrics";

export interface RecapRow {
  label: string;
  thisMonth: number;
  lastMonth: number;
  delta: number;
  pct: number; // -100..+inf, NaN if lastMonth is 0
  goodWhenUp: boolean;
}

export function monthlyRecap(state: FinanceState): {
  rows: RecapRow[];
  hasData: boolean;
} {
  const { year, month } = currentYearMonth();
  const last = new Date(year, month - 1, 1);
  const ly = last.getFullYear();
  const lm = last.getMonth();

  const thisFlow = flowTotals(state, monthRange(year, month));
  const lastFlow = flowTotals(state, monthRange(ly, lm));
  const thisInc = thisFlow.income;
  const lastInc = lastFlow.income;
  const thisExp = thisFlow.expenses;
  const lastExp = lastFlow.expenses;

  // Savings contributions this/last month
  const inMonth = (d: string, y: number, m: number) => {
    const dt = new Date(d + "T00:00:00");
    return dt.getFullYear() === y && dt.getMonth() === m;
  };
  const thisSav = state.savingsContributions
    .filter((c) => inMonth(c.date, year, month))
    .reduce((s, c) => s + c.amount, 0);
  const lastSav = state.savingsContributions
    .filter((c) => inMonth(c.date, ly, lm))
    .reduce((s, c) => s + c.amount, 0);

  // Debt reduction = sum of debt payment principals this/last month
  const thisDebtRed = state.debtPayments
    .filter((p) => inMonth(p.date, year, month))
    .reduce((s, p) => s + p.principal, 0);
  const lastDebtRed = state.debtPayments
    .filter((p) => inMonth(p.date, ly, lm))
    .reduce((s, p) => s + p.principal, 0);

  // Net worth: current snapshot vs an approximate "last month" snapshot.
  // We approximate last month's net worth as current minus the debt paid down
  // this month and minus this month's net cash flow (income - expenses).
  const nwNow = netWorth(state);
  const nwLastApprox = nwNow - (thisInc - thisExp) + thisDebtRed;

  const pct = (cur: number, prev: number) =>
    prev === 0 ? NaN : ((cur - prev) / Math.abs(prev)) * 100;

  const rows: RecapRow[] = [
    {
      label: "Income received",
      thisMonth: thisInc,
      lastMonth: lastInc,
      delta: thisInc - lastInc,
      pct: pct(thisInc, lastInc),
      goodWhenUp: true,
    },
    {
      label: "Expenses",
      thisMonth: thisExp,
      lastMonth: lastExp,
      delta: thisExp - lastExp,
      pct: pct(thisExp, lastExp),
      goodWhenUp: false,
    },
    {
      label: "Savings contributed",
      thisMonth: thisSav,
      lastMonth: lastSav,
      delta: thisSav - lastSav,
      pct: pct(thisSav, lastSav),
      goodWhenUp: true,
    },
    {
      label: "Debt paid down",
      thisMonth: thisDebtRed,
      lastMonth: lastDebtRed,
      delta: thisDebtRed - lastDebtRed,
      pct: pct(thisDebtRed, lastDebtRed),
      goodWhenUp: true,
    },
    {
      label: "Net worth (approx)",
      thisMonth: nwNow,
      lastMonth: nwLastApprox,
      delta: nwNow - nwLastApprox,
      pct: pct(nwNow, nwLastApprox),
      goodWhenUp: true,
    },
  ];

  const hasData =
    thisInc > 0 || lastInc > 0 || thisExp > 0 || lastExp > 0 || thisDebtRed > 0 || lastDebtRed > 0;

  void totalDebt;
  return { rows, hasData };
}
