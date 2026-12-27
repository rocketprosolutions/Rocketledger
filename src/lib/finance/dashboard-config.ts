// Customizable dashboard cards. The user can toggle visibility and reorder
// cards on the dashboard. Config is stored on FinanceState so it syncs to the
// cloud with the rest of the data.
//
// The dashboard is organised into labelled sections (see DASHBOARD_SECTIONS).
// Cards that used to duplicate a figure already shown in the command center —
// a second "Income", "Total Debt", "Net Worth" tile and so on — were removed
// from the default set: one number, one place. Stored configs that still name
// a retired card are filtered out by `getDashboardCards`, so an existing
// account upgrades cleanly instead of showing dead toggles.

export type DashboardCardId =
  | "monthlyClose"
  | "affordability"
  | "commandCenter"
  | "forecastWidget"
  | "alertsWidget"
  | "obligationsWidget"
  | "next7Days"
  | "favorites"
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
  { id: "next7Days", visible: true },
  { id: "favorites", visible: true },
  { id: "incomeVsExpenses", visible: true },
  { id: "spendingByCategory", visible: true },
  { id: "healthSnapshot", visible: true },
  { id: "budgetProgress", visible: true },
  { id: "upcomingBillsList", visible: true },
  { id: "overdueAlerts", visible: true },
  { id: "forecast", visible: true },
];

export const CARD_LABELS: Record<string, string> = {
  monthlyClose: "Monthly Close prompt",
  affordability: "Can I Afford It? simulator",
  commandCenter: "Financial summary cards",
  forecastWidget: "Cash flow forecast",
  alertsWidget: "Alerts & insights",
  obligationsWidget: "Financial obligations",
  next7Days: "Next 7 days",
  favorites: "Favorites",
  incomeVsExpenses: "Income vs. expenses",
  spendingByCategory: "Spending by category",
  healthSnapshot: "Financial health",
  budgetProgress: "Budget progress",
  upcomingBillsList: "Upcoming bills",
  overdueAlerts: "Overdue & alerts",
  forecast: "30-day cash projection",
};

/** The labelled bands the dashboard renders, in order. */
export const DASHBOARD_SECTIONS: { id: string; label: string; cards: DashboardCardId[] }[] = [
  { id: "prompts", label: "Prompts & nudges", cards: ["monthlyClose", "affordability"] },
  { id: "summary", label: "Where you stand", cards: ["commandCenter"] },
  { id: "ahead", label: "The next 30 days", cards: ["forecastWidget", "alertsWidget"] },
  {
    id: "obligations",
    label: "Obligations",
    cards: ["obligationsWidget", "next7Days", "favorites"],
  },
  { id: "trends", label: "Trends", cards: ["incomeVsExpenses", "spendingByCategory"] },
  { id: "health", label: "Health & budget", cards: ["healthSnapshot", "budgetProgress"] },
  { id: "bills", label: "Bills to watch", cards: ["upcomingBillsList", "overdueAlerts"] },
  { id: "projection", label: "Projection", cards: ["forecast"] },
];

const KNOWN_IDS = new Set(DEFAULT_DASHBOARD_CARDS.map((c) => c.id));

export function getDashboardCards(state: {
  dashboardCards?: DashboardCardConfig[];
}): DashboardCardConfig[] {
  const cards = state.dashboardCards;
  if (!cards || cards.length === 0) return DEFAULT_DASHBOARD_CARDS.map((c) => ({ ...c }));
  // Drop retired ids, then append any card added since this config was saved.
  const kept = cards.filter((c) => KNOWN_IDS.has(c.id));
  const ids = new Set(kept.map((c) => c.id));
  const merged = [...kept];
  for (const d of DEFAULT_DASHBOARD_CARDS) {
    if (!ids.has(d.id)) merged.push({ ...d });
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

/** Order cards inside a section by the user's saved order. */
export function orderCards(
  cards: DashboardCardConfig[],
  ids: DashboardCardId[],
): DashboardCardId[] {
  const rank = (id: DashboardCardId) => {
    const i = cards.findIndex((c) => c.id === id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...ids].sort((a, b) => rank(a) - rank(b));
}
