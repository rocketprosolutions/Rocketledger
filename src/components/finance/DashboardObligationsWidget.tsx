// Dashboard financial obligations widget.
//
// A single glance at what is owed and what is coming in: bills inside 7 and 30
// days, anything already overdue, expected income, upcoming debt minimums, and
// the bills that land before the next expected paycheck.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CreditCard,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { money, shortDate, todayISO, daysBetween } from "@/lib/finance/money";
import { useFinance } from "@/lib/finance/store";
import { isBillPaid } from "@/lib/finance/bill-status";
import { SectionCard } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function DashboardObligationsWidget() {
  const { state } = useFinance();
  const today = todayISO();

  const data = useMemo(() => {
    const unpaid = state.bills
      .filter((b) => !isBillPaid(b) && b.status !== "skipped")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const overdue = unpaid.filter((b) => b.dueDate < today);
    const due7 = unpaid.filter((b) => b.dueDate >= today && daysBetween(today, b.dueDate) <= 7);
    const due30 = unpaid.filter((b) => b.dueDate >= today && daysBetween(today, b.dueDate) <= 30);

    const expectedIncome = state.income
      .filter((i) => i.status === "expected" || i.status === "overdue")
      .sort((a, b) => a.expectedDate.localeCompare(b.expectedDate));
    const nextIncome = expectedIncome[0] ?? null;

    const beforeNextIncome = nextIncome
      ? unpaid.filter((b) => b.dueDate <= nextIncome.expectedDate)
      : [];

    const debtDue = [...state.debts]
      .filter((d) => d.currentBalance > 0)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 4);

    const totalObligations =
      unpaid.reduce((sum, b) => sum + b.amountDue, 0) +
      debtDue.reduce((sum, d) => sum + d.minimumPayment, 0);

    const expectedIn = expectedIncome.reduce(
      (sum, i) => sum + (i.grossAmount - i.taxesWithheld - i.otherDeductions),
      0,
    );

    return {
      overdue,
      due7,
      due30,
      expectedIncome,
      nextIncome,
      beforeNextIncome,
      debtDue,
      totalObligations,
      expectedIn,
    };
  }, [state.bills, state.income, state.debts, today]);

  const sum = (list: { amountDue: number }[]) => list.reduce((s, b) => s + b.amountDue, 0);

  return (
    <SectionCard
      title="Financial Obligations"
      action={
        <Button size="sm" variant="ghost" className="h-7 text-xs" asChild>
          <Link to="/bills">
            All bills <ArrowRight className="ml-1 h-3 w-3" />
          </Link>
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Due 7 days
          </div>
          <div className="text-sm font-semibold tabular-nums text-foreground">
            {money(sum(data.due7))}
          </div>
          <div className="text-[11px] text-muted-foreground">{data.due7.length} bill(s)</div>
        </div>
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Due 30 days
          </div>
          <div className="text-sm font-semibold tabular-nums text-foreground">
            {money(sum(data.due30))}
          </div>
          <div className="text-[11px] text-muted-foreground">{data.due30.length} bill(s)</div>
        </div>
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Overdue</div>
          <div
            className={`text-sm font-semibold tabular-nums ${
              data.overdue.length ? "text-destructive" : "text-foreground"
            }`}
          >
            {money(sum(data.overdue))}
          </div>
          <div className="text-[11px] text-muted-foreground">{data.overdue.length} bill(s)</div>
        </div>
        <div className="rounded-lg border border-border px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Total owed
          </div>
          <div className="text-sm font-semibold tabular-nums text-foreground">
            {money(data.totalObligations)}
          </div>
          <div className="text-[11px] text-muted-foreground">bills + minimums</div>
        </div>
      </div>

      {data.overdue.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {data.overdue.length} overdue bill{data.overdue.length === 1 ? "" : "s"} —{" "}
            {data.overdue
              .slice(0, 3)
              .map((b) => b.name)
              .join(", ")}
            {data.overdue.length > 3 ? "…" : ""}
          </span>
        </div>
      )}

      <div className="mt-3 space-y-3">
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <Receipt className="h-3 w-3" /> Next bills
          </div>
          {data.due30.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nothing due in the next 30 days.</p>
          ) : (
            <ul className="space-y-1">
              {data.due30.slice(0, 4).map((b) => (
                <li key={b.id} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-foreground">{b.name}</span>
                  <span className="shrink-0 text-muted-foreground">{shortDate(b.dueDate)}</span>
                  <span className="shrink-0 tabular-nums text-foreground">
                    {money(b.amountDue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <TrendingUp className="h-3 w-3" /> Expected income
          </div>
          {data.expectedIncome.length === 0 ? (
            <p className="text-xs text-muted-foreground">No expected income recorded.</p>
          ) : (
            <ul className="space-y-1">
              {data.expectedIncome.slice(0, 3).map((i) => (
                <li key={i.id} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-foreground">{i.source}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {shortDate(i.expectedDate)}
                  </span>
                  <span className="shrink-0 tabular-nums text-success">
                    {money(i.grossAmount - i.taxesWithheld - i.otherDeductions)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {data.debtDue.length > 0 && (
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <CreditCard className="h-3 w-3" /> Debt minimums
            </div>
            <ul className="space-y-1">
              {data.debtDue.map((d) => (
                <li key={d.id} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-foreground">{d.nickname}</span>
                  <span className="shrink-0 text-muted-foreground">{shortDate(d.dueDate)}</span>
                  <span className="shrink-0 tabular-nums text-foreground">
                    {money(d.minimumPayment)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {data.nextIncome && data.beforeNextIncome.length > 0 && (
          <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-warning">
              <CalendarClock className="h-3 w-3" /> Due before next income
            </div>
            <p className="mt-0.5 text-xs text-foreground">
              {money(sum(data.beforeNextIncome))} in {data.beforeNextIncome.length} bill(s) lands
              before {data.nextIncome.source} on {shortDate(data.nextIncome.expectedDate)}.
            </p>
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-border pt-2">
          <Badge variant="secondary" className="text-[10px]">
            Expected in {money(data.expectedIn)}
          </Badge>
          <div className="flex-1" />
          <Button size="sm" variant="ghost" className="h-7 text-xs" asChild>
            <Link to="/debt">Debt</Link>
          </Button>
          <Button size="sm" variant="ghost" className="h-7 text-xs" asChild>
            <Link to="/income">Income</Link>
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}
