// The app's navigation, grouped into sections.
//
// One source of truth for the sidebar, the mobile drawer and the command
// palette. Nineteen flat links in a single column is a wall; five labelled
// groups ("Overview", "Money", "Planning", "Insights", "System") let a user
// find a page by what they are trying to do instead of by memorising an order.
import type { LucideIcon } from "lucide-react";
import {
  Baby,
  BookOpen,
  Bot,
  Calendar,
  ClipboardCheck,
  CreditCard,
  FileBarChart,
  Landmark,
  LayoutDashboard,
  Lightbulb,
  LineChart,
  PiggyBank,
  Receipt,
  Settings,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  /** Short label for tight spaces (mobile drawer, palette). */
  short: string;
  icon: LucideIcon;
  /** data-tour hook used by the guided tour. */
  tour: string;
}

export interface NavGroup {
  id: string;
  label: string;
  /** Shown under the group label in the sidebar. */
  hint: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    hint: "Today at a glance",
    items: [
      {
        to: "/",
        label: "Dashboard",
        short: "Dashboard",
        icon: LayoutDashboard,
        tour: "nav-dashboard",
      },
      {
        to: "/close",
        label: "Monthly Close",
        short: "Close",
        icon: ClipboardCheck,
        tour: "nav-close",
      },
      { to: "/ask", label: "Ask My Money", short: "Ask", icon: Bot, tour: "nav-ask" },
    ],
  },
  {
    id: "money",
    label: "Money",
    hint: "Accounts and movement",
    items: [
      {
        to: "/accounts",
        label: "My Accounts",
        short: "Accounts",
        icon: Wallet,
        tour: "nav-accounts",
      },
      {
        to: "/ledger",
        label: "Transaction Ledger",
        short: "Ledger",
        icon: BookOpen,
        tour: "nav-ledger",
      },
      {
        to: "/income",
        label: "Income Manager",
        short: "Income",
        icon: TrendingUp,
        tour: "nav-income",
      },
      {
        to: "/expenses",
        label: "Expense Tracker",
        short: "Expenses",
        icon: TrendingDown,
        tour: "nav-expenses",
      },
      { to: "/bills", label: "Bills", short: "Bills", icon: Receipt, tour: "nav-bills" },
    ],
  },
  {
    id: "planning",
    label: "Planning",
    hint: "Budgets, goals and forecasts",
    items: [
      {
        to: "/budget",
        label: "Monthly Budget",
        short: "Budget",
        icon: PiggyBank,
        tour: "nav-budget",
      },
      { to: "/debt", label: "Debt Manager", short: "Debt", icon: CreditCard, tour: "nav-debt" },
      {
        to: "/savings",
        label: "Savings & Goals",
        short: "Savings",
        icon: PiggyBank,
        tour: "nav-savings",
      },
      {
        to: "/allowance",
        label: "Kids Allowance",
        short: "Allowance",
        icon: Baby,
        tour: "nav-allowance",
      },
      {
        to: "/calendar",
        label: "Financial Calendar",
        short: "Calendar",
        icon: Calendar,
        tour: "nav-calendar",
      },
      {
        to: "/forecast",
        label: "Cash Flow Forecast",
        short: "Forecast",
        icon: LineChart,
        tour: "nav-forecast",
      },
      { to: "/tax", label: "Tax Planning", short: "Tax", icon: Landmark, tour: "nav-tax" },
    ],
  },
  {
    id: "insights",
    label: "Insights",
    hint: "Reports and analysis",
    items: [
      {
        to: "/reports",
        label: "Reports & Analytics",
        short: "Reports",
        icon: FileBarChart,
        tour: "nav-reports",
      },
      {
        to: "/year-review",
        label: "Year in Review",
        short: "Year",
        icon: Sparkles,
        tour: "nav-year-review",
      },
      {
        to: "/insights",
        label: "Financial Insights",
        short: "Insights",
        icon: Lightbulb,
        tour: "nav-insights",
      },
    ],
  },
  {
    id: "system",
    label: "System",
    hint: "Preferences and data",
    items: [
      {
        to: "/settings",
        label: "Settings",
        short: "Settings",
        icon: Settings,
        tour: "nav-settings",
      },
    ],
  },
];

/** Every nav item, flattened — used by the command palette. */
export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** True when `pathname` is inside the item's route. */
export function isNavActive(to: string, pathname: string): boolean {
  return to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
}

/** The group that owns the current route, if any. */
export function activeGroupId(pathname: string): string | null {
  return NAV_GROUPS.find((g) => g.items.some((i) => isNavActive(i.to, pathname)))?.id ?? null;
}
