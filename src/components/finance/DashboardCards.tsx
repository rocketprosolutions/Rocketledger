import { Link } from "@tanstack/react-router";
import { type ReactNode } from "react";
import { StatCard } from "@/components/finance/widgets";
import { Wallet, Target, TrendingUp, PiggyBank, CreditCard, Hourglass } from "lucide-react";
import { money } from "@/lib/finance/money";

/**
 * Clickable dashboard stat cards for the second stat row (savings, net worth)
 * and the cash-flow row. Each card navigates to the page that manages the
 * underlying data.
 */
export function DashboardStatLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to as never}
      className="block transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
    >
      {children}
    </Link>
  );
}

export function SavingsCard({ value, goals }: { value: number; goals: number }) {
  return (
    <DashboardStatLink to="/savings">
      <StatCard
        label="Total Savings"
        value={money(value)}
        tone="positive"
        icon={<Target className="h-5 w-5" />}
        sub={`${goals} goals`}
      />
    </DashboardStatLink>
  );
}

export function NetWorthCard({ value }: { value: number }) {
  return (
    <DashboardStatLink to="/accounts">
      <StatCard
        label="Net Worth"
        value={money(value)}
        tone={value >= 0 ? "positive" : "negative"}
        icon={<Wallet className="h-5 w-5" />}
        sub="Assets − liabilities"
      />
    </DashboardStatLink>
  );
}

export function CashFlowCard({ value, sub }: { value: number; sub?: string }) {
  return (
    <DashboardStatLink to="/reports">
      <StatCard
        label="Net Cash Flow"
        value={money(value)}
        tone={value >= 0 ? "positive" : "negative"}
        icon={<TrendingUp className="h-5 w-5" />}
        sub={sub}
      />
    </DashboardStatLink>
  );
}

export function IncomeAfterExpensesCard({ value, sub }: { value: number; sub?: string }) {
  return (
    <DashboardStatLink to="/forecast">
      <StatCard
        label="Income After Expenses"
        value={money(value)}
        tone={value >= 0 ? "positive" : "negative"}
        icon={<PiggyBank className="h-5 w-5" />}
        sub={sub}
      />
    </DashboardStatLink>
  );
}

export function SavingsRateCard({ value, sub }: { value: number; sub?: string }) {
  return (
    <DashboardStatLink to="/savings">
      <StatCard
        label="Savings Rate"
        value={`${value.toFixed(0)}%`}
        tone={value >= 10 ? "positive" : "warning"}
        icon={<Target className="h-5 w-5" />}
        sub={sub}
      />
    </DashboardStatLink>
  );
}

export function DebtToIncomeCard({ value }: { value: number }) {
  return (
    <DashboardStatLink to="/debt">
      <StatCard
        label="Debt-to-Income"
        value={`${value.toFixed(0)}%`}
        tone={value <= 36 ? "positive" : "warning"}
        icon={<CreditCard className="h-5 w-5" />}
      />
    </DashboardStatLink>
  );
}

export function CashRunwayCard({
  label,
  tone,
  sub,
}: {
  label: string;
  tone: "default" | "positive" | "negative" | "warning" | "info";
  sub?: string;
}) {
  return (
    <DashboardStatLink to="/forecast">
      <StatCard
        label="Cash Runway"
        value={label}
        tone={tone}
        icon={<Hourglass className="h-5 w-5" />}
        sub={sub}
      />
    </DashboardStatLink>
  );
}
