// "Can I Afford It?" — the shared purchase simulator.
//
// Every entry point (dashboard, Ask My Money, Cash Flow Forecast, Transaction
// Ledger quick actions) opens THIS dialog, so there is exactly one simulator.
// The simulation is pure: nothing is written to the ledger until the user picks
// an explicit action at the bottom.

import { useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Bot, FlaskConical, PiggyBank, Save, Sparkles, Target, Wallet } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { money, todayISO, toCents } from "@/lib/finance/money";
import { useFinance } from "@/lib/finance/store";
import { simulatePurchase } from "@/lib/finance/affordability";
import { defaultAccountId, minReserveForAccount } from "@/lib/finance/forecast-events";
import { askMoney } from "@/lib/finance/ask";
import type { AskAnswer } from "@/lib/finance/ask/context";
import type { AffordabilityScenario } from "@/lib/finance/types";
import { uid } from "@/lib/finance/money";
import {
  AffordabilityForm,
  type AffordabilityFormValues,
} from "@/components/finance/AffordabilityForm";
import { AffordabilityResults } from "@/components/finance/AffordabilityResults";

function initialValues(
  accountId: string,
  minReserve: number,
  amount?: number,
  name?: string,
): AffordabilityFormValues {
  return {
    name: name ?? "",
    amount: amount && amount > 0 ? (amount / 100).toFixed(2) : "",
    date: todayISO(),
    accountId,
    categoryId: "none",
    recurring: false,
    frequency: "monthly",
    minReserve: (minReserve / 100).toFixed(2),
    horizonDays: 30,
    includeExpectedIncome: true,
    notes: "",
  };
}

export function AffordabilityDialog({
  open,
  onOpenChange,
  initialAmount,
  initialName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAmount?: number;
  initialName?: string;
}) {
  const { state, setState, addExpense, addGoal } = useFinance();
  const navigate = useNavigate();
  const amountRef = useRef<HTMLInputElement | null>(null);

  const defaultAccount = defaultAccountId(state) ?? "";
  const [values, setValues] = useState<AffordabilityFormValues>(() =>
    initialValues(
      defaultAccount,
      minReserveForAccount(state, defaultAccount || null),
      initialAmount,
      initialName,
    ),
  );
  const [dirty, setDirty] = useState(true);
  const [ran, setRan] = useState(false);
  const [askAnswer, setAskAnswer] = useState<AskAnswer | null>(null);
  const [showScenarios, setShowScenarios] = useState(false);

  const amountCents = Math.round((Number(values.amount) || 0) * 100);
  const reserveCents = Math.round((Number(values.minReserve) || 0) * 100);

  const result = useMemo(
    () =>
      simulatePurchase(state, {
        name: values.name,
        amount: amountCents,
        date: values.date,
        accountId: values.accountId || null,
        categoryId: values.categoryId === "none" ? null : values.categoryId,
        recurring: values.recurring,
        frequency: values.frequency,
        minReserve: reserveCents,
        horizonDays: values.horizonDays,
        includeExpectedIncome: values.includeExpectedIncome,
      }),
    [state, values, amountCents, reserveCents],
  );

  const onChange = (patch: Partial<AffordabilityFormValues>) => {
    setValues((v) => ({ ...v, ...patch }));
    setDirty(true);
    setAskAnswer(null);
  };

  const run = () => {
    setRan(true);
    setDirty(false);
    if (amountCents <= 0) {
      toast.error("Enter a purchase amount first.");
      return;
    }
    toast.success(`Simulation complete — ${result.status.replace("-", " ")}.`);
  };

  const saveScenario = () => {
    if (amountCents <= 0) {
      toast.error("Enter a purchase amount first.");
      return;
    }
    const scenario: AffordabilityScenario = {
      id: uid(),
      name: values.name.trim() || "Untitled purchase",
      amount: amountCents,
      date: values.date,
      accountId: values.accountId || null,
      categoryId: values.categoryId === "none" ? null : values.categoryId,
      recurring: values.recurring,
      frequency: values.frequency,
      minReserve: reserveCents,
      horizonDays: values.horizonDays,
      status: result.status,
      createdAt: new Date().toISOString(),
    };
    setState((s) => ({
      ...s,
      affordabilityScenarios: [...(s.affordabilityScenarios ?? []), scenario],
    }));
    toast.success("Scenario saved.");
  };

  const loadScenario = (sc: AffordabilityScenario) => {
    setValues({
      name: sc.name,
      amount: (sc.amount / 100).toFixed(2),
      date: sc.date,
      accountId: sc.accountId ?? defaultAccount,
      categoryId: sc.categoryId ?? "none",
      recurring: sc.recurring,
      frequency: sc.frequency,
      minReserve: (sc.minReserve / 100).toFixed(2),
      horizonDays: sc.horizonDays,
      includeExpectedIncome: true,
      notes: "",
    });
    setDirty(true);
    setShowScenarios(false);
    toast(`Loaded “${sc.name}”.`);
  };

  const deleteScenario = (id: string) => {
    setState((s) => ({
      ...s,
      affordabilityScenarios: (s.affordabilityScenarios ?? []).filter((x) => x.id !== id),
    }));
  };

  const addAsExpense = (date: string, label: string) => {
    if (amountCents <= 0) {
      toast.error("Enter a purchase amount first.");
      return;
    }
    addExpense({
      name: values.name.trim() || "Planned purchase",
      amount: amountCents,
      date,
      merchant: "",
      categoryId:
        values.categoryId === "none" ? (state.categories[0]?.id ?? "") : values.categoryId,
      subcategory: "",
      accountId: values.accountId || null,
      paymentMethod: "other",
      recurring: false,
      essential: false,
      notes: values.notes,
    });
    toast.success(`${label} added to your expenses.`);
    onOpenChange(false);
  };

  const createGoal = () => {
    if (amountCents <= 0) {
      toast.error("Enter a purchase amount first.");
      return;
    }
    addGoal({
      name: values.name.trim() || "Purchase goal",
      targetAmount: amountCents,
      currentAmount: 0,
      heldAmount: 0,
      targetDate: values.date,
      monthlyContribution: Math.max(1, Math.round(amountCents / 6)),
      accountId: values.accountId || null,
      priority: 1,
      notes: values.notes,
    });
    toast.success("Savings goal created.");
    onOpenChange(false);
  };

  const ask = () => {
    const q =
      amountCents > 0 ? `Can I afford ${money(amountCents)}?` : "How much is safe to spend?";
    setAskAnswer(askMoney(q, state));
  };

  const scenarios = state.affordabilityScenarios ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-3xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-primary" /> Can I Afford It?
          </DialogTitle>
          <DialogDescription>
            Simulate a purchase against your real cash flow. Nothing is saved to your ledger unless
            you choose an action below.
          </DialogDescription>
        </DialogHeader>

        <AffordabilityForm
          state={state}
          values={values}
          onChange={onChange}
          amountRef={amountRef}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={run}>
            <Sparkles className="h-4 w-4" /> Run simulation
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              amountRef.current?.focus();
              amountRef.current?.select();
            }}
          >
            Adjust purchase
          </Button>
          <Button size="sm" variant="outline" onClick={saveScenario}>
            <Save className="h-4 w-4" /> Save scenario
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowScenarios((v) => !v)}>
            Compare ({scenarios.length})
          </Button>
          <Button size="sm" variant="outline" onClick={ask}>
            <Bot className="h-4 w-4" /> Ask My Money
          </Button>
        </div>

        {showScenarios && (
          <div className="rounded-lg border border-border p-3">
            <div className="mb-2 text-xs font-medium text-muted-foreground">Saved scenarios</div>
            {scenarios.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No saved scenarios yet — run a simulation and click Save scenario.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {scenarios.map((sc) => (
                  <li key={sc.id} className="flex items-center gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-foreground">{sc.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {money(sc.amount)}
                    </span>
                    <Badge variant="secondary" className="shrink-0 text-[10px] capitalize">
                      {sc.status.replace("-", " ")}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2"
                      onClick={() => loadScenario(sc)}
                    >
                      Load
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-destructive"
                      onClick={() => deleteScenario(sc.id)}
                    >
                      Delete
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {ran && dirty && (
          <p className="text-xs text-warning">
            Inputs changed — run the simulation again to refresh the verdict.
          </p>
        )}

        {ran && <AffordabilityResults result={result} />}

        {askAnswer && (
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
            <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-primary">
              <Bot className="h-4 w-4" /> {askAnswer.title}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{askAnswer.summary}</p>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {askAnswer.points.map((p, i) => (
                <li key={i}>• {p}</li>
              ))}
            </ul>
            <Button
              size="sm"
              variant="ghost"
              className="mt-2 h-7 px-2 text-xs"
              onClick={() => {
                onOpenChange(false);
                void navigate({ to: "/ask" });
              }}
            >
              Open Ask My Money
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => addAsExpense(values.date, "Planned expense")}
          >
            <Wallet className="h-4 w-4" /> Add as planned expense
          </Button>
          <Button size="sm" variant="secondary" onClick={() => addAsExpense(todayISO(), "Expense")}>
            <Wallet className="h-4 w-4" /> Add as completed expense
          </Button>
          <Button size="sm" variant="secondary" onClick={createGoal}>
            <Target className="h-4 w-4" /> Create savings goal
          </Button>
          <div className="flex-1" />
          <Button size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Small inline trigger used by the dashboard/forecast/ledger quick actions. */
export function AffordabilityButton({
  className,
  label = "Can I Afford It?",
  amount,
  name,
}: {
  className?: string;
  label?: string;
  amount?: number;
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" className={className} onClick={() => setOpen(true)}>
        <PiggyBank className="h-4 w-4" /> {label}
      </Button>
      <AffordabilityDialog
        open={open}
        onOpenChange={setOpen}
        {...(amount !== undefined ? { initialAmount: amount } : {})}
        {...(name !== undefined ? { initialName: name } : {})}
      />
    </>
  );
}

export { toCents };
