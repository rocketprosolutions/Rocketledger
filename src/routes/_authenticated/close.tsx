import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Eye,
  Flag,
  Lock,
  PiggyBank,
  Receipt,
  Scale,
  Unlock,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate } from "@/lib/finance/money";
import { confirmAll } from "@/lib/finance/ledger-confirm";
import {
  canClose,
  closeMonth,
  closeSummary,
  recordSweep,
  reopenMonth,
  setCloseNote,
  suggestedCloseMonth,
  toggleCloseStep,
  type CloseStepId,
} from "@/lib/finance/monthly-close";
import { AppLayout } from "@/components/finance/AppLayout";
import { SectionCard, StatCard } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/close")({
  head: () => ({
    meta: [
      { title: "Monthly Close — RocketLedger" },
      {
        name: "description",
        content:
          "Close out the month in one guided pass: confirm pending transactions, reconcile accounts, review the budget, and sweep leftover cash into savings.",
      },
      { property: "og:title", content: "Monthly Close — RocketLedger" },
      {
        property: "og:description",
        content: "A guided month-end checklist built from your real ledger.",
      },
    ],
  }),
  component: ClosePage,
});

const STEP_ICON: Record<CloseStepId, React.ComponentType<{ className?: string }>> = {
  confirm: Receipt,
  reconcile: Scale,
  budget: PiggyBank,
  review: Eye,
  sweep: Wallet,
  close: Flag,
};

function ClosePage() {
  const { state, setState, contributeGoal } = useFinance();
  const [cursor, setCursor] = useState(() => suggestedCloseMonth());
  const [goalId, setGoalId] = useState("");
  const summary = useMemo(() => closeSummary(state, cursor.year, cursor.month), [state, cursor]);

  const goals = state.goals;
  const activeGoalId = goalId || goals[0]?.id || "";
  const readyToClose = canClose(summary);
  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return now.getFullYear() === cursor.year && now.getMonth() === cursor.month;
  }, [cursor]);

  const shift = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  const confirmPending = () => {
    const ids = summary.pending.map((p) => p.id);
    if (!ids.length) return;
    setState((s) => confirmAll(s, ids));
    toast.success(`Confirmed ${ids.length} transaction${ids.length === 1 ? "" : "s"}`);
  };

  const sweep = () => {
    if (!activeGoalId || summary.leftover <= 0) return;
    const amount = summary.leftover;
    // Date the contribution at the end of the month so the ledger entry lands
    // inside it — the surplus is then genuinely allocated, not double counted.
    contributeGoal(activeGoalId, amount, summary.range.to);
    setState((s) => recordSweep(s, cursor.year, cursor.month, amount));
    toast.success(`Swept ${money(amount)} into savings`);
  };

  const closeIt = () => {
    setState((s) => closeMonth(s, cursor.year, cursor.month));
    toast.success(`${summary.label} closed`);
  };

  const reopen = () => {
    setState((s) => reopenMonth(s, cursor.year, cursor.month));
    toast.success(`${summary.label} reopened`);
  };

  return (
    <AppLayout
      title="Monthly Close"
      description="One guided pass to close out the month"
      actions={
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={() => shift(-1)}
            aria-label="Previous month"
            className="h-8 w-8"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => shift(1)}
            aria-label="Next month"
            className="h-8 w-8"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      {/* Month + progress */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-foreground sm:text-xl">
                {summary.label}
              </h2>
              {summary.closedAt ? (
                <Badge variant="secondary" className="gap-1 text-[10px]">
                  <Lock className="h-3 w-3" /> Closed
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px]">
                  In progress
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {summary.doneCount} of {summary.totalCount} steps complete
              {isCurrentMonth && !summary.closedAt ? " · this month is still in progress" : ""}
            </p>
          </div>
          <div className="text-right">
            <div className="font-display text-2xl font-bold tabular-nums text-foreground">
              {summary.progress}%
            </div>
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
              complete
            </div>
          </div>
        </div>
        <Progress value={summary.progress} className="mt-3 h-2" />
      </div>

      {/* Month figures — same engine as the dashboard and ledger */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard
          label="Income"
          value={money(summary.flows.income)}
          tone="positive"
          sub={summary.label}
        />
        <StatCard
          label="Expenses"
          value={money(summary.flows.expenses)}
          tone="negative"
          sub={summary.label}
        />
        <StatCard
          label="Net Cash Flow"
          value={money(summary.flows.net)}
          tone={summary.flows.net >= 0 ? "positive" : "negative"}
          sub={`${summary.flows.savingsRate.toFixed(0)}% savings rate`}
        />
        <StatCard
          label="Unallocated Surplus"
          value={money(summary.leftover)}
          tone={summary.leftover > 0 ? "info" : "default"}
          sub={summary.leftover > 0 ? "available to sweep" : "nothing to sweep"}
        />
      </div>

      {/* Checklist */}
      <div className="mt-4 space-y-3">
        {summary.steps.map((step, idx) => {
          const Icon = STEP_ICON[step.id];
          return (
            <div
              key={step.id}
              className={cn(
                "rounded-xl border bg-card p-3.5 sm:p-4",
                step.done ? "border-success/30 bg-success/5" : "border-border",
              )}
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    step.done ? "bg-success/15 text-success" : "bg-muted text-muted-foreground",
                  )}
                >
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Step {idx + 1}
                    </span>
                    <h3 className="font-display text-sm font-semibold text-foreground">
                      {step.title}
                    </h3>
                    {!step.blocking && (
                      <Badge variant="outline" className="text-[10px]">
                        optional
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{step.detail}</p>

                  {/* Per-step actions */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {step.id === "confirm" && !step.done && (
                      <Button size="sm" onClick={confirmPending}>
                        Confirm all {summary.pending.length}
                      </Button>
                    )}
                    {step.id === "confirm" && !step.done && (
                      <Button size="sm" variant="outline" asChild>
                        <Link to="/ledger">Open ledger</Link>
                      </Button>
                    )}

                    {step.id === "reconcile" && !step.done && (
                      <Button size="sm" variant="outline" asChild>
                        <Link to="/accounts">Reconcile accounts</Link>
                      </Button>
                    )}

                    {step.id === "budget" && (
                      <Button size="sm" variant={step.done ? "outline" : "default"} asChild>
                        <Link to="/budget">{step.done ? "View budget" : "Review budget"}</Link>
                      </Button>
                    )}

                    {step.id === "review" && (
                      <Button
                        size="sm"
                        variant={step.done ? "outline" : "default"}
                        onClick={() =>
                          setState((s) => toggleCloseStep(s, cursor.year, cursor.month, "review"))
                        }
                      >
                        {step.done ? "Reviewed — undo" : "Mark reviewed"}
                      </Button>
                    )}

                    {step.id === "sweep" && summary.leftover > 0 && (
                      <>
                        {goals.length > 0 ? (
                          <>
                            <Select value={activeGoalId} onValueChange={setGoalId}>
                              <SelectTrigger className="h-8 w-full max-w-[220px] text-xs">
                                <SelectValue placeholder="Choose a goal" />
                              </SelectTrigger>
                              <SelectContent>
                                {goals.map((g) => (
                                  <SelectItem key={g.id} value={g.id}>
                                    {g.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button size="sm" onClick={sweep}>
                              Sweep {money(summary.leftover)}
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" variant="outline" asChild>
                            <Link to="/savings">Create a savings goal</Link>
                          </Button>
                        )}
                        {step.done && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setState((s) =>
                                toggleCloseStep(s, cursor.year, cursor.month, "sweep"),
                              )
                            }
                          >
                            Undo
                          </Button>
                        )}
                      </>
                    )}

                    {step.id === "close" &&
                      (summary.closedAt ? (
                        <Button size="sm" variant="outline" onClick={reopen}>
                          <Unlock className="h-3.5 w-3.5" /> Reopen month
                        </Button>
                      ) : (
                        <Button size="sm" onClick={closeIt} disabled={!readyToClose}>
                          <Lock className="h-3.5 w-3.5" /> Close {summary.label}
                        </Button>
                      ))}
                  </div>

                  {step.id === "close" && !summary.closedAt && !readyToClose && (
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-warning">
                      <AlertTriangle className="h-3 w-3" />
                      Finish the required steps above to close the month.
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pending rows + over-budget detail */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Pending this month"
          action={
            <Badge variant="outline" className="text-[10px]">
              {summary.pending.length}
            </Badge>
          }
        >
          {summary.pending.length ? (
            <div className="space-y-2">
              {summary.pending.slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">
                      {p.description}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.type === "income" ? "Expected income" : "Unpaid bill"} ·{" "}
                      {shortDate(p.date)}
                    </div>
                  </div>
                  <div className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                    {money(p.amount)}
                  </div>
                </div>
              ))}
              {summary.pending.length > 8 && (
                <p className="text-xs text-muted-foreground">
                  +{summary.pending.length - 8} more in the ledger
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" /> Nothing pending for this month.
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Over budget"
          action={
            <Badge
              variant="outline"
              className={cn(
                "text-[10px]",
                summary.overBudget.length && "border-destructive/40 text-destructive",
              )}
            >
              {summary.overBudget.length}
            </Badge>
          }
        >
          {summary.overBudget.length ? (
            <div className="space-y-2">
              {summary.overBudget.map((o) => (
                <div
                  key={o.name}
                  className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{o.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {money(o.spent)} of {money(o.budgeted)}
                    </div>
                  </div>
                  <div className="shrink-0 text-sm font-semibold tabular-nums text-destructive">
                    +{money(o.spent - o.budgeted)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-3 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" />
              {summary.budget
                ? "Every budget category is within its limit."
                : "No budget set for this month."}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Close note */}
      <div className="mt-4">
        <SectionCard title="Close note">
          <NoteField
            key={`${cursor.year}-${cursor.month}`}
            value={summary.note}
            onCommit={(v) => setState((s) => setCloseNote(s, cursor.year, cursor.month, v))}
          />
          {summary.sweptAmount > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              {money(summary.sweptAmount)} swept to savings for this month.
            </p>
          )}
        </SectionCard>
      </div>

      <p className="mt-4 text-center text-[11px] text-muted-foreground">
        Figures come from the same ledger the dashboard and reports use · {summary.range.from} →{" "}
        {summary.range.to}
      </p>
    </AppLayout>
  );
}

/** Local draft so typing does not write to the synced state on every keystroke. */
function NoteField({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <Textarea
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      placeholder="Anything worth remembering about this month? (optional)"
      className="min-h-[72px] text-sm"
    />
  );
}
