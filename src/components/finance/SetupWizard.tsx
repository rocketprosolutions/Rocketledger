// Guided setup wizard — an onboarding checklist for new accounts. Tracks
// completion of key setup steps and shows a progress banner until the user
// finishes the essentials. Steps derive from real state so they auto-complete
// as the user adds data. Dismissable once all essential steps are done.

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Wallet,
  TrendingUp,
  Receipt,
  LayoutDashboard,
  BookCheck,
  X,
  Check,
  ChevronRight,
  Rocket,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export interface SetupStep {
  id: string;
  label: string;
  to: string;
  done: boolean;
  essential: boolean;
  icon: typeof Wallet;
}

export function setupSteps(state: ReturnType<typeof useFinance>["state"]): SetupStep[] {
  return [
    {
      id: "account",
      label: "Add an account",
      to: "/accounts",
      done: state.accounts.length > 0,
      essential: true,
      icon: Wallet,
    },
    {
      id: "income",
      label: "Add income",
      to: "/income",
      done: state.income.length > 0,
      essential: true,
      icon: TrendingUp,
    },
    {
      id: "expense",
      label: "Record an expense",
      to: "/expenses",
      done: state.expenses.length > 0,
      essential: true,
      icon: Receipt,
    },
    {
      id: "bill",
      label: "Add a bill",
      to: "/bills",
      done: state.bills.length > 0,
      essential: true,
      icon: Receipt,
    },
    {
      id: "budget",
      label: "Set a monthly budget",
      to: "/budget",
      done: state.budgets.length > 0,
      essential: false,
      icon: LayoutDashboard,
    },
    {
      id: "ledger",
      label: "Confirm your first ledger transaction",
      to: "/ledger",
      done: (state.confirmedLedgerIds ?? []).length > 0,
      essential: false,
      icon: BookCheck,
    },
  ];
}

export function SetupWizard() {
  const { state, setState } = useFinance();
  const [dismissed, setDismissed] = useState(false);
  const steps = setupSteps(state);
  const essential = steps.filter((s) => s.essential);
  const done = essential.filter((s) => s.done).length;
  const allEssentialDone = done === essential.length;
  const totalDone = steps.filter((s) => s.done).length;
  const pct = (totalDone / steps.length) * 100;

  const hide = (state.setupWizardSeen ?? false) || dismissed || (allEssentialDone && dismissed);

  if (hide) return null;
  if (allEssentialDone && (state.setupWizardSeen ?? false)) return null;
  if (
    state.accounts.length > 0 &&
    state.income.length > 0 &&
    state.expenses.length > 0 &&
    (state.setupWizardSeen ?? false)
  )
    return null;

  return (
    <div className="mb-6 rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Rocket className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-foreground">
              Welcome to RocketLedger
            </h3>
            <p className="text-xs text-muted-foreground">
              Complete your setup to get the most out of your ledger.
            </p>
          </div>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 shrink-0"
          onClick={() => {
            setDismissed(true);
            setState((s) => ({ ...s, setupWizardSeen: true }));
          }}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {totalDone}/{steps.length} complete
          </span>
          <span>{pct.toFixed(0)}%</span>
        </div>
        <Progress value={pct} className="h-2" />
      </div>

      <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.id}
              to={s.to}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                s.done
                  ? "border-success/30 bg-success/10"
                  : "border-border bg-card hover:border-primary/40 hover:bg-primary/5",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  s.done ? "text-success" : "text-muted-foreground",
                )}
              />
              <span
                className={cn(
                  "min-w-0 flex-1 truncate",
                  s.done ? "text-muted-foreground line-through" : "text-foreground font-medium",
                )}
              >
                {s.label}
              </span>
              {s.done ? (
                <Check className="h-4 w-4 shrink-0 text-success" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
