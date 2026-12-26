// LedgerActionBar — the horizontal row of "add" quick actions at the top of the
// Transaction Ledger. Extracted from the ledger route so the route file stays
// focused on table state, and so the "Can I Afford It?" simulator has a single
// entry point here that shares the exact same dialog as the dashboard.
import {
  ArrowLeftRight,
  Coins,
  CreditCard,
  PiggyBank,
  Receipt,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AffordabilityButton } from "@/components/finance/AffordabilityDialog";

export interface LedgerActionBarProps {
  onAddIncome: () => void;
  onAddExpense: () => void;
  onAddBill: () => void;
  onAddTransfer: () => void;
  onAddDebt: () => void;
  onAddGoal: () => void;
  onAddRefund: () => void;
  onAddCredit: () => void;
}

export function LedgerActionBar({
  onAddIncome,
  onAddExpense,
  onAddBill,
  onAddTransfer,
  onAddDebt,
  onAddGoal,
  onAddRefund,
  onAddCredit,
}: LedgerActionBarProps) {
  return (
    <div className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 touch-scroll">
      <Button size="sm" onClick={onAddIncome}>
        <TrendingUp className="h-4 w-4" /> Add Income
      </Button>
      <Button size="sm" variant="secondary" onClick={onAddExpense}>
        <TrendingDown className="h-4 w-4" /> Add Expense
      </Button>
      <Button size="sm" variant="secondary" onClick={onAddBill}>
        <Receipt className="h-4 w-4" /> Add Bill
      </Button>
      <Button size="sm" variant="secondary" onClick={onAddTransfer}>
        <ArrowLeftRight className="h-4 w-4" /> Transfer
      </Button>
      <Button size="sm" variant="secondary" onClick={onAddDebt}>
        <CreditCard className="h-4 w-4" /> Add Debt
      </Button>
      <Button size="sm" variant="secondary" onClick={onAddGoal}>
        <PiggyBank className="h-4 w-4" /> Set Goal
      </Button>
      <Button size="sm" variant="secondary" onClick={onAddRefund}>
        <RotateCcw className="h-4 w-4" /> Add Refund
      </Button>
      <Button size="sm" variant="secondary" onClick={onAddCredit}>
        <Coins className="h-4 w-4" /> Add Credit
      </Button>
      <AffordabilityButton label="Can I Afford It?" className="shrink-0" />
    </div>
  );
}
