// Budget editor modal — create or edit a month's budget. Supports both the
// shared household budget (memberId null) and a single member's envelope.

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/finance/store";
import { money, monthLabel } from "@/lib/finance/money";
import {
  getHouseholdBudget,
  getMemberBudget,
  upsertMemberBudgetOp,
} from "@/lib/finance/household-budget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ID } from "@/lib/finance/types";

export type BudgetMethod = "zero-based" | "50-30-20" | "custom";

export function BudgetEditor({
  year,
  month,
  method,
  setMethod,
  memberId,
  memberName,
  onClose,
}: {
  year: number;
  month: number;
  method: BudgetMethod;
  setMethod: (m: BudgetMethod) => void;
  memberId: ID | null;
  memberName?: string | undefined;
  onClose: () => void;
}) {
  const { state, upsertBudget, setState } = useFinance();
  const existing = memberId
    ? getMemberBudget(state, year, month, memberId)
    : getHouseholdBudget(state, year, month);
  const [lines, setLines] = useState(existing?.lines || []);
  const [m, setM] = useState(method);
  const [rollover, setRollover] = useState(existing?.rollover ?? false);
  const [selCat, setSelCat] = useState("");
  const [catAmt, setCatAmt] = useState(0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-1 font-display text-lg font-bold">
          {existing ? "Edit" : "Create"} Budget — {monthLabel(year, month)}
        </h2>
        <p className="mb-4 text-xs text-muted-foreground">
          {memberId ? `Envelope for ${memberName ?? "member"}` : "Shared household budget"}
        </p>
        <div className="mb-4 grid grid-cols-3 gap-2">
          {(["zero-based", "50-30-20", "custom"] as BudgetMethod[]).map((opt) => (
            <Button
              key={opt}
              variant={m === opt ? "default" : "outline"}
              size="sm"
              onClick={() => setM(opt)}
              className="text-xs sm:text-sm"
            >
              {opt === "zero-based" ? "Zero-Based" : opt === "50-30-20" ? "50/30/20" : "Custom"}
            </Button>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <Select value={selCat || "none"} onValueChange={(v) => setSelCat(v === "none" ? "" : v)}>
            <SelectTrigger className="min-w-[140px] flex-1">
              <SelectValue placeholder="Add category" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {state.categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="number"
            step="0.01"
            placeholder="Amount"
            value={catAmt ? catAmt / 100 : ""}
            onChange={(e) => setCatAmt(Math.round((parseFloat(e.target.value) || 0) * 100))}
            className="w-28 sm:w-32"
          />
          <Button
            size="icon"
            aria-label="Add budget line"
            onClick={() => {
              if (!selCat) {
                toast.error("Pick a category");
                return;
              }
              if (lines.some((l) => l.categoryId === selCat)) {
                toast.error("Already added");
                return;
              }
              setLines([...lines, { categoryId: selCat, amount: catAmt }]);
              setSelCat("");
              setCatAmt(0);
            }}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="mb-4 space-y-2">
          {lines.map((l) => {
            const cat = state.categories.find((c) => c.id === l.categoryId);
            return (
              <div
                key={l.categoryId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
              >
                <span className="min-w-0 flex-1 text-sm font-medium">{cat?.name}</span>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={l.amount / 100}
                    onChange={(e) =>
                      setLines(
                        lines.map((x) =>
                          x.categoryId === l.categoryId
                            ? {
                                ...x,
                                amount: Math.round((parseFloat(e.target.value) || 0) * 100),
                              }
                            : x,
                        ),
                      )
                    }
                    className="w-24 sm:w-28"
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Remove budget line"
                    onClick={() => setLines(lines.filter((x) => x.categoryId !== l.categoryId))}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          })}
          {lines.length === 0 && (
            <div className="text-sm text-muted-foreground">No budget lines yet.</div>
          )}
        </div>
        <div className="mb-4 flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
          <span>Total</span>
          <span className="font-semibold tabular-nums">
            {money(lines.reduce((s, l) => s + l.amount, 0))}
          </span>
        </div>
        <label className="mb-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={rollover}
            onChange={(e) => setRollover(e.target.checked)}
            className="size-4 rounded border-input"
          />{" "}
          Allow rollover
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              setMethod(m);
              const next = { year, month, method: m, lines, rollover, memberId };
              setState((s) =>
                memberId
                  ? upsertMemberBudgetOp(
                      { ...s, preferences: { ...s.preferences, budgetMethod: m } },
                      next,
                    )
                  : { ...s, preferences: { ...s.preferences, budgetMethod: m } },
              );
              if (!memberId) upsertBudget(next);
              toast.success("Budget saved");
              onClose();
            }}
          >
            Save Budget
          </Button>
        </div>
      </div>
    </div>
  );
}
