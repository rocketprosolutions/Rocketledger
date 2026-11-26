import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Receipt,
  CreditCard,
  Plus,
  ArrowLeftRight,
  Target,
  Calendar as CalIcon,
  AlertCircle,
  CheckCircle2,
  Hourglass,
  SlidersHorizontal,
  LayoutDashboard,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, moneyShort, shortDate, daysBetween, todayISO } from "@/lib/finance/money";
import {
  availableCash,
  monthIncome,
  monthExpenses,
  netWorth,
  totalDebt,
  totalSavings,
  upcomingBills,
  overdueBills,
  budgetUtilization,
  savingsRate,
  debtToIncome,
  emergencyFundCoverage,
  essentialMonthlyExpenses,
  currentYearMonth,
  expensesByCategory,
  lowestProjectedCash,
  cashFlowForecast,
  getBudget,
  budgetTotal,
  budgetLineStatus,
} from "@/lib/finance/selectors";
import { cashRunwayDays, cashRunwayLabel } from "@/lib/finance/cash-runway";
import { lastConfirmedBalance } from "@/lib/finance/ledger";
import {
  getDashboardCards,
  setCardVisible,
  moveCard,
  resetDashboardCards,
  CARD_LABELS,
  type DashboardCardId,
} from "@/lib/finance/dashboard-config";
import { AppLayout } from "@/components/finance/AppLayout";
import { DashboardExtras } from "@/components/finance/DashboardExtras";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { DashboardLinkCard } from "@/components/finance/DashboardLinkCard";
import {
  SavingsCard,
  NetWorthCard,
  CashFlowCard,
  IncomeAfterExpensesCard,
  SavingsRateCard,
  DebtToIncomeCard,
  CashRunwayCard,
} from "@/components/finance/DashboardCards";
import {
  IncomeExpenseBar,
  CategoryDonut,
  CashFlowArea,
  useLastNMonths,
} from "@/components/finance/charts";
import {
  QuickAddIncome,
  QuickAddExpense,
  QuickAddBill,
  QuickAddDebt,
  QuickAddTransfer,
  QuickAddGoal,
} from "@/components/finance/quick-add";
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
  const { year, month } = currentYearMonth();
  const months = useLastNMonths(period);

  // Available cash = the official ledger's confirmed running balance — the
  // "true" cash position per the ledger, which only moves as the user
  // confirms each transaction. Falls back to the sum of liquid account
  // balances when the ledger has no confirmed entries yet.
  const ledgerBalance = useMemo(() => lastConfirmedBalance(state), [state]);
  const hasConfirmed = useMemo(() => {
    const ids = state.confirmedLedgerIds ?? [];
    return ids.length > 0 || state.accounts.length > 0;
  }, [state.confirmedLedgerIds, state.accounts.length]);
  const cash = hasConfirmed && ledgerBalance !== 0 ? ledgerBalance : availableCash(state);
  const cardConfig = useMemo(() => getDashboardCards(state), [state]);
  const cardVisible = (id: DashboardCardId) => cardConfig.find((c) => c.id === id)?.visible ?? true;
  const inc = monthIncome(state, year, month);
  const exp = monthExpenses(state, year, month);
  const nw = netWorth(state);
  const debt = totalDebt(state);
  const savings = totalSavings(state);
  const upcoming = upcomingBills(state, 30);
  const overdue = overdueBills(state);
  const remainingBudget = budgetTotal(getBudget(state, year, month)) - exp;
  const cashFlow = inc.received - exp;

  const ieData = months.map((m) => ({
    label: m.label,
    income: monthIncome(state, m.year, m.month).received,
    expenses: monthExpenses(state, m.year, m.month),
  }));
  const periodIncome = ieData.reduce((s, d) => s + d.income, 0);
  const periodExpenses = ieData.reduce((s, d) => s + d.expenses, 0);
  const periodNet = periodIncome - periodExpenses;

  const catData = useMemo(() => {
    return expensesByCategory(state, year, month)
      .slice(0, 6)
      .map((c) => {
        const cat = state.categories.find((x) => x.id === c.categoryId);
        return { name: cat?.name || "Other", value: c.amount, color: cat?.color || "#94a3b8" };
      });
  }, [state, year, month]);

  const forecastData = useMemo(() => {
    const f = cashFlowForecast(state, 30);
    if (!f.length) return [{ label: "Today", balance: cash }];
    const step = Math.max(1, Math.floor(f.length / 8));
    return f
      .filter((_, i) => i % step === 0 || i === f.length - 1)
      .map((d) => ({ label: shortDate(d.date).slice(0, 6), balance: d.balance }));
  }, [state, cash]);

  const budget = getBudget(state, year, month);
  const budgetLines =
    budget?.lines.slice(0, 5).map((l) => ({
      ...budgetLineStatus(state, budget, l.categoryId),
      name: state.categories.find((c) => c.id === l.categoryId)?.name || "Other",
    })) || [];

  const sr = savingsRate(state);
  const dti = debtToIncome(state);
  const ef = emergencyFundCoverage(state);
  const essExp = essentialMonthlyExpenses(state);
  const runway = cashRunwayDays(state);
  const runwayLabel = cashRunwayLabel(state);
  const runwayTone =
    runway === Infinity
      ? "positive"
      : runway >= 90
        ? "positive"
        : runway >= 30
          ? "warning"
          : "negative";

  if (state.accounts.length === 0 && !state.demoMode) {
    return (
      <AppLayout title="Dashboard" description="Your financial command center">
        <EmptyState
          title="Welcome to RocketLedger"
          description="Start by adding your financial accounts, or load demo data to explore the platform. All data is stored privately in your browser."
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

  return (
    <>
      <AppLayout
        title="Dashboard"
        description="Your financial command center"
        actions={
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCustomize(true)}
              className="hidden sm:inline-flex"
            >
              <SlidersHorizontal className="h-4 w-4" /> Customize
            </Button>
            <Button size="sm" onClick={() => setQuick("expense")} className="hidden sm:inline-flex">
              <Plus className="h-4 w-4" /> Quick Add
            </Button>
          </div>
        }
      >
        {/* Quick actions */}
        <div className="mb-6 flex flex-wrap gap-2" data-tour="dash-quickactions">
          <QuickActionBtn
            icon={TrendingUp}
            label="Add Income"
            onClick={() => setQuick("income")}
            tone="primary"
          />
          <QuickActionBtn
            icon={TrendingDown}
            label="Add Expense"
            onClick={() => setQuick("expense")}
            tone="default"
          />
          <QuickActionBtn
            icon={Receipt}
            label="Add Bill"
            onClick={() => setQuick("bill")}
            tone="default"
          />
          <QuickActionBtn
            icon={CreditCard}
            label="Add Debt"
            onClick={() => setQuick("debt")}
            tone="default"
          />
          <QuickActionBtn
            icon={ArrowLeftRight}
            label="Transfer"
            onClick={() => setQuick("transfer")}
            tone="default"
          />
          <QuickActionBtn
            icon={Target}
            label="Set Goal"
            onClick={() => setQuick("goal")}
            tone="default"
          />
        </div>

        <DashboardExtras />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {cardVisible("cash") && (
            <Link
              to="/accounts"
              data-tour="dash-cash"
              className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
            >
              <StatCard
                label="Available Cash"
                value={money(cash)}
                tone="info"
                icon={<Wallet className="h-5 w-5" />}
                sub={
                  hasConfirmed && ledgerBalance !== 0
                    ? "Per ledger (confirmed)"
                    : `${state.accounts.filter((a) => ["checking", "savings", "cash"].includes(a.type) && a.active).length} liquid accounts`
                }
              />
            </Link>
          )}
          {cardVisible("income") && (
            <Link
              to="/income"
              className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
            >
              <StatCard
                label="Monthly Income"
                value={money(inc.received)}
                tone="positive"
                icon={<TrendingUp className="h-5 w-5" />}
                sub={`Expected: ${money(inc.expected)}`}
              />
            </Link>
          )}
          {cardVisible("expenses") && (
            <Link
              to="/expenses"
              className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
            >
              <StatCard
                label="Monthly Expenses"
                value={money(exp)}
                tone="negative"
                icon={<TrendingDown className="h-5 w-5" />}
                sub={`Budget: ${money(budgetTotal(budget))}`}
              />
            </Link>
          )}
          {cardVisible("remainingBudget") && (
            <Link
              to="/budget"
              className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
            >
              <StatCard
                label="Remaining Budget"
                value={money(remainingBudget)}
                tone={remainingBudget >= 0 ? "positive" : "negative"}
                icon={<PiggyBank className="h-5 w-5" />}
                sub={`${budgetUtilization(state).toFixed(0)}% used`}
              />
            </Link>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {cardVisible("upcomingBills") && (
            <Link
              to="/bills"
              className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
            >
              <StatCard
                label="Upcoming Bills"
                value={money(upcoming.reduce((s, b) => s + b.amountDue, 0))}
                tone="warning"
                icon={<Receipt className="h-5 w-5" />}
                sub={`${upcoming.length} due in 30 days`}
              />
            </Link>
          )}
          {cardVisible("debt") && (
            <Link
              to="/debt"
              className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
            >
              <StatCard
                label="Total Debt"
                value={money(debt)}
                tone="negative"
                icon={<CreditCard className="h-5 w-5" />}
                sub={`${state.debts.length} active debts`}
              />
            </Link>
          )}
          {cardVisible("savings") && <SavingsCard value={savings} goals={state.goals.length} />}
          {cardVisible("netWorth") && <NetWorthCard value={nw} />}
        </div>

        {/* Cash flow row */}
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
          {cardVisible("cashFlow") && <CashFlowCard value={cashFlow} />}
          {cardVisible("incomeAfterExpenses") && (
            <IncomeAfterExpensesCard value={inc.received - exp} />
          )}
          {cardVisible("savingsRate") && <SavingsRateCard value={sr} />}
          {cardVisible("debtToIncome") && <DebtToIncomeCard value={dti} />}
          {cardVisible("cashRunway") && (
            <CashRunwayCard
              label={runwayLabel}
              tone={runwayTone}
              sub={runway === Infinity ? "No essential expenses" : `${money(essExp)}/mo burn`}
            />
          )}
        </div>

        {/* Charts */}
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {cardVisible("incomeVsExpenses") && (
            <SectionCard
              title={
                <Link to="/reports" className="hover:text-primary transition-colors">
                  Income vs. Expenses
                </Link>
              }
              className="lg:col-span-2"
              action={
                <div className="flex gap-1">
                  {([3, 6, 12] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${period === p ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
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
                    className={`text-sm font-semibold tabular-nums ${periodNet >= 0 ? "text-success" : "text-destructive"}`}
                  >
                    {money(periodNet)}
                  </div>
                </div>
              </div>
            </SectionCard>
          )}
          {cardVisible("spendingByCategory") && (
            <SectionCard
              title={
                <Link to="/expenses" className="hover:text-primary transition-colors">
                  Spending by Category
                </Link>
              }
              action={<Badge variant="secondary">This month</Badge>}
            >
              {catData.length ? (
                <CategoryDonut data={catData} />
              ) : (
                <EmptyMini text="No spending yet this month" />
              )}
            </SectionCard>
          )}
        </div>

        {/* Health + budget + upcoming */}
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {cardVisible("healthSnapshot") && (
            <SectionCard
              title={
                <Link to="/insights" className="hover:text-primary transition-colors">
                  Financial Health Snapshot
                </Link>
              }
            >
              <div className="space-y-4">
                <HealthRow label="Savings rate" value={`${sr.toFixed(0)}%`} good={sr >= 20} />
                <HealthRow label="Debt-to-income" value={`${dti.toFixed(0)}%`} good={dti <= 36} />
                <HealthRow label="Emergency fund" value={`${ef.toFixed(1)} mo`} good={ef >= 3} />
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
          )}

          {cardVisible("budgetProgress") && (
            <SectionCard
              title={
                <Link to="/budget" className="hover:text-primary transition-colors">
                  Budget Progress
                </Link>
              }
              className="lg:col-span-2"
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
                            : b.status === "at"
                              ? "bg-warning/20 [&>span]:bg-warning"
                              : b.status === "approaching"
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
          )}
        </div>

        {/* Upcoming + overdue */}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {cardVisible("upcomingBillsList") && (
            <SectionCard
              title={
                <Link to="/bills" className="hover:text-primary transition-colors">
                  Upcoming Bills (30 days)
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
                      <div>
                        <div className="text-sm font-medium text-foreground">{b.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {b.payee} · {shortDate(b.dueDate)}
                        </div>
                      </div>
                      <div className="text-right">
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
          )}
          {cardVisible("overdueAlerts") && (
            <SectionCard
              title={
                <Link to="/bills" className="hover:text-primary transition-colors">
                  Overdue & Alerts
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
                      <div>
                        <div className="text-sm font-medium text-foreground">{b.name}</div>
                        <div className="text-xs text-destructive">
                          Overdue · {shortDate(b.dueDate)}
                        </div>
                      </div>
                      <div className="text-sm font-semibold tabular-nums text-destructive">
                        {money(b.amountDue)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success" /> No overdue bills. Nice work.
                </div>
              )}
            </SectionCard>
          )}
        </div>

        {/* 30-day forecast */}
        {cardVisible("forecast") && (
          <div className="mt-4">
            <SectionCard
              title={
                <Link to="/forecast" className="hover:text-primary transition-colors">
                  30-Day Cash Balance Projection
                </Link>
              }
              action={<Badge variant="secondary">Forecast</Badge>}
            >
              <CashFlowArea data={forecastData} />
              <p className="mt-2 text-xs text-muted-foreground">
                Projected low: {money(lowestProjectedCash(state, 30).amount)} — estimates, not
                guaranteed.
              </p>
            </SectionCard>
          </div>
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
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  tone: "default" | "primary";
}) {
  return (
    <Button
      size="sm"
      variant={tone === "primary" ? "default" : "outline"}
      onClick={onClick}
      className="gap-1.5"
    >
      <Icon className="h-4 w-4" /> <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden sr-only">{label}</span>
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
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={`text-sm font-semibold tabular-nums ${neutral ? "text-foreground" : good ? "text-success" : "text-warning"}`}
      >
        {value}
      </span>
    </div>
  );
}

function EmptyMini({ text }: { text: string }) {
  return (
    <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

void moneyShort;
