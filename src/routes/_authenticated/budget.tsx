import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Copy, CalendarDays, AlertTriangle } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, monthLabel, todayISO } from "@/lib/finance/money";
import {
  getBudget,
  budgetTotal,
  budgetLineStatus,
  monthIncome,
  monthExpenses,
  currentYearMonth,
} from "@/lib/finance/selectors";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
import { envelopeLines, totalRolloverInto } from "@/lib/finance/envelope";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/budget")({
  head: () => ({
    meta: [
      { title: "Monthly Budget — RocketLedger" },
      {
        name: "description",
        content:
          "Plan your monthly budget by category, track planned vs actual, and copy previous months.",
      },
      { property: "og:title", content: "Monthly Budget — RocketLedger" },
      { property: "og:description", content: "Plan and track your monthly budget." },
    ],
  }),
  component: BudgetPage,
});

function BudgetPage() {
  const { state, upsertBudget, deleteBudget, setState } = useFinance();
  const [year, setYear] = useState(currentYearMonth().year);
  const [month, setMonth] = useState(currentYearMonth().month);
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState<"zero-based" | "50-30-20" | "custom">(
    state.preferences.budgetMethod,
  );

  const budget = getBudget(state, year, month);
  const total = budgetTotal(budget);
  const spent = monthExpenses(state, year, month);
  const remaining = total - spent;
  const income = monthIncome(state, year, month).received;
  const unallocated = income - total;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dayOfMonth =
    new Date().getMonth() === month && new Date().getFullYear() === year ? new Date().getDate() : 1;
  const remainingDays = daysInMonth - dayOfMonth + 1;
  const dailyAllowance = remainingDays > 0 ? Math.max(0, remaining) / remainingDays : 0;

  const lineRows = useMemo(() => {
    if (!budget) return [];
    return budget.lines.map((l) => {
      const cat = state.categories.find((c) => c.id === l.categoryId);
      const st = budgetLineStatus(state, budget, l.categoryId);
      return {
        ...st,
        name: cat?.name || "Other",
        group: cat?.group || "Other",
        essential: cat?.essential,
      };
    });
  }, [state, budget]);

  const essentialTotal = lineRows.filter((r) => r.essential).reduce((s, r) => s + r.budgeted, 0);
  const discretionaryTotal = lineRows
    .filter((r) => !r.essential)
    .reduce((s, r) => s + r.budgeted, 0);

  return (
    <AppLayout title="Monthly Budget" description="Plan vs actual spending">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 12 }, (_, i) => (
              <SelectItem key={i} value={String(i)}>
                {monthLabel(year, i)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className="w-[100px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 5 }, (_, i) => currentYearMonth().year - 2 + i).map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="capitalize">
          {method}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Budget Total" value={money(total)} tone="default" />
        <StatCard
          label="Spent"
          value={money(spent)}
          tone={spent > total ? "negative" : "warning"}
          sub={`${total ? ((spent / total) * 100).toFixed(0) : 0}% used`}
        />
        <StatCard
          label="Remaining"
          value={money(remaining)}
          tone={remaining >= 0 ? "positive" : "negative"}
          sub={`${money(dailyAllowance)}/day left`}
        />
        <StatCard
          label="Unallocated Income"
          value={money(unallocated)}
          tone={unallocated >= 0 ? "positive" : "negative"}
          sub={`Income: ${money(income)}`}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Essential Budget"
          value={money(essentialTotal)}
          tone="default"
          sub={`${total ? ((essentialTotal / total) * 100).toFixed(0) : 0}%`}
        />
        <StatCard
          label="Discretionary"
          value={money(discretionaryTotal)}
          tone="default"
          sub={`${total ? ((discretionaryTotal / total) * 100).toFixed(0) : 0}%`}
        />
        <StatCard label="Days Left" value={String(remainingDays)} tone="default" />
        <StatCard label="Daily Allowance" value={money(dailyAllowance)} tone="info" />
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={() => setEditing(true)}>
          {budget ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{" "}
          {budget ? "Edit Budget" : "Create Budget"}
        </Button>
        {budget && (
          <Button
            variant="outline"
            onClick={() => {
              // Copy to next month
              const nm = (month + 1) % 12;
              const ny = month === 11 ? year + 1 : year;
              upsertBudget({
                year: ny,
                month: nm,
                method,
                lines: budget.lines,
                rollover: budget.rollover,
              });
              toast.success(`Copied to ${monthLabel(ny, nm)}`);
            }}
          >
            <Copy className="h-4 w-4" /> Copy to next month
          </Button>
        )}
        {budget && (
          <Button
            variant="outline"
            onClick={() => {
              deleteBudget(budget.id);
              toast.success("Budget deleted");
            }}
          >
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        )}
      </div>

      <div className="mt-4">
        <Tabs defaultValue="categories">
          <TabsList>
            <TabsTrigger value="categories">By Category</TabsTrigger>
            <TabsTrigger value="envelope">Envelope</TabsTrigger>
            <TabsTrigger value="summary">Summary</TabsTrigger>
          </TabsList>
          <TabsContent value="categories">
            <SectionCard title="Budget Lines">
              {lineRows.length ? (
                <div className="space-y-3">
                  {lineRows.map((r) => (
                    <div key={r.name}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">{r.name}</span>
                          <Badge variant="outline" className="text-[10px]">
                            {r.group}
                          </Badge>
                          {r.status === "over" && (
                            <Badge variant="destructive" className="text-[10px]">
                              over
                            </Badge>
                          )}
                        </div>
                        <span className="tabular-nums text-muted-foreground">
                          {money(r.spent)} / {money(r.budgeted)}
                        </span>
                      </div>
                      <Progress
                        value={Math.min(100, r.utilization)}
                        className={
                          r.status === "over"
                            ? "bg-destructive/20 [&>span]:bg-destructive"
                            : r.status === "at" || r.status === "approaching"
                              ? "bg-warning/20 [&>span]:bg-warning"
                              : ""
                        }
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No budget yet"
                  description={`Create a budget for ${monthLabel(year, month)} to start tracking planned vs actual.`}
                  action={
                    <Button onClick={() => setEditing(true)}>
                      <Plus className="h-4 w-4" /> Create Budget
                    </Button>
                  }
                />
              )}
            </SectionCard>
          </TabsContent>
          <TabsContent value="envelope">
            <SectionCard
              title={
                <span className="flex items-center gap-2">
                  Envelope Budgeting
                  {budget?.rollover && (
                    <Badge variant="secondary" className="text-[10px]">
                      Rollover on
                    </Badge>
                  )}
                </span>
              }
            >
              <EnvelopeView state={state} year={year} month={month} />
            </SectionCard>
          </TabsContent>
          <TabsContent value="summary">
            <SectionCard title="Budget Health">
              <div className="space-y-3 text-sm">
                <Row label="Total budget" value={money(total)} />
                <Row
                  label="Spent so far"
                  value={money(spent)}
                  tone={spent > total ? "negative" : "default"}
                />
                <Row
                  label="Remaining"
                  value={money(remaining)}
                  tone={remaining >= 0 ? "positive" : "negative"}
                />
                <Row label="Income allocated" value={money(Math.min(total, income))} />
                <Row
                  label="Unallocated"
                  value={money(unallocated)}
                  tone={unallocated >= 0 ? "positive" : "negative"}
                />
                <Row
                  label="Budget utilization"
                  value={`${total ? ((spent / total) * 100).toFixed(0) : 0}%`}
                  tone={total && spent > total ? "negative" : "default"}
                />
                <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">
                  <CalendarDays className="h-4 w-4" /> {remainingDays} days left ·{" "}
                  {money(dailyAllowance)}/day suggested
                </div>
                {total && spent > total && (
                  <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    <AlertTriangle className="h-4 w-4" /> You're over budget this month.
                  </div>
                )}
              </div>
            </SectionCard>
          </TabsContent>
        </Tabs>
      </div>

      {editing && (
        <BudgetEditor
          year={year}
          month={month}
          method={method}
          setMethod={setMethod}
          onClose={() => setEditing(false)}
        />
      )}
    </AppLayout>
  );

  function BudgetEditor({
    year,
    month,
    method,
    setMethod,
    onClose,
  }: {
    year: number;
    month: number;
    method: "zero-based" | "50-30-20" | "custom";
    setMethod: (m: "zero-based" | "50-30-20" | "custom") => void;
    onClose: () => void;
  }) {
    const existing = getBudget(state, year, month);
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
          <h2 className="mb-4 font-display text-lg font-bold">
            {existing ? "Edit" : "Create"} Budget — {monthLabel(year, month)}
          </h2>
          <div className="mb-4 grid grid-cols-3 gap-2">
            <Button
              variant={m === "zero-based" ? "default" : "outline"}
              size="sm"
              onClick={() => setM("zero-based")}
              className="text-xs sm:text-sm"
            >
              Zero-Based
            </Button>
            <Button
              variant={m === "50-30-20" ? "default" : "outline"}
              size="sm"
              onClick={() => setM("50-30-20")}
              className="text-xs sm:text-sm"
            >
              50/30/20
            </Button>
            <Button
              variant={m === "custom" ? "default" : "outline"}
              size="sm"
              onClick={() => setM("custom")}
              className="text-xs sm:text-sm"
            >
              Custom
            </Button>
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            <Select
              value={selCat || "none"}
              onValueChange={(v) => setSelCat(v === "none" ? "" : v)}
            >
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
                setState((s) => ({ ...s, preferences: { ...s.preferences, budgetMethod: m } }));
                upsertBudget({ year, month, method: m, lines, rollover });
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
}

function Row({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "positive" | "negative";
}) {
  const c =
    tone === "positive"
      ? "text-success"
      : tone === "negative"
        ? "text-destructive"
        : "text-foreground";
  return (
    <div className="flex items-center justify-between border-b border-border pb-2">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold tabular-nums ${c}`}>{value}</span>
    </div>
  );
}

function EnvelopeView({
  state,
  year,
  month,
}: {
  state: ReturnType<typeof useFinance>["state"];
  year: number;
  month: number;
}) {
  const lines = useMemo(() => envelopeLines(state, year, month), [state, year, month]);
  const rolloverTotal = totalRolloverInto(state, year, month);
  const envelopeTotal = lines.reduce((s, l) => s + l.envelope, 0);
  const spentTotal = lines.reduce((s, l) => s + l.spent, 0);
  const remainingTotal = envelopeTotal - spentTotal;

  if (!lines.length) {
    return (
      <EmptyState
        title="No budget to envelope"
        description={`Create a budget for ${monthLabel(year, month)} first — then enable rollover to carry unused funds forward.`}
        action={null}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Total envelope</div>
          <div className="text-lg font-bold tabular-nums text-foreground">
            {money(envelopeTotal)}
          </div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Rollover in</div>
          <div className="text-lg font-bold tabular-nums text-primary">{money(rolloverTotal)}</div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Spent</div>
          <div className="text-lg font-bold tabular-nums text-destructive">{money(spentTotal)}</div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Remaining</div>
          <div
            className={`text-lg font-bold tabular-nums ${remainingTotal >= 0 ? "text-success" : "text-destructive"}`}
          >
            {money(remainingTotal)}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {lines.map((l) => (
          <div key={l.categoryId}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">{l.name}</span>
                <Badge variant="outline" className="text-[10px]">
                  {l.group}
                </Badge>
                {l.rollover !== 0 && (
                  <Badge
                    variant="secondary"
                    className={`text-[10px] ${l.rollover > 0 ? "text-success" : "text-destructive"}`}
                  >
                    {l.rollover > 0 ? "+" : ""}
                    {money(l.rollover)} rollover
                  </Badge>
                )}
                {l.over && (
                  <Badge variant="destructive" className="text-[10px]">
                    over
                  </Badge>
                )}
              </div>
              <span className="tabular-nums text-muted-foreground">
                {money(l.spent)} / {money(l.envelope)}
              </span>
            </div>
            <Progress
              value={Math.min(100, l.utilization)}
              className={
                l.over
                  ? "bg-destructive/20 [&>span]:bg-destructive"
                  : l.utilization >= 80
                    ? "bg-warning/20 [&>span]:bg-warning"
                    : ""
              }
            />
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>Budgeted: {money(l.budgeted)}</span>
              <span className={l.remaining >= 0 ? "text-success" : "text-destructive"}>
                {l.remaining >= 0
                  ? `${money(l.remaining)} left`
                  : `${money(Math.abs(l.remaining))} over`}
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Envelope budgeting rolls unused funds (or overspends) from last month into this month's
        envelope when <strong className="text-foreground">Allow rollover</strong> is on. Edit the
        budget and check the box to enable it.
      </p>
    </div>
  );
}
