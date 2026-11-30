import { useState } from "react";
import { BookOpen, ChevronRight, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ManualSection {
  id: string;
  title: string;
  icon: string;
  body: string[];
}

const SECTIONS: ManualSection[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    icon: "🚀",
    body: [
      "RocketLedger is your private personal finance command center. Everything you enter stays in your account and syncs across your devices when you log in.",
      "Start by adding your accounts in My Accounts — checking, savings, credit cards, and loans. Each account has an opening balance that seeds your ledger.",
      "Then add income, expenses, and bills. As you confirm transactions in the ledger, your dashboard, budget, and reports all update automatically.",
    ],
  },
  {
    id: "dashboard",
    title: "Dashboard",
    icon: "📊",
    body: [
      "The dashboard is your daily snapshot. Available Cash comes from your confirmed ledger balance — the same figure the ledger shows as its last confirmed running balance. Monthly Income and Monthly Expenses come from the Income Manager and Expense Tracker.",
      "Every card is clickable — tap Available Cash to go to My Accounts, Monthly Income to the Income Manager, and so on.",
      "The Cash Runway card shows how many days your available cash covers essential expenses if income stops. The Weekly Summary card shows this week's spending at a glance, and the Upcoming Obligations widget shows what bills are due next.",
      "Customize which cards show via the gear icon. The Monthly Recap banner highlights how you're tracking against your budget this month.",
    ],
  },
  {
    id: "ledger",
    title: "Transaction Ledger",
    icon: "📖",
    body: [
      "The ledger is the heart of RocketLedger — a unified, chronological log of every financial movement: income, expenses, bills, transfers, debt payments, and refunds. Income shows in the In column (green); expenses and outflows in the Out column (red).",
      "Transactions start UNCONFIRMED. Your Running Balance only changes when you click the green checkmark to confirm a transaction, and it accumulates top-to-bottom in the exact order the table is displayed. The Projected Balance column shows what the balance will be once everything is confirmed, also accumulating in display order.",
      "Confirmed transactions get a blue highlight and green outline, and sort to the top (after opening balances). Unconfirmed transactions have a darker background.",
      "Unchecking a confirmed transaction reverses it — the balance reverts and a linked bill becomes unpaid again. Confirmation and bill payment stay in sync both ways.",
      "Use the Simulation tab to test what-if scenarios — check and uncheck transactions, and even edit dates, to see how your balance would change without affecting the real ledger. The simulation always mirrors the official ledger when you enter it and operates the same way the official ledger does.",
      "You can edit any transaction inline (click a cell) or via the pencil button. Add notes and tags to any transaction. Set a Date Paid to override the confirm date for bills — the bill's effective date uses the Date Paid when set, otherwise the confirm date.",
      "Export the ledger to a CSV or PDF from the filters section. Sort by any column — opening balances always stay pinned to the top, then confirmed transactions, then unconfirmed, each by date.",
    ],
  },
  {
    id: "accounts",
    title: "My Accounts",
    icon: "🏦",
    body: [
      "Add checking, savings, credit card, cash, and loan accounts. Each has an opening balance, current balance, and optional interest rate.",
      "The opening balance seeds the top of your ledger. Update it anytime — it always stays pinned to the top.",
      "View balance history per account, transfer between accounts, and reconcile balances against statements.",
    ],
  },
  {
    id: "income",
    title: "Income Manager",
    icon: "📈",
    body: [
      "Add income records with gross amount, taxes withheld, and deductions. Mark income as expected or received — only received income moves your account balance.",
      "Set frequency to weekly, biweekly, semi-monthly, monthly, etc. Check 'Create recurring series' to auto-generate future occurrences — you only add it once.",
      "Biweekly means every 14 days, not twice a month. The recurring series generates the correct dates automatically.",
    ],
  },
  {
    id: "expenses",
    title: "Expense Tracker",
    icon: "📉",
    body: [
      "Log expenses by category, date, and account. Expenses debit the linked account and count toward your monthly spending and budget.",
      "Flag an expense as recurring and use 'Generate Recurring' to create future occurrences in bulk.",
      "Split a single transaction across multiple categories with the Split & Categorize dialog — handy for big purchases that span several budget buckets.",
      "Duplicate detection flags possible duplicate expenses (same amount + merchant) for your review.",
    ],
  },
  {
    id: "bills",
    title: "Bills",
    icon: "🧾",
    body: [
      "Bills are unified with expenses — adding a bill automatically creates a linked expense so it counts in spending totals, budgets, and reports.",
      "Set frequency (weekly, biweekly, semi-monthly, monthly, quarterly, annual, one-time). Use 'Generate Upcoming' to create future bill occurrences.",
      "The Monthly tab shows bills grouped by month. Mark a bill paid to debit the account and record the payment — this also confirms it in the ledger and sets the paid date. Unpaying a bill reverses both the ledger confirmation and the account debit, so the Bills page and ledger always agree.",
      "Bills start as upcoming — none are marked paid until you confirm or pay them. Use the optional Date Paid field (in the ledger or the edit dialog) to override the confirm date for reporting accuracy — the bill's effective date goes off the Date Paid when set, otherwise the confirm date.",
      "Annualized bill totals in reports are calculated per-bill (not per-occurrence) to avoid inflation.",
    ],
  },
  {
    id: "budget",
    title: "Monthly Budget & Envelopes",
    icon: "🐷",
    body: [
      "Set spending limits per category for each month. Progress bars show how much you've spent vs. your limit, with color-coded warnings as you approach the limit.",
      "Bills count toward budget categories automatically since bills create linked expenses.",
      "Use the 50/30/20 method or set custom allocations in Settings.",
      "The Envelope tab uses the envelope-budgeting method — allocate funds per category and watch the balance roll over month to month when a budget has 'Allow rollover' enabled. Spend from an envelope and the remaining balance carries forward, so you can save up for larger purchases.",
    ],
  },
  {
    id: "debt",
    title: "Debt Manager",
    icon: "💳",
    body: [
      "Track loans and credit card balances with APR, minimum payment, and payoff strategy. Payments split automatically into interest and principal.",
      "Use the snowball (smallest balance first) or avalanche (highest APR first) method to plan your payoff order. The Debt Payoff Comparison card shows side-by-side projections so you can pick the strategy that saves you the most money.",
      "The debt-free date is calculated from your payment plan and updates as you log payments.",
    ],
  },
  {
    id: "savings",
    title: "Savings & Goals",
    icon: "🎯",
    body: [
      "Create savings goals with a target amount and deadline. Contribute manually or set up recurring contributions.",
      "Total Savings combines your savings-account balances with goal allocations (deduped so a goal linked to a savings account isn't double-counted).",
    ],
  },
  {
    id: "allowance",
    title: "Kids Allowance",
    icon: "🧒",
    body: [
      "Track an allowance for kids under 18. Create a kid profile with a name, color, and birthdate, then add chores with a pay amount and due date.",
      "Mark chores complete to add to the kid's earned balance. Use the Greenlight Sync card to record card loads and export pending payouts as CSV to load into Greenlight manually.",
      "Each kid shows earned, loaded, and unsynced totals so you always know what still needs to be paid out.",
    ],
  },
  {
    id: "forecast",
    title: "Cash Flow Forecast",
    icon: "📉",
    body: [
      "Projects your cash position forward based on confirmed income, scheduled bills, and recurring expenses. Conservative, Expected, and Optimistic scenarios adjust the assumptions.",
      "The forecast rebases onto your confirmed ledger cash balance.",
    ],
  },
  {
    id: "calendar",
    title: "Calendar",
    icon: "📅",
    body: [
      "A month-grid calendar showing every bill, income, and expense on the day it hits. Spot cash-flow crunches at a glance — days with multiple bills stand out visually.",
      "Jump between months and click a day to see its full transaction list.",
    ],
  },
  {
    id: "tax",
    title: "Tax Tracking",
    icon: "🧮",
    body: [
      "Track tax-deductible expenses and charitable contributions throughout the year by category. Mark expenses as deductible so they roll up into your tax summary.",
      "Estimate your annual tax liability and see your effective rate. The Year Review page ties it all together with a full annual breakdown.",
    ],
  },
  {
    id: "reports",
    title: "Reports & Analytics",
    icon: "📋",
    body: [
      "Annual Summary combines income, expenses, and bills in one view with a monthly bar chart. The Bills tab shows upcoming, overdue, paid, and annualized bill totals.",
      "Export full summary reports, bill lists, and net-worth statements as PDFs with one click.",
      "Export your data as a backup file from Settings anytime.",
    ],
  },
  {
    id: "insights",
    title: "Financial Insights",
    icon: "💡",
    body: [
      "Smart Insights flag anomalies in your spending — unusual transactions, category spikes, and month-over-month trends — so you catch problems early.",
      "Year-over-year stat cards compare this month's income and spending to the same month last year.",
      "The Advisory & Knowledge section benchmarks your finances against healthy targets: Savings Rate (vs the 50/30/20 rule), Debt-to-Income ratio, and expense stability — with plain-English advice on what to improve.",
    ],
  },
  {
    id: "year-review",
    title: "Year Review",
    icon: "🗓️",
    body: [
      "A full annual recap: total income, spending, net savings, and category breakdowns across the whole year, presented as a shareable summary.",
      "See your biggest wins and your highest-spending categories, and compare year-over-year growth at a glance.",
    ],
  },
  {
    id: "templates",
    title: "Templates",
    icon: "📋",
    body: [
      "Save your common transactions as templates so you can record them in one click — recurring bills, regular paychecks, or frequent transfers.",
      "Templates live in Settings and speed up data entry for anything you log repeatedly.",
    ],
  },
  {
    id: "family",
    title: "Family Sharing",
    icon: "👨‍👩‍👧",
    body: [
      "Invite family members from Settings to share your account. Members can view everything; you control whether they have edit access.",
      "Family members sign in with their own credentials and see your shared data — never anyone else's.",
    ],
  },
  {
    id: "pwa",
    title: "Install as an App",
    icon: "📱",
    body: [
      "RocketLedger is a Progressive Web App — install it on your phone or desktop home screen without an app store. Tap the Install App button (in the header or on the sign-in page) to start the flow.",
      "On Android (Chrome): the install fires automatically when supported; otherwise open the menu (⋮) and tap 'Install and create shortcut'. On iOS: tap the Share button, then 'Add to Home Screen'.",
      "Updates are automatic — the app fetches the latest version each time it opens, and a 'What's New' banner highlights recent changes on the first launch of each session. If a stale version ever fails to load, the app self-heals — it clears its cache and reloads the latest version automatically.",
      "Press Ctrl+K (or ⌘K) anywhere to open the Command Palette and jump to any page instantly.",
    ],
  },
  {
    id: "sync",
    title: "Cloud Sync & Data",
    icon: "☁️",
    body: [
      "Your data syncs automatically to your private cloud account when you log in. New sign-ups start with a fresh, empty account.",
      "Realtime sync keeps multiple devices in step — changes on one device appear on the others within moments when both are open.",
      "Export a backup from Settings → Data, or clear all data to start fresh. Demo data can be loaded from Settings too.",
      "Each user's data is isolated — you never see another user's data, and they never see yours.",
    ],
  },
  {
    id: "notifications",
    title: "Notifications & Alerts",
    icon: "🔔",
    body: [
      "Enable push notifications in Settings to get reminders for upcoming bills, budget thresholds, and spending alerts — even when the app isn't open.",
      "The notification bell in the header shows your recent in-app alerts at a glance.",
    ],
  },
];

export function ManualDialog({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const [active, setActive] = useState<string>("getting-started");
  const section = SECTIONS.find((s) => s.id === active) ?? SECTIONS[0];
  if (!section) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[85vh] max-w-4xl gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle className="flex items-center gap-2 font-display text-lg">
            <BookOpen className="h-5 w-5 text-primary" />
            RocketLedger Manual
          </DialogTitle>
        </DialogHeader>
        <div className="flex max-h-[calc(85vh-4rem)] min-h-[400px]">
          {/* Sidebar nav */}
          <nav className="w-52 shrink-0 overflow-y-auto border-r border-border bg-muted/30 p-2 scrollbar-thin">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => setActive(s.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors",
                  active === s.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <span className="text-base">{s.icon}</span>
                <span className="truncate">{s.title}</span>
              </button>
            ))}
          </nav>
          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
            <h2 className="mb-1 flex items-center gap-2 font-display text-xl font-bold text-foreground">
              <span className="text-2xl">{section.icon}</span>
              {section.title}
            </h2>
            <div className="mt-4 space-y-3">
              {section.body.map((p, i) => (
                <p key={i} className="text-sm leading-relaxed text-muted-foreground">
                  {p}
                </p>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ManualButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="RocketLedger manual"
        title="How it works (Manual)"
        className="shrink-0"
      >
        <BookOpen className="h-5 w-5" />
      </Button>
      <ManualDialog open={open} setOpen={setOpen} />
    </>
  );
}
