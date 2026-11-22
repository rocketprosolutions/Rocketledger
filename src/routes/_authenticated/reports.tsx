import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { Download, FileBarChart } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, moneyShort, monthLabel, monthKey, isSameMonth } from "@/lib/finance/money";
import {
  monthIncome,
  monthExpenses,
  expensesByGroup,
  annualSummary,
  currentYearMonth,
  netWorth,
  totalDebt,
  totalSavings,
  billStatus,
  upcomingBills,
  overdueBills,
} from "@/lib/finance/selectors";
import type { Bill } from "@/lib/finance/types";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { IncomeExpenseBar, CategoryDonut, useLastNMonths } from "@/components/finance/charts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

const BILL_STATUS_META: Record<string, { label: string; cls: string }> = {
  upcoming: { label: "Upcoming", cls: "bg-muted text-muted-foreground" },
  "due-soon": { label: "Due Soon", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  "due-today": { label: "Due Today", cls: "bg-orange-500/15 text-orange-600 dark:text-orange-400" },
  overdue: { label: "Overdue", cls: "bg-destructive/15 text-destructive" },
  paid: { label: "Paid", cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  skipped: { label: "Skipped", cls: "bg-muted text-muted-foreground" },
};

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({
    meta: [
      { title: "Reports & Analytics — MyFinance Pro" },
      {
        name: "description",
        content: "Interactive financial reports with charts, comparisons, and CSV export.",
      },
      { property: "og:title", content: "Reports & Analytics — MyFinance Pro" },
      { property: "og:description", content: "Financial reports and analytics." },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { state } = useFinance();
  const [year, setYear] = useState(currentYearMonth().year);
  const [reportType, setReportType] = useState("annual");
  const months = useLastNMonths(12);
  const annual = useMemo(() => annualSummary(state, year), [state, year]);

  const ieData = months.map((m) => ({
    label: m.label,
    income: monthIncome(state, m.year, m.month).received,
    expenses: monthExpenses(state, m.year, m.month),
  }));

  const groupData = useMemo(() => {
    const palette: string[] = [
      "var(--color-chart-1)",
      "var(--color-chart-2)",
      "var(--color-chart-3)",
      "var(--color-chart-4)",
      "var(--color-chart-5)",
    ];
    return expensesByGroup(state, currentYearMonth().year, currentYearMonth().month).map(
      (g, i) => ({
        name: g.group,
        value: g.amount,
        color: palette[i % palette.length] ?? "var(--color-chart-1)",
      }),
    );
  }, [state]);

  const annualData = months.map((m) => ({
    label: m.label,
    value: monthExpenses(state, m.year, m.month),
  }));

  const exportAnnual = () => {
    const rows = [["Month", "Income", "Expenses", "Net"]];
    for (let i = 0; i < 12; i++) {
      const d = new Date(year, i, 1);
      const inc = monthIncome(state, d.getFullYear(), d.getMonth()).received;
      const exp = monthExpenses(state, d.getFullYear(), d.getMonth());
      rows.push([
        monthLabel(year, i),
        (inc / 100).toFixed(2),
        (exp / 100).toFixed(2),
        ((inc - exp) / 100).toFixed(2),
      ]);
    }
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `financial-report-${year}.csv`;
    a.click();
    toast.success("Exported report");
  };

  return (
    <AppLayout
      title="Reports & Analytics"
      description="Interactive financial reports"
      actions={
        <Button size="sm" variant="outline" onClick={exportAnnual}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-[100px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 5 }, (_, i) => currentYearMonth().year - 2 + i).map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Annual Income" value={money(annual.totalIncome)} tone="positive" />
        <StatCard label="Annual Spending" value={money(annual.totalSpending)} tone="negative" />
        <StatCard
          label="Net Cash Flow"
          value={money(annual.netCashFlow)}
          tone={annual.netCashFlow >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Net Worth"
          value={money(netWorth(state))}
          tone={netWorth(state) >= 0 ? "positive" : "negative"}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Debt Reduction" value={money(annual.debtReduction)} tone="positive" />
        <StatCard label="Savings Added" value={money(annual.savingsContrib)} tone="positive" />
        <StatCard label="Total Debt" value={money(totalDebt(state))} tone="negative" />
        <StatCard label="Total Savings" value={money(totalSavings(state))} tone="positive" />
      </div>

      <div className="mt-6">
        <Tabs value={reportType} onValueChange={setReportType}>
          <TabsList className="flex-wrap">
            <TabsTrigger value="annual">Annual Summary</TabsTrigger>
            <TabsTrigger value="income">Income</TabsTrigger>
            <TabsTrigger value="expense">Expense</TabsTrigger>
            <TabsTrigger value="networth">Net Worth</TabsTrigger>
            <TabsTrigger value="bills">Bills</TabsTrigger>
            <TabsTrigger value="subs">Subscriptions</TabsTrigger>
          </TabsList>
          <TabsContent value="annual">
            <div className="grid gap-4 lg:grid-cols-2">
              <SectionCard
                title="Monthly Income vs Expenses"
                action={<Badge variant="secondary">{year}</Badge>}
              >
                <IncomeExpenseBar data={ieData} />
              </SectionCard>
              <SectionCard title="Annual Breakdown">
                <div className="space-y-2 text-sm">
                  <Row label="Total annual income" value={money(annual.totalIncome)} />
                  <Row label="Total annual spending" value={money(annual.totalSpending)} />
                  <Row
                    label="Net cash flow"
                    value={money(annual.netCashFlow)}
                    tone={annual.netCashFlow >= 0 ? "positive" : "negative"}
                  />
                  <Row label="Debt paid down" value={money(annual.debtReduction)} tone="positive" />
                  <Row
                    label="Savings contributions"
                    value={money(annual.savingsContrib)}
                    tone="positive"
                  />
                  <Row
                    label="Highest income month"
                    value={annual.highestMonth >= 0 ? monthLabel(year, annual.highestMonth) : "—"}
                  />
                  <Row
                    label="Lowest income month"
                    value={annual.lowestMonth >= 0 ? monthLabel(year, annual.lowestMonth) : "—"}
                  />
                </div>
                <div className="mt-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
                    Top Categories
                  </h4>
                  {annual.topCats.length ? (
                    <div className="space-y-1.5">
                      {annual.topCats.map((c, i) => (
                        <div key={i} className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{c.name}</span>
                          <span className="font-medium tabular-nums">{money(c.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">No spending data for {year}</div>
                  )}
                </div>
              </SectionCard>
            </div>
          </TabsContent>
          <TabsContent value="income">
            <SectionCard title="Income by Month">
              <IncomeExpenseBar data={ieData} />
            </SectionCard>
          </TabsContent>
          <TabsContent value="expense">
            <div className="grid gap-4 lg:grid-cols-2">
              <SectionCard title="Spending by Group (Current Month)">
                {groupData.length ? (
                  <CategoryDonut data={groupData} />
                ) : (
                  <EmptyMini text="No spending this month" />
                )}
              </SectionCard>
              <SectionCard title="Annual Spending Trend">
                <CategoryDonut
                  data={annual.topCats.map((c, i) => ({
                    name: c.name,
                    value: c.amount,
                    color:
                      (
                        [
                          "var(--color-chart-1)",
                          "var(--color-chart-2)",
                          "var(--color-chart-3)",
                          "var(--color-chart-4)",
                          "var(--color-chart-5)",
                        ] as string[]
                      )[i % 5] ?? "var(--color-chart-1)",
                  }))}
                />
              </SectionCard>
            </div>
          </TabsContent>
          <TabsContent value="networth">
            <SectionCard title="Net Worth Snapshot">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-muted p-4">
                  <div className="text-xs text-muted-foreground">Assets</div>
                  <div className="text-xl font-bold text-success">
                    {money(netWorth(state) + totalDebt(state))}
                  </div>
                </div>
                <div className="rounded-lg bg-muted p-4">
                  <div className="text-xs text-muted-foreground">Liabilities</div>
                  <div className="text-xl font-bold text-destructive">
                    {money(totalDebt(state))}
                  </div>
                </div>
                <div className="rounded-lg bg-muted p-4">
                  <div className="text-xs text-muted-foreground">Net Worth</div>
                  <div
                    className={`text-xl font-bold ${netWorth(state) >= 0 ? "text-success" : "text-destructive"}`}
                  >
                    {money(netWorth(state))}
                  </div>
                </div>
              </div>
            </SectionCard>
          </TabsContent>
          <TabsContent value="bills">
            <BillsReport state={state} />
          </TabsContent>
          <TabsContent value="subs">
            <SectionCard title="Subscription Spending">
              <SubReport state={state} />
            </SectionCard>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

function BillsReport({ state }: { state: ReturnType<typeof useFinance>["state"] }) {
  const { year } = currentYearMonth();
  const bills = state.bills;
  const upcoming = upcomingBills(state, 30);
  const overdue = overdueBills(state);
  const paidThisYear = bills.filter(
    (b) => b.status === "paid" && new Date(b.dueDate + "T00:00:00").getFullYear() === year,
  );

  const totalUpcoming = upcoming.reduce((s, b) => s + b.amountDue, 0);
  const totalOverdue = overdue.reduce((s, b) => s + b.amountDue, 0);
  const totalPaid = paidThisYear.reduce((s, b) => s + b.amountDue, 0);

  // Annualize each recurring SERIES once (not every generated occurrence),
  // plus one-time/irregular bills individually. This is the true yearly load.
  const seriesForAnnual = uniqueBillSeries(
    bills.filter((b) => b.status !== "paid" && b.status !== "skipped"),
  );
  const annualized = seriesForAnnual.reduce((s, b) => s + annualizedBill(b), 0);

  const byStatus = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of bills) {
      const st = billStatus(b);
      map.set(st, (map.get(st) || 0) + b.amountDue);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [bills]);

  const byFrequency = useMemo(() => {
    const map = new Map<string, { count: number; annual: number }>();
    // Count series (not occurrences) so the annual load isn't multiplied by
    // the number of generated upcoming rows.
    for (const b of uniqueBillSeries(bills.filter((b) => b.status !== "skipped"))) {
      const annual = annualizedBill(b);
      const cur = map.get(b.frequency) || { count: 0, annual: 0 };
      cur.count += 1;
      cur.annual += annual;
      map.set(b.frequency, cur);
    }
    return [...map.entries()].sort((a, b) => b[1].annual - a[1].annual);
  }, [bills]);

  if (!bills.length)
    return (
      <EmptyState
        title="No bills tracked"
        description="Add bills and subscriptions on the Bills page to see them reported here."
      />
    );

  const exportBills = () => {
    const rows = [["Name", "Payee", "Amount Due", "Due Date", "Frequency", "Status", "Annualized"]];
    for (const b of [...bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate))) {
      rows.push([
        b.name,
        b.payee,
        (b.amountDue / 100).toFixed(2),
        b.dueDate,
        b.frequency,
        BILL_STATUS_META[billStatus(b)]?.label || billStatus(b),
        (annualizedBill(b) / 100).toFixed(2),
      ]);
    }
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `bills-report-${year}.csv`;
    a.click();
    toast.success("Exported bills report");
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" variant="outline" onClick={exportBills}>
          <Download className="h-4 w-4" /> Export Bills CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Upcoming (30d)" value={money(totalUpcoming)} tone="default" />
        <StatCard label="Overdue" value={money(totalOverdue)} tone="negative" />
        <StatCard label="Paid This Year" value={money(totalPaid)} tone="positive" />
        <StatCard label="Annualized Bill Load" value={money(annualized)} tone="default" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Bills by Status">
          {byStatus.length ? (
            <div className="space-y-2">
              {byStatus.map(([st, amt]) => {
                const meta = BILL_STATUS_META[st] || { label: st, cls: "" };
                return (
                  <div
                    key={st}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                  >
                    <Badge variant="secondary" className={meta.cls}>
                      {meta.label}
                    </Badge>
                    <span className="font-semibold tabular-nums text-foreground">{money(amt)}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyMini text="No bills" />
          )}
        </SectionCard>

        <SectionCard title="Bills by Frequency">
          {byFrequency.length ? (
            <div className="space-y-2">
              {byFrequency.map(([freq, info]) => (
                <div
                  key={freq}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div>
                    <div className="text-sm font-medium capitalize text-foreground">{freq}</div>
                    <div className="text-xs text-muted-foreground">
                      {info.count} bill{info.count > 1 ? "s" : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {money(info.annual)}/yr
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {money(Math.round(info.annual / 12))}/mo
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyMini text="No bills" />
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Upcoming Bills (Next 30 Days)"
        action={<Badge variant="secondary">{upcoming.length} due</Badge>}
      >
        {upcoming.length ? (
          <div className="space-y-2">
            {upcoming.map((b) => {
              const meta = BILL_STATUS_META[billStatus(b)] || { label: billStatus(b), cls: "" };
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{b.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {b.payee} · due {new Date(b.dueDate + "T00:00:00").toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className={meta.cls}>
                      {meta.label}
                    </Badge>
                    <span className="font-semibold tabular-nums text-foreground">
                      {money(b.amountDue)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyMini text="No bills due in the next 30 days" />
        )}
      </SectionCard>

      <SectionCard title="All Bills">
        <div className="space-y-2">
          {[...bills]
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
            .map((b) => {
              const meta = BILL_STATUS_META[billStatus(b)] || { label: billStatus(b), cls: "" };
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{b.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {b.payee} · {b.frequency} · {b.autopay ? "autopay" : "manual"}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className={meta.cls}>
                      {meta.label}
                    </Badge>
                    <div className="text-right">
                      <div className="text-sm font-semibold tabular-nums text-foreground">
                        {money(b.amountDue)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {money(annualizedBill(b))}/yr
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </SectionCard>
    </div>
  );
}

function annualizedBill(b: Bill): number {
  // Frequency keys must match the `Frequency` type exactly (semimonthly, no hyphen).
  const perYear: Record<string, number> = {
    weekly: 52,
    biweekly: 26,
    semimonthly: 24,
    monthly: 12,
    quarterly: 4,
    annual: 1,
    "one-time": 0,
    irregular: 0,
  };
  return Math.round(b.amountDue * (perYear[b.frequency] ?? 0));
}

// A recurring bill series is represented by many generated occurrence records
// that share name/payee/amount/frequency. Annualizing each occurrence would
// multiply the per-period amount by the yearly count AND by the number of
// generated rows, grossly inflating the total. Collapse each series to a
// single representative bill (the earliest live occurrence) before
// annualizing. One-time / irregular bills are kept individual (keyed by id).
function billSeriesKey(b: Bill): string {
  if (b.frequency === "one-time" || b.frequency === "irregular") return `id:${b.id}`;
  return `series:${b.name}|${b.payee}|${b.amountDue}|${b.frequency}`;
}

function uniqueBillSeries(bills: Bill[]): Bill[] {
  const map = new Map<string, Bill>();
  for (const b of bills) {
    const key = billSeriesKey(b);
    const existing = map.get(key);
    // Keep the earliest due-date occurrence as the series representative.
    if (!existing || b.dueDate < existing.dueDate) map.set(key, b);
  }
  return [...map.values()];
}

function SubReport({ state }: { state: ReturnType<typeof useFinance>["state"] }) {
  const subs = uniqueBillSeries(
    state.bills.filter(
      (b) =>
        (b.frequency === "monthly" || b.frequency === "annual" || b.frequency === "quarterly") &&
        b.status !== "skipped",
    ),
  );
  if (!subs.length)
    return (
      <EmptyState
        title="No subscriptions"
        description="Add recurring bills to see your annual subscription cost."
      />
    );
  const annual = subs.reduce((s, b) => s + annualizedBill(b), 0);
  const monthly = Math.round(annual / 12);
  const autopay = subs.filter((b) => b.autopay);
  const autopayAnnual = autopay.reduce((s, b) => s + annualizedBill(b), 0);

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="rounded-lg bg-muted p-3">
          <div className="text-xs text-muted-foreground">Annual cost</div>
          <div className="text-lg font-bold text-foreground">{money(annual)}</div>
        </div>
        <div className="rounded-lg bg-muted p-3">
          <div className="text-xs text-muted-foreground">Monthly equivalent</div>
          <div className="text-lg font-bold text-foreground">{money(monthly)}</div>
        </div>
        <div className="col-span-2 rounded-lg bg-muted p-3 lg:col-span-1">
          <div className="text-xs text-muted-foreground">On autopay</div>
          <div className="text-lg font-bold text-foreground">
            {autopay.length}/{subs.length} · {money(autopayAnnual)}/yr
          </div>
        </div>
      </div>
      <div className="space-y-2">
        {[...subs]
          .sort((a, b) => annualizedBill(b) - annualizedBill(a))
          .map((b) => {
            const meta = BILL_STATUS_META[billStatus(b)] || { label: billStatus(b), cls: "" };
            return (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">
                    {b.name}
                    {b.autopay && (
                      <span className="ml-2 text-xs text-muted-foreground">(autopay)</span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {b.payee} · {b.frequency}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant="secondary" className={meta.cls}>
                    {meta.label}
                  </Badge>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {money(b.amountDue)}
                      {b.frequency === "annual"
                        ? "/yr"
                        : b.frequency === "quarterly"
                          ? "/qtr"
                          : "/mo"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {money(annualizedBill(b))}/yr
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "positive" | "negative";
}) {
  const c =
    tone === "positive"
      ? "text-success"
      : tone === "negative"
        ? "text-destructive"
        : "text-foreground";
  return (
    <div className="flex items-center justify-between border-b border-border pb-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold tabular-nums ${c}`}>{value}</span>
    </div>
  );
}

function EmptyMini({ text }: { text: string }) {
  return (
    <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

void FileBarChart;
void moneyShort;
void monthKey;
void isSameMonth;
