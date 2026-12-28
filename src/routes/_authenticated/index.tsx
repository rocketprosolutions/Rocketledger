import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  TrendingUp,
  TrendingDown,
  Receipt,
  CreditCard,
  Plus,
  ArrowLeftRight,
  Target,
  Calendar as CalIcon,
  AlertCircle,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, daysBetween, todayISO, monthLabel, monthKey } from "@/lib/finance/money";
import { DashboardSpendingCard } from "@/components/finance/DashboardSpendingCard";
import { useDashboardRange } from "@/components/finance/DashboardPeriodBar";
import { flowTotals, flowTotalsByMonth } from "@/lib/finance/dashboard-metrics";
import {
  monthExpenses,
  upcomingBills,
  overdueBills,
  budgetUtilization,
  debtToIncome,
  emergencyFundCoverage,
  essentialMonthlyExpenses,
  currentYearMonth,
  lowestProjectedCash,
  getBudget,
  budgetTotal,
  budgetLineStatus,
} from "@/lib/finance/selectors";
import { cashRunwayDays, cashRunwayLabel } from "@/lib/finance/cash-runway";
import { useDashboardForecast } from "@/lib/finance/dashboard-forecast";
import {
  getDashboardCards,
  orderCards,
  setCardVisible,
  moveCard,
  resetDashboardCards,
  type DashboardCardId,
} from "@/lib/finance/dashboard-config";
import { AppLayout } from "@/components/finance/AppLayout";
import { DashboardBanners } from "@/components/finance/DashboardExtras";
import { DashboardCommandCenter } from "@/components/finance/DashboardCommandCenter";
import { DashboardPeriodBar } from "@/components/finance/DashboardPeriodBar";
import { DashboardForecastWidget } from "@/components/finance/DashboardForecastWidget";
import { DashboardAlertsWidget } from "@/components/finance/DashboardAlertsWidget";
import { DashboardObligationsWidget } from "@/components/finance/DashboardObligationsWidget";
import { UpcomingObligationsWidget } from "@/components/finance/UpcomingObligationsWidget";
import { FavoritesShelf } from "@/components/finance/FavoritesShelf";
import { AffordabilityDialog } from "@/components/finance/AffordabilityDialog";
import { SectionCard, EmptyState } from "@/components/finance/widgets";
import { PageSection, SectionJumpNav } from "@/components/finance/PageSection";
import { IncomeExpenseBar, CashFlowArea, useLastNMonths } from "@/components/finance/charts";
import {
  QuickAddIncome,
  QuickAddExpense,
  QuickAddDebt,
  QuickAddTransfer,
  QuickAddGoal,
} from "@/components/finance/quick-add";
import { QuickAddBill } from "@/components/finance/QuickAddBillDialog";
import { CustomizeDashboardDialog } from "@/components/finance/CustomizeDashboardDialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Dashboard — RocketLedger" },
      {
        name: "description",
        content:
          "Your personal financial command center: cash, income, expenses, bills, debt, and savings at a glance.",
      },
      { property: "og:title", content: "Dashboard — RocketLedger" },
      { property: "og:description", content: "Your personal financial command center." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { state, setState, loadDemo } = useFinance();
  const [quick, setQuick] = useState<
    null | "income" | "expense" | "bill" | "debt" | "transfer" | "goal"
  >(null);
  const [period, setPeriod] = useState<3 | 6 | 12>(6);
  const [customize, setCustomize] = useState(false);
  const [affordOpen, setAffordOpen] = useState(false);
  const { year, month } = currentYearMonth();
  const months = useLastNMonths(period);

  const cardConfig = useMemo(() => getDashboardCards(state), [state]);
  const cardVisible = (id: DashboardCardId) => cardConfig.find((c) => c.id === id)?.visible ?? true;
  /** Render a section's cards in the user's saved order. */
  const inOrder = (ids: DashboardCardId[]) => orderCards(cardConfig, ids).filter(cardVisible);

  // Reporting-range flows. Same engine the command center uses, so the
  // reporting figures below can never disagree with the selected period.
  const range = useDashboardRange();
  const flows = useMemo(() => flowTotals(state, range), [state, range]);

  const exp = monthExpenses(state, year, month);
  const upcoming = upcomingBills(state, 30);
  const overdue = overdueBills(state);
  const remainingBudget = budgetTotal(getBudget(state, year, month)) - exp;

  // Monthly trend bars, bucketed from the SAME ledger rows as the command
  // center's Total Income / Total Expenses cards. Summing `state.expenses`
  // instead counted unpaid bills as spending and dropped debt/savings/tax
  // payments and refunds, so the chart contradicted the cards above it.
  const monthlyFlows = useMemo(() => flowTotalsByMonth(state), [state]);
  const ieData = months.map((m) => {
    const f = monthlyFlows.get(monthKey(new Date(m.year, m.month, 1)));
    return { label: m.label, income: f?.income ?? 0, expenses: f?.expenses ?? 0 };
  });
  const periodIncome = ieData.reduce((s, d) => s + d.income, 0);
  const periodExpenses = ieData.reduce((s, d) => s + d.expenses, 0);
  const periodNet = periodIncome - periodExpenses;

  const forecastData = useDashboardForecast(state);

  const budget = getBudget(state, year, month);
  const budgetLines =
    budget?.lines.slice(0, 5).map((l) => ({
      ...budgetLineStatus(state, budget, l.categoryId),
      name: state.categories.find((c) => c.id === l.categoryId)?.name || "Other",
    })) || [];

  const dti = debtToIncome(state);
  const ef = emergencyFundCoverage(state);
  const essExp = essentialMonthlyExpenses(state);
  const runway = cashRunwayDays(state);
  const runwayLabel = cashRunwayLabel(state);

  if (state.accounts.length === 0 && !state.demoMode) {
    return (
      <AppLayout title="Dashboard" description="Your financial command center">
        <EmptyState
          title="Welcome to RocketLedger"
          description="Start by adding your financial accounts, or load demo data to explore the platform. All data is stored privately in your account."
          action={
            <div className="flex gap-2">
              <Button onClick={() => setQuick("income")}>Add your first income</Button>
              <Button variant="outline" onClick={loadDemo}>
                Load demo data
              </Button>
            </div>
          }
        />
        <QuickAddIncome
          open={quick === "income"}
          onOpenChange={(v) => setQuick(v ? "income" : null)}
        />
      </AppLayout>
    );
  }

  const aheadCards = inOrder(["forecastWidget", "alertsWidget"]);
  const obligationCards = inOrder(["obligationsWidget", "next7Days"]);
  const trendCards = inOrder(["incomeVsExpenses", "spendingByCategory"]);
  const healthCards = inOrder(["healthSnapshot", "budgetProgress"]);
  const billCards = inOrder(["upcomingBillsList", "overdueAlerts"]);

  return (
    <>
      <AppLayout
        title="Dashboard"
        description="Your financial command center"
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCustomize(true)}
              className="gap-1.5 px-2 sm:px-3"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Customize</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setQuick("expense")}
              className="hidden gap-1.5 sm:inline-flex"
            >
              <Plus className="h-4 w-4" /> Quick add
            </Button>
          </>
        }
      >
        <DashboardBanners />

        {/* Quick actions */}
        <div
          className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 touch-scroll"
          data-tour="dash-quickactions"
        >
          <QuickActionBtn
            icon={TrendingUp}
            label="Add income"
            onClick={() => setQuick("income")}
            tone="primary"
          />
          <QuickActionBtn
            icon={TrendingDown}
            label="Add expense"
            onClick={() => setQuick("expense")}
          />
          <QuickActionBtn icon={Receipt} label="Add bill" onClick={() => setQuick("bill")} />
          <QuickActionBtn icon={CreditCard} label="Add debt" onClick={() => setQuick("debt")} />
          <QuickActionBtn
            icon={ArrowLeftRight}
            label="Transfer"
            onClick={() => setQuick("transfer")}
          />
          <QuickActionBtn icon={Target} label="Set goal" onClick={() => setQuick("goal")} />
        </div>

        <FavoritesShelf />

        <SectionJumpNav
          sections={[
            { id: "where-you-stand", label: "Where you stand" },
            { id: "the-next-30-days", label: "Next 30 days" },
            { id: "obligations", label: "Obligations" },
            { id: "trends", label: "Trends" },
            { id: "health-budget", label: "Health & budget" },
            { id: "bills-to-watch", label: "Bills to watch" },
            { id: "projection", label: "Projection" },
          ]}
        />

        {cardVisible("affordability") && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-foreground">Can I afford it?</div>
              <div className="text-xs text-muted-foreground">
                Simulate a purchase against your real bills, income, and reserve — nothing is saved
                unless you choose to.
              </div>
            </div>
            <Button size="sm" onClick={() => setAffordOpen(true)}>
              Run a simulation
            </Button>
          </div>
        )}

        {/* Where you stand */}
        <PageSection
          id="where-you-stand"
          title="Where you stand"
          description="Balances, flows and the forecast window — every figure from the same engine as the ledger."
          collapsible
          dataTour="dash-command-center"
        >
          <DashboardPeriodBar className="mb-3" />
          {cardVisible("commandCenter") && <DashboardCommandCenter />}
        </PageSection>

        {/* Next 30 days */}
        {aheadCards.length > 0 && (
          <PageSection
            id="the-next-30-days"
            title="The next 30 days"
            description="What is projected to land, and what needs your attention first."
            collapsible
          >
            <div className="grid gap-4 lg:grid-cols-3">
              {aheadCards.map((id) =>
                id === "forecastWidget" ? (
                  <div key={id} className="lg:col-span-2">
                    <DashboardForecastWidget />
                  </div>
                ) : (
                  <DashboardAlertsWidget key={id} />
                ),
              )}
            </div>
          </PageSection>
        )}

        {/* Obligations */}
        {obligationCards.length > 0 && (
          <PageSection
            id="obligations"
            title="Obligations"
            description="Bills, debt minimums and expected income, ordered by when they hit."
            collapsible
          >
            <div className="grid gap-4 lg:grid-cols-2">
              {obligationCards.map((id) =>
                id === "obligationsWidget" ? (
                  <DashboardObligationsWidget key={id} />
                ) : (
                  <UpcomingObligationsWidget key={id} />
                ),
              )}
            </div>
          </PageSection>
        )}

        {/* Trends */}
        {trendCards.length > 0 && (
          <PageSection
            id="trends"
            title="Trends"
            description="Where the money came from and where it went."
            collapsible
          >
            <div className="grid gap-4 lg:grid-cols-3">
              {trendCards.map((id) =>
                id === "incomeVsExpenses" ? (
                  <SectionCard
                    key={id}
                    className="lg:col-span-2"
                    title={
                      <Link to="/reports" className="transition-colors hover:text-primary">
                        Income vs. expenses
                      </Link>
                    }
                    description={`Last ${period} months, recorded`}
                    action={
                      <div className="flex gap-1">
                        {([3, 6, 12] as const).map((p) => (
                          <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                              period === p
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {p}M
                          </button>
                        ))}
                      </div>
                    }
                  >
                    <IncomeExpenseBar data={ieData} />
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          Income
                        </div>
                        <div className="text-sm font-semibold tabular-nums text-success">
                          {money(periodIncome)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          Expenses
                        </div>
                        <div className="text-sm font-semibold tabular-nums text-destructive">
                          {money(periodExpenses)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                          Net
                        </div>
                        <div
                          className={`text-sm font-semibold tabular-nums ${
                            periodNet >= 0 ? "text-success" : "text-destructive"
                          }`}
                        >
                          {money(periodNet)}
                        </div>
                      </div>
                    </div>
                  </SectionCard>
                ) : (
                  <DashboardSpendingCard key={id} />
                ),
              )}
            </div>
          </PageSection>
        )}

        {/* Health & budget */}
        {healthCards.length > 0 && (
          <PageSection
            id="health-budget"
            title="Health & budget"
            description="The ratios that matter, and how this month's plan is tracking."
            collapsible
          >
            <div className="grid gap-4 lg:grid-cols-3">
              {healthCards.map((id) =>
                id === "healthSnapshot" ? (
                  <SectionCard
                    key={id}
                    title={
                      <Link to="/insights" className="transition-colors hover:text-primary">
                        Financial health
                      </Link>
                    }
                  >
                    <div className="space-y-3.5">
                      <HealthRow
                        label="Savings rate"
                        value={`${flows.savingsRate.toFixed(0)}%`}
                        good={flows.savingsRate >= 20}
                      />
                      <HealthRow
                        label="Debt-to-income"
                        value={`${dti.toFixed(0)}%`}
                        good={dti <= 36}
                      />
                      <HealthRow
                        label="Emergency fund"
                        value={`${ef.toFixed(1)} mo`}
                        good={ef >= 3}
                      />
                      <HealthRow
                        label="Cash runway"
                        value={runwayLabel}
                        good={runway === Infinity || runway >= 90}
                      />
                      <HealthRow
                        label="Budget utilization"
                        value={`${budgetUtilization(state).toFixed(0)}%`}
                        good={budgetUtilization(state) <= 90}
                      />
                      <HealthRow
                        label="Essential monthly"
                        value={money(essExp)}
                        good={essExp > 0}
                        neutral
                      />
                    </div>
                  </SectionCard>
                ) : (
                  <SectionCard
                    key={id}
                    className="lg:col-span-2"
                    title={
                      <Link to="/budget" className="transition-colors hover:text-primary">
                        Budget progress
                      </Link>
                    }
                    description={
                      budgetTotal(budget) > 0
                        ? `${monthLabel(year, month)} · ${money(remainingBudget)} left of ${money(budgetTotal(budget))}`
                        : `${monthLabel(year, month)} · no budget set`
                    }
                  >
                    {budgetLines.length ? (
                      <div className="space-y-3">
                        {budgetLines.map((b) => (
                          <div key={b.name}>
                            <div className="mb-1 flex items-center justify-between text-xs">
                              <span className="font-medium text-foreground">{b.name}</span>
                              <span className="tabular-nums text-muted-foreground">
                                {money(b.spent)} / {money(b.budgeted)}
                              </span>
                            </div>
                            <Progress
                              value={Math.min(100, b.utilization)}
                              className={
                                b.status === "over"
                                  ? "bg-destructive/20 [&>span]:bg-destructive"
                                  : b.status === "at" || b.status === "approaching"
                                    ? "bg-warning/20 [&>span]:bg-warning"
                                    : ""
                              }
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyMini text="No budget set for this month" />
                    )}
                  </SectionCard>
                ),
              )}
            </div>
          </PageSection>
        )}

        {/* Bills to watch */}
        {billCards.length > 0 && (
          <PageSection
            id="bills-to-watch"
            title="Bills to watch"
            description="The next 30 days of due dates, and anything already late."
            collapsible
          >
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {billCards.map((id) =>
                id === "upcomingBillsList" ? (
                  <SectionCard
                    key={id}
                    title={
                      <Link to="/bills" className="transition-colors hover:text-primary">
                        Upcoming bills (30 days)
                      </Link>
                    }
                    action={<CalIcon className="h-4 w-4 text-muted-foreground" />}
                  >
                    {upcoming.length ? (
                      <div className="space-y-2">
                        {upcoming.slice(0, 6).map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-foreground">
                                {b.name}
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {b.payee} · {shortDate(b.dueDate)}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="text-sm font-semibold tabular-nums text-foreground">
                                {money(b.amountDue)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {daysBetween(todayISO(), b.dueDate)}d
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <EmptyMini text="No upcoming bills" />
                    )}
                  </SectionCard>
                ) : (
                  <SectionCard
                    key={id}
                    title={
                      <Link to="/bills" className="transition-colors hover:text-primary">
                        Overdue & alerts
                      </Link>
                    }
                    action={<AlertCircle className="h-4 w-4 text-destructive" />}
                  >
                    {overdue.length ? (
                      <div className="space-y-2">
                        {overdue.map((b) => (
                          <div
                            key={b.id}
                            className="flex items-center justify-between rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-foreground">
                                {b.name}
                              </div>
                              <div className="truncate text-xs text-destructive">
                                Overdue · {shortDate(b.dueDate)}
                              </div>
                            </div>
                            <div className="shrink-0 text-sm font-semibold tabular-nums text-destructive">
                              {money(b.amountDue)}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4 text-success" /> No overdue bills. Nice
                        work.
                      </div>
                    )}
                  </SectionCard>
                ),
              )}
            </div>
          </PageSection>
        )}

        {/* Projection */}
        {cardVisible("forecast") && (
          <PageSection
            id="projection"
            title="Projection"
            description="Daily cash balance for the next 30 days — estimates, not guarantees."
            collapsible
          >
            <SectionCard
              title={
                <Link to="/forecast" className="transition-colors hover:text-primary">
                  30-day cash balance
                </Link>
              }
              action={<Badge variant="secondary">Forecast</Badge>}
            >
              <CashFlowArea data={forecastData} />
              <p className="mt-2 text-xs text-muted-foreground">
                Projected low: {money(lowestProjectedCash(state, 30).amount)}
              </p>
            </SectionCard>
          </PageSection>
        )}
      </AppLayout>

      <QuickAddIncome
        open={quick === "income"}
        onOpenChange={(v) => setQuick(v ? "income" : null)}
      />
      <QuickAddExpense
        open={quick === "expense"}
        onOpenChange={(v) => setQuick(v ? "expense" : null)}
      />
      <QuickAddBill open={quick === "bill"} onOpenChange={(v) => setQuick(v ? "bill" : null)} />
      <QuickAddDebt open={quick === "debt"} onOpenChange={(v) => setQuick(v ? "debt" : null)} />
      <QuickAddTransfer
        open={quick === "transfer"}
        onOpenChange={(v) => setQuick(v ? "transfer" : null)}
      />
      <QuickAddGoal open={quick === "goal"} onOpenChange={(v) => setQuick(v ? "goal" : null)} />
      <AffordabilityDialog open={affordOpen} onOpenChange={setAffordOpen} />
      <CustomizeDashboardDialog
        open={customize}
        onOpenChange={setCustomize}
        cards={cardConfig}
        onToggle={(id, v) =>
          setState((s) => ({ ...s, dashboardCards: setCardVisible(s, id as DashboardCardId, v) }))
        }
        onMove={(id, dir) =>
          setState((s) => ({ ...s, dashboardCards: moveCard(s, id as DashboardCardId, dir) }))
        }
        onReset={() => setState((s) => ({ ...s, dashboardCards: resetDashboardCards() }))}
      />
    </>
  );
}

function QuickActionBtn({
  icon: Icon,
  label,
  onClick,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  tone?: "default" | "primary";
}) {
  return (
    <Button
      size="sm"
      variant={tone === "primary" ? "default" : "outline"}
      onClick={onClick}
      className="shrink-0 gap-1.5"
    >
      <Icon className="h-4 w-4" /> {label}
    </Button>
  );
}

function HealthRow({
  label,
  value,
  good,
  neutral,
}: {
  label: string;
  value: string;
  good: boolean;
  neutral?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="truncate text-sm text-muted-foreground">{label}</span>
      <span
        className={`shrink-0 text-sm font-semibold tabular-nums ${
          neutral ? "text-foreground" : good ? "text-success" : "text-warning"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function EmptyMini({ text }: { text: string }) {
  return (
    <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
