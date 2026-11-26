import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  Plus,
  CreditCard,
  TrendingDown,
  Snowflake,
  Flame,
  Pencil,
  Trash2,
  Play,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, todayISO, shortDate } from "@/lib/finance/money";
import { totalDebt, totalDebtMinPayments, simulatePayoff } from "@/lib/finance/selectors";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { QuickAddDebt } from "@/components/finance/quick-add";
import { DebtPayoffComparison } from "@/components/finance/DebtPayoffComparison";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Debt, DebtType } from "@/lib/finance/types";

export const Route = createFileRoute("/_authenticated/debt")({
  head: () => ({
    meta: [
      { title: "Debt Manager — RocketLedger" },
      {
        name: "description",
        content:
          "Track debts, model snowball and avalanche payoff strategies, and simulate extra payments.",
      },
      { property: "og:title", content: "Debt Manager — RocketLedger" },
      { property: "og:description", content: "Track and plan debt payoff." },
    ],
  }),
  component: DebtPage,
});

const TYPE_LABELS: Record<DebtType, string> = {
  "credit-card": "Credit Card",
  "personal-loan": "Personal Loan",
  "auto-loan": "Auto Loan",
  "student-loan": "Student Loan",
  medical: "Medical",
  "tax-debt": "Tax Debt",
  other: "Other",
};

function DebtPage() {
  const { state, addDebt, updateDebt, deleteDebt, payDebt } = useFinance();
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<Debt | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [paying, setPaying] = useState<Debt | null>(null);
  const [payAmt, setPayAmt] = useState(0);
  const [strategy, setStrategy] = useState<"snowball" | "avalanche">("avalanche");
  const [extra, setExtra] = useState(50000);

  const total = totalDebt(state);
  const minPay = totalDebtMinPayments(state);
  const baseSim = useMemo(() => simulatePayoff(state, 0), [state]);
  const extraSim = useMemo(() => simulatePayoff(state, extra, strategy), [state, extra, strategy]);
  const totalOriginal = state.debts.reduce((s, d) => s + d.originalBalance, 0);
  const progress = totalOriginal > 0 ? ((totalOriginal - total) / totalOriginal) * 100 : 0;
  const interestSaved = Math.max(0, baseSim.totalInterest - extraSim.totalInterest);
  const monthsSaved = Math.max(0, baseSim.months - extraSim.months);

  return (
    <AppLayout
      title="Debt Manager"
      description="Track & eliminate debt"
      actions={
        <Button size="sm" onClick={() => setQuick(true)}>
          <Plus className="h-4 w-4" /> Add Debt
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Debt"
          value={money(total)}
          tone="negative"
          icon={<CreditCard className="h-5 w-5" />}
        />
        <StatCard
          label="Monthly Minimums"
          value={money(minPay)}
          tone="default"
          sub={`${state.debts.length} debts`}
        />
        <StatCard
          label="Payoff Progress"
          value={`${progress.toFixed(0)}%`}
          tone="positive"
          sub={`${money(totalOriginal - total)} paid down`}
        />
        <StatCard
          label="Est. Payoff"
          value={shortDate(extraSim.payoffDate)}
          tone="info"
          sub={`${extraSim.months} mo @ +${money(extra)}/mo`}
        />
      </div>

      <div className="mt-4">
        <Progress value={progress} className="h-3" />
        <p className="mt-1 text-xs text-muted-foreground">
          {money(total)} remaining of {money(totalOriginal)} original
        </p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Your Debts">
            {state.debts.length ? (
              <div className="space-y-2">
                {state.debts.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{d.nickname}</span>
                        <Badge variant="secondary" className="text-[10px]">
                          {TYPE_LABELS[d.type]}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {d.creditor} · {d.apr}% APR · due {shortDate(d.dueDate)}
                      </div>
                      <div className="mt-1 h-1.5 w-full max-w-[10rem] overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-success"
                          style={{
                            width: `${((d.originalBalance - d.currentBalance) / d.originalBalance) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-sm font-semibold tabular-nums text-foreground">
                          {money(d.currentBalance)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          min {money(d.minimumPayment)}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          setPaying(d);
                          setPayAmt(d.minimumPayment);
                        }}
                      >
                        Pay
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setEditing(d)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setConfirmDel(d.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No debts tracked"
                description="Add a debt to start planning your payoff."
                action={
                  <Button onClick={() => setQuick(true)}>
                    <Plus className="h-4 w-4" /> Add Debt
                  </Button>
                }
              />
            )}
          </SectionCard>
        </div>
        <SectionCard title="Payoff Simulator">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Strategy</Label>
              <Select
                value={strategy}
                onValueChange={(v) => setStrategy(v as "snowball" | "avalanche")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="avalanche">
                    <Flame className="mr-2 inline h-4 w-4" /> Avalanche (high APR)
                  </SelectItem>
                  <SelectItem value="snowball">
                    <Snowflake className="mr-2 inline h-4 w-4" /> Snowball (low balance)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Extra monthly payment</Label>
              <Input
                type="number"
                step="50"
                value={extra / 100}
                onChange={(e) => setExtra(Math.round((parseFloat(e.target.value) || 0) * 100))}
              />
            </div>
            <div className="rounded-lg bg-muted p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Payoff</span>
                <span className="font-semibold">{extraSim.months} mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span className="font-semibold">{shortDate(extraSim.payoffDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Interest</span>
                <span className="font-semibold">{money(extraSim.totalInterest)}</span>
              </div>
              {interestSaved > 0 && (
                <div className="mt-2 flex justify-between border-t border-border pt-2">
                  <span className="text-success">Saved</span>
                  <span className="font-semibold text-success">
                    {money(interestSaved)} · {monthsSaved} mo
                  </span>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Estimates only. Actual payoff depends on your payments and rate changes.
            </p>
          </div>
        </SectionCard>
      </div>

      <div className="mt-4">
        <DebtPayoffComparison state={state} />
      </div>

      <QuickAddDebt open={quick} onOpenChange={setQuick} />
      <DebtDialog
        open={!!editing}
        editing={editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onAdd={addDebt}
        onUpdate={updateDebt}
      />

      <Dialog open={!!paying} onOpenChange={(v) => !v && setPaying(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment — {paying?.nickname}</DialogTitle>
            <DialogDescription>Reduces balance. Split into interest + principal.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Current Balance</Label>
              <div className="text-lg font-semibold">{money(paying?.currentBalance || 0)}</div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Payment Amount</Label>
              <Input
                type="number"
                step="0.01"
                value={payAmt ? payAmt / 100 : ""}
                onChange={(e) => setPayAmt(Math.round((parseFloat(e.target.value) || 0) * 100))}
                placeholder="0.00"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!paying) return;
                if (payAmt <= 0) {
                  toast.error("Enter an amount");
                  return;
                }
                payDebt(paying.id, payAmt, todayISO());
                toast.success("Payment recorded");
                setPaying(null);
                setPayAmt(0);
              }}
            >
              Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete debt?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmDel) {
                  deleteDebt(confirmDel);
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

function DebtDialog({
  open,
  editing,
  onOpenChange,
  onAdd,
  onUpdate,
}: {
  open: boolean;
  editing: Debt | null;
  onOpenChange: (v: boolean) => void;
  onAdd: (d: Omit<Debt, "id" | "createdAt" | "updatedAt">) => void;
  onUpdate: (id: string, patch: Partial<Debt>) => void;
}) {
  const [creditor, setCreditor] = useState(editing?.creditor || "");
  const [nickname, setNickname] = useState(editing?.nickname || "");
  const [type, setType] = useState<DebtType>(editing?.type || "credit-card");
  const [originalBalance, setOriginalBalance] = useState(editing?.originalBalance || 0);
  const [currentBalance, setCurrentBalance] = useState(editing?.currentBalance || 0);
  const [apr, setApr] = useState(String(editing?.apr ?? 0));
  const [minimumPayment, setMinimumPayment] = useState(editing?.minimumPayment || 0);
  const [dueDate, setDueDate] = useState(editing?.dueDate || todayISO());
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Debt" : "Add Debt"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Creditor</Label>
              <Input value={creditor} onChange={(e) => setCreditor(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Nickname</Label>
              <Input value={nickname} onChange={(e) => setNickname(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as DebtType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Original Balance</Label>
              <Input
                type="number"
                step="0.01"
                value={originalBalance ? originalBalance / 100 : ""}
                onChange={(e) =>
                  setOriginalBalance(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Current Balance *</Label>
              <Input
                type="number"
                step="0.01"
                value={currentBalance ? currentBalance / 100 : ""}
                onChange={(e) =>
                  setCurrentBalance(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">APR %</Label>
              <Input
                type="number"
                step="0.01"
                value={apr}
                onChange={(e) => setApr(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Min Payment</Label>
              <Input
                type="number"
                step="0.01"
                value={minimumPayment ? minimumPayment / 100 : ""}
                onChange={(e) =>
                  setMinimumPayment(Math.round((parseFloat(e.target.value) || 0) * 100))
                }
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Due Date</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (currentBalance <= 0) {
                toast.error("Enter a balance");
                return;
              }
              const data = {
                creditor: creditor || nickname,
                nickname: nickname || creditor,
                type,
                originalBalance: originalBalance || currentBalance,
                currentBalance,
                apr: parseFloat(apr) || 0,
                minimumPayment,
                dueDate,
                termMonths: editing?.termMonths ?? 0,
                frequency: editing?.frequency ?? ("monthly" as const),
                notes: editing?.notes || "",
              };
              if (editing) {
                onUpdate(editing.id, data);
                toast.success("Debt updated");
              } else {
                onAdd(data);
                toast.success("Debt added");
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
