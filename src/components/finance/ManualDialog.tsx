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
      "The dashboard is your daily snapshot. Available Cash comes from your confirmed ledger balance. Monthly Income and Monthly Expenses come from the Income Manager and Expense Tracker.",
      "Every card is clickable — tap Available Cash to go to My Accounts, Monthly Income to the Income Manager, and so on.",
      "The Cash Runway card shows how many days your available cash covers essential expenses if income stops. Customize which cards show via the gear icon.",
    ],
  },
  {
    id: "ledger",
    title: "Transaction Ledger",
    icon: "📖",
    body: [
      "The ledger is the heart of RocketLedger — a unified, chronological log of every financial movement: income, expenses, bills, transfers, debt payments, and refunds.",
      "Transactions start UNCONFIRMED. Your Running Balance only changes when you click the green checkmark to confirm a transaction. The Projected Balance column shows what the balance will be once everything is confirmed.",
      "Confirmed transactions get a blue highlight and green outline, and sort to the top (after opening balances). Unconfirmed transactions have a darker background.",
      "Use the Simulation tab to test what-if scenarios — check and uncheck transactions to see how your balance would change without affecting the real ledger.",
      "You can edit any transaction inline (click a cell) or via the pencil button. Add notes and tags to any transaction for better tracking.",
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
      "The Monthly tab shows bills grouped by month. Mark a bill paid to debit the account and record the payment.",
      "Annualized bill totals in reports are calculated per-bill (not per-occurrence) to avoid inflation.",
    ],
  },
  {
    id: "budget",
    title: "Monthly Budget",
    icon: "🐷",
    body: [
      "Set spending limits per category for each month. Progress bars show how much you've spent vs. your limit, with color-coded warnings as you approach the limit.",
      "Bills count toward budget categories automatically since bills create linked expenses.",
      "Use the 50/30/20 method or set custom allocations in Settings.",
    ],
  },
  {
    id: "debt",
    title: "Debt Manager",
    icon: "💳",
    body: [
      "Track loans and credit card balances with APR, minimum payment, and payoff strategy. Payments split automatically into interest and principal.",
      "Use the snowball or avalanche method to plan your payoff order. The debt-free date is calculated from your payment plan.",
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
    id: "forecast",
    title: "Cash Flow Forecast",
    icon: "📉",
    body: [
      "Projects your cash position forward based on confirmed income, scheduled bills, and recurring expenses. Conservative, Expected, and Optimistic scenarios adjust the assumptions.",
      "The forecast rebases onto your confirmed ledger cash balance.",
    ],
  },
  {
    id: "reports",
    title: "Reports & Analytics",
    icon: "📋",
    body: [
      "Annual Summary combines income, expenses, and bills in one view with a monthly bar chart. The Bills tab shows upcoming, overdue, paid, and annualized bill totals.",
      "Export your data as a backup file from Settings anytime.",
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
    id: "sync",
    title: "Cloud Sync & Data",
    icon: "☁️",
    body: [
      "Your data syncs automatically to your private cloud account when you log in. New sign-ups start with a fresh, empty account.",
      "Export a backup from Settings → Data, or clear all data to start fresh. Demo data can be loaded from Settings too.",
      "Each user's data is isolated — you never see another user's data, and they never see yours.",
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
