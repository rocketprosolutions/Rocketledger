import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Target, Pencil, Trash2, Flame, DollarSign } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO, monthsBetween } from "@/lib/finance/money";
import { totalSavings, essentialMonthlyExpenses } from "@/lib/finance/selectors";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { QuickAddGoal } from "@/components/finance/quick-add";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { SavingsGoal } from "@/lib/finance/types";

export const Route = createFileRoute("/_authenticated/savings")({
  head: () => ({
    meta: [
      { title: "Savings & Goals — MyFinance Pro" },
      {
        name: "description",
        content: "Set savings goals, track progress, and calculate emergency fund coverage.",
      },
      { property: "og:title", content: "Savings & Goals — MyFinance Pro" },
      { property: "og:description", content: "Track savings goals and progress." },
    ],
  }),
  component: SavingsPage,
});

function SavingsPage() {
  const { state, addGoal, updateGoal, deleteGoal, contributeGoal } = useFinance();
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);
  const [contributing, setContributing] = useState<SavingsGoal | null>(null);
  const [contribAmt, setContribAmt] = useState(0);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const total = totalSavings(state);
  const essential = essentialMonthlyExpenses(state);
  const efMonths = essential > 0 ? total / essential : 0;

  const sorted = [...state.goals].sort((a, b) => a.priority - b.priority);

  return (
    <AppLayout
      title="Savings & Goals"
      description="Track goals & emergency fund"
      actions={
        <Button size="sm" onClick={() => setQuick(true)}>
          <Plus className="h-4 w-4" /> Set Goal
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard
          label="Total Savings"
          value={money(total)}
          tone="positive"
          icon={<DollarSign className="h-5 w-5" />}
        />
        <StatCard
          label="Active Goals"
          value={String(state.goals.length)}
          tone="default"
          icon={<Target className="h-5 w-5" />}
        />
        <StatCard
          label="Emergency Fund"
          value={`${efMonths.toFixed(1)} mo`}
          tone={efMonths >= 3 ? "positive" : "warning"}
          sub={`Essential: ${money(essential)}/mo`}
        />
      </div>

      {/* Emergency fund calculator */}
      <div className="mt-4">
        <SectionCard
          title="Emergency Fund Targets"
          action={<Flame className="h-4 w-4 text-warning" />}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 3, 6, 12].map((m) => {
              const target = essential * m;
              const pct = total > 0 && target > 0 ? Math.min(100, (total / target) * 100) : 0;
              return (
                <div key={m} className="rounded-lg border border-border p-3">
                  <div className="text-xs text-muted-foreground">
                    {m} month{m > 1 ? "s" : ""}
                  </div>
                  <div className="my-1 text-sm font-semibold">{money(target)}</div>
                  <Progress value={pct} className="h-1.5" />
                  <div className="mt-1 text-xs text-muted-foreground">{pct.toFixed(0)}% funded</div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Your Goals">
          {sorted.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {sorted.map((g) => {
                const pct =
                  g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
                const monthsLeft = monthsBetween(todayISO(), g.targetDate);
                const suggested =
                  monthsLeft > 0 ? Math.max(0, (g.targetAmount - g.currentAmount) / monthsLeft) : 0;
                const done = g.currentAmount >= g.targetAmount;
                return (
                  <div key={g.id} className="rounded-xl border border-border p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-semibold text-foreground">{g.name}</span>
                        <Badge variant="outline">#{g.priority}</Badge>
                        {done && (
                          <Badge variant="secondary" className="bg-success/20 text-success">
                            Complete
                          </Badge>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => {
                            setContributing(g);
                            setContribAmt(g.monthlyContribution || 50000);
                          }}
                        >
                          Contribute
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => setEditing(g)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => setConfirmDel(g.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        {money(g.currentAmount)} of {money(g.targetAmount)}
                      </span>
                      <span className="font-semibold tabular-nums">{pct.toFixed(0)}%</span>
                    </div>
                    <Progress value={pct} className={done ? "[&>span]:bg-success" : ""} />
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-muted px-2 py-1.5">
                        <div className="text-muted-foreground">Target</div>
                        <div className="font-medium">{shortDate(g.targetDate)}</div>
                      </div>
                      <div className="rounded-lg bg-muted px-2 py-1.5">
                        <div className="text-muted-foreground">Suggested/mo</div>
                        <div className="font-medium">{money(suggested)}</div>
                      </div>
                    </div>
                    {g.heldAmount !== g.currentAmount && (
                      <div className="mt-2 text-xs text-muted-foreground">
                        Held in account: {money(g.heldAmount)} · allocated: {money(g.currentAmount)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="No savings goals"
              description="Set your first goal to start tracking progress."
              action={
                <Button onClick={() => setQuick(true)}>
                  <Plus className="h-4 w-4" /> Set Goal
                </Button>
              }
            />
          )}
        </SectionCard>
      </div>

      <QuickAddGoal open={quick} onOpenChange={setQuick} />
      <GoalDialog
        open={!!editing}
        editing={editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onAdd={addGoal}
        onUpdate={updateGoal}
      />

      <Dialog open={!!contributing} onOpenChange={(v) => !v && setContributing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Contribute to {contributing?.name}</DialogTitle>
            <DialogDescription>
              Allocated toward your goal. Adds to held amount too.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Amount</Label>
            <Input
              type="number"
              step="0.01"
              value={contribAmt ? contribAmt / 100 : ""}
              onChange={(e) => setContribAmt(Math.round((parseFloat(e.target.value) || 0) * 100))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setContributing(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!contributing) return;
                if (contribAmt <= 0) {
                  toast.error("Enter an amount");
                  return;
                }
                contributeGoal(contributing.id, contribAmt, todayISO());
                toast.success("Contribution added");
                setContributing(null);
                setContribAmt(0);
              }}
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete goal?</DialogTitle>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmDel) {
                  deleteGoal(confirmDel);
                  toast.success("Deleted");
                  setConfirmDel(null);
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}

function GoalDialog({
  open,
  editing,
  onOpenChange,
  onAdd,
  onUpdate,
}: {
  open: boolean;
  editing: SavingsGoal | null;
  onOpenChange: (v: boolean) => void;
  onAdd: (g: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt">) => void;
  onUpdate: (id: string, patch: Partial<SavingsGoal>) => void;
}) {
  const [name, setName] = useState(editing?.name || "");
  const [targetAmount, setTargetAmount] = useState(editing?.targetAmount || 0);
  const [currentAmount, setCurrentAmount] = useState(editing?.currentAmount || 0);
  const [targetDate, setTargetDate] = useState(editing?.targetDate || todayISO());
  const [monthlyContribution, setMonthlyContribution] = useState(editing?.monthlyContribution || 0);
  const [priority, setPriority] = useState(editing?.priority || 1);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Goal" : "Set Savings Goal"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Target *</Label>
              <Input
                type="number"
                step="0.01"
                value={targetAmount ? targetAmount / 100 : ""}
                onChange={(e) =>
                  setTargetAmount(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Current</Label>
              <Input
                type="number"
                step="0.01"
                value={currentAmount ? currentAmount / 100 : ""}
                onChange={(e) =>
                  setCurrentAmount(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Target Date</Label>
              <Input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Monthly</Label>
              <Input
                type="number"
                step="0.01"
                value={monthlyContribution ? monthlyContribution / 100 : ""}
                onChange={(e) =>
                  setMonthlyContribution(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Priority</Label>
            <Input
              type="number"
              min="1"
              value={priority}
              onChange={(e) => setPriority(parseInt(e.target.value) || 1)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!name) {
                toast.error("Enter a name");
                return;
              }
              if (targetAmount <= 0) {
                toast.error("Enter a target");
                return;
              }
              const data = {
                name,
                targetAmount,
                currentAmount,
                heldAmount: currentAmount,
                targetDate,
                monthlyContribution,
                accountId: editing?.accountId ?? null,
                priority,
                notes: editing?.notes || "",
              };
              if (editing) {
                onUpdate(editing.id, data);
                toast.success("Goal updated");
              } else {
                onAdd(data);
                toast.success("Goal added");
              }
              onOpenChange(false);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
