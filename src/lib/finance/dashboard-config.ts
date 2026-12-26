// Customizable dashboard cards. The user can toggle visibility and reorder
// cards on the dashboard. Config is stored on FinanceState so it syncs to the
// cloud with the rest of the data.

export type DashboardCardId =
  | "monthlyClose"
  | "affordability"
  | "commandCenter"
  | "forecastWidget"
  | "alertsWidget"
  | "obligationsWidget"
  | "cash"
  | "income"
  | "expenses"
  | "remainingBudget"
  | "upcomingBills"
  | "debt"
  | "savings"
  | "netWorth"
  | "cashFlow"
  | "incomeAfterExpenses"
  | "savingsRate"
  | "debtToIncome"
  | "cashRunway"
  | "incomeVsExpenses"
  | "spendingByCategory"
  | "healthSnapshot"
  | "budgetProgress"
  | "upcomingBillsList"
  | "overdueAlerts"
  | "forecast";

// Uses `id: string` to stay structurally compatible with the DashboardCardConfig
// type declared in types.ts (which is what FinanceState.dashboardCards holds).
export interface DashboardCardConfig {
  id: string;
  visible: boolean;
}

export const DEFAULT_DASHBOARD_CARDS: DashboardCardConfig[] = [
  { id: "monthlyClose", visible: true },
  { id: "affordability", visible: true },
  { id: "commandCenter", visible: true },
  { id: "forecastWidget", visible: true },
  { id: "alertsWidget", visible: true },
  { id: "obligationsWidget", visible: true },
  { id: "cash", visible: true },
  { id: "income", visible: true },
  { id: "expenses", visible: true },
  { id: "remainingBudget", visible: true },
  { id: "upcomingBills", visible: true },
  { id: "debt", visible: true },
  { id: "savings", visible: true },
  { id: "netWorth", visible: true },
  { id: "cashFlow", visible: true },
  { id: "incomeAfterExpenses", visible: true },
  { id: "savingsRate", visible: true },
  { id: "debtToIncome", visible: true },
  { id: "cashRunway", visible: true },
  { id: "incomeVsExpenses", visible: true },
  { id: "spendingByCategory", visible: true },
  { id: "healthSnapshot", visible: true },
  { id: "budgetProgress", visible: true },
  { id: "upcomingBillsList", visible: true },
  { id: "overdueAlerts", visible: true },
  { id: "forecast", visible: true },
];

export const CARD_LABELS: Record<string, string> = {
  monthlyClose: "Monthly Close Prompt",
  affordability: "Can I Afford It? Simulator",
  commandCenter: "Financial Command Center",
  forecastWidget: "Cash Flow Forecast Widget",
  alertsWidget: "Financial Alerts & Insights",
  obligationsWidget: "Financial Obligations",
  cash: "Available Cash",
  income: "Monthly Income",
  expenses: "Monthly Expenses",
  remainingBudget: "Remaining Budget",
  upcomingBills: "Upcoming Bills",
  debt: "Total Debt",
  savings: "Total Savings",
  netWorth: "Net Worth",
  cashFlow: "Monthly Cash Flow",
  incomeAfterExpenses: "Income After Expenses",
  savingsRate: "Savings Rate",
  debtToIncome: "Debt-to-Income",
  cashRunway: "Cash Runway",
  incomeVsExpenses: "Income vs. Expenses Chart",
  spendingByCategory: "Spending by Category",
  healthSnapshot: "Financial Health Snapshot",
  budgetProgress: "Budget Progress",
  upcomingBillsList: "Upcoming Bills List",
  overdueAlerts: "Overdue & Alerts",
  forecast: "30-Day Cash Projection",
};

export function getDashboardCards(state: {
  dashboardCards?: DashboardCardConfig[];
}): DashboardCardConfig[] {
  const cards = state.dashboardCards;
  if (!cards || cards.length === 0) return DEFAULT_DASHBOARD_CARDS;
  const ids = new Set(cards.map((c) => c.id));
  const merged = [...cards];
  for (const d of DEFAULT_DASHBOARD_CARDS) {
    if (!ids.has(d.id)) merged.push(d);
  }
  return merged;
}

export function setCardVisible(
  state: { dashboardCards?: DashboardCardConfig[] },
  id: DashboardCardId,
  visible: boolean,
): DashboardCardConfig[] {
  return getDashboardCards(state).map((c) => (c.id === id ? { ...c, visible } : c));
}

export function moveCard(
  state: { dashboardCards?: DashboardCardConfig[] },
  id: DashboardCardId,
  dir: "up" | "down",
): DashboardCardConfig[] {
  const cards = getDashboardCards(state);
  const idx = cards.findIndex((c) => c.id === id);
  if (idx === -1) return cards;
  const swap = dir === "up" ? idx - 1 : idx + 1;
  if (swap < 0 || swap >= cards.length) return cards;
  const next = [...cards];
  const a = next[idx]!;
  const b = next[swap]!;
  next[idx] = b;
  next[swap] = a;
  return next;
}

export function resetDashboardCards(): DashboardCardConfig[] {
  return DEFAULT_DASHBOARD_CARDS.map((c) => ({ ...c }));
}
