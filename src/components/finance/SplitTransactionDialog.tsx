import { useState, useMemo, useEffect } from "react";
import { Plus, Trash2, AlertCircle, Check } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money } from "@/lib/finance/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Expense, ExpenseSplit } from "@/lib/finance/types";

export function SplitTransactionDialog({
  open,
  onOpenChange,
  expense,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  expense: Expense | null;
}) {
  const { state, updateExpense } = useFinance();
  const groups = useMemo(
    () => [...new Set(state.categories.map((c) => c.group))],
    [state.categories],
  );

  const [splits, setSplits] = useState<ExpenseSplit[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Re-seed splits whenever the dialog opens for a new expense.
  useEffect(() => {
    if (open && expense) {
      setSplits(
        expense.splits && expense.splits.length > 0
          ? expense.splits.map((s) => ({ ...s }))
          : [{ categoryId: expense.categoryId, amount: expense.amount, label: "" }],
      );
      setError(null);
    }
  }, [open, expense]);

  if (!expense) return null;

  const total = splits.reduce((s, x) => s + (x.amount || 0), 0);
  const remaining = expense.amount - total;
  const balanced = Math.abs(remaining) <= 1;

  const addRow = () =>
    setSplits((prev) => [
      ...prev,
      { categoryId: state.categories[0]?.id || "", amount: 0, label: "" },
    ]);

  const updateRow = (i: number, patch: Partial<ExpenseSplit>) =>
    setSplits((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  const removeRow = (i: number) =>
    setSplits((prev) => (prev.length === 1 ? prev : prev.filter((_, idx) => idx !== i)));

  const save = () => {
    if (!balanced) {
      setError(
        `Splits total ${money(total)} but expense is ${money(expense.amount)} — adjust so they match.`,
      );
      return;
    }
    if (splits.some((s) => !s.categoryId)) {
      setError("Every split needs a category.");
      return;
    }
    if (splits.some((s) => s.amount <= 0)) {
      setError("Split amounts must be greater than zero.");
      return;
    }
    const clean = splits
      .filter((s) => s.amount > 0)
      .map((s) => {
        const out: ExpenseSplit = { categoryId: s.categoryId, amount: s.amount };
        if (s.label) out.label = s.label;
        return out;
      });
    updateExpense(expense.id, { splits: clean });
    toast.success("Transaction split saved");
    onOpenChange(false);
  };

  const distributeEvenly = () => {
    const per = Math.round(expense.amount / splits.length);
    const last = expense.amount - per * (splits.length - 1);
    setSplits((prev) => prev.map((s, i) => ({ ...s, amount: i === prev.length - 1 ? last : per })));
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Split & Categorize</DialogTitle>
          <DialogDescription>
            Break <span className="font-semibold text-foreground">{expense.name}</span> (
            {money(expense.amount)}) across multiple categories so budgets and reports stay
            accurate.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {splits.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_110px_36px] gap-2 items-end">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">{i === 0 ? "Category" : ""}</Label>
                <Select
                  value={s.categoryId || "none"}
                  onValueChange={(v) => updateRow(i, { categoryId: v === "none" ? "" : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {groups.map((g) => (
                      <span key={g}>
                        {state.categories
                          .filter((c) => c.group === g)
                          .map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name}
                            </SelectItem>
                          ))}
                      </span>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">{i === 0 ? "Amount" : ""}</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={s.amount ? (s.amount / 100).toFixed(2) : ""}
                  onChange={(e) =>
                    updateRow(i, { amount: Math.round((parseFloat(e.target.value) || 0) * 100) })
                  }
                />
              </div>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => removeRow(i)}
                className="text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button size="sm" variant="outline" onClick={addRow}>
            <Plus className="h-4 w-4" /> Add split
          </Button>
          <Button size="sm" variant="ghost" onClick={distributeEvenly} disabled={splits.length < 2}>
            Distribute evenly
          </Button>
        </div>

        <div
          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm ${
            balanced
              ? "border-success/40 bg-success/10 text-success-foreground"
              : "border-warning/40 bg-warning/10 text-warning-foreground"
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {balanced ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {balanced ? "Balanced" : `${money(remaining)} ${remaining > 0 ? "remaining" : "over"}`}
          </span>
          <span className="tabular-nums text-muted-foreground">
            {money(total)} / {money(expense.amount)}
          </span>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!balanced}>
            Save split
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
