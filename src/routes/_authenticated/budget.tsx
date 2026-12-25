import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Copy, CalendarDays, AlertTriangle, Users } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, monthLabel } from "@/lib/finance/money";
import {
  budgetTotal,
  budgetLineStatus,
  monthIncome,
  monthExpenses,
  currentYearMonth,
} from "@/lib/finance/selectors";
import {
  deleteMemberBudgetOp,
  getHouseholdBudget,
  getMemberBudget,
  householdMembers,
  memberBudgetRows,
  memberSpent,
  upsertMemberBudgetOp,
} from "@/lib/finance/household-budget";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { BudgetEditor, type BudgetMethod } from "@/components/finance/BudgetEditor";
import { BudgetEnvelopeView, BudgetRow } from "@/components/finance/BudgetEnvelopeView";
import { HouseholdBudgetTab } from "@/components/finance/HouseholdBudgetTab";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/budget")({
  head: () => ({
    meta: [
      { title: "Monthly Budget — RocketLedger" },
      {
        name: "description",
        content:
          "Plan your monthly budget by category, give each household member their own envelope, and track planned vs actual spending.",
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
  const [method, setMethod] = useState<BudgetMethod>(state.preferences.budgetMethod);
  const [tab, setTab] = useState("categories");
  // "household" = shared budget; any other value is a member id.
  const [scope, setScope] = useState<string>("household");

  const members = householdMembers(state);
  const memberId = scope === "household" ? null : scope;
  const scopedMember = memberId ? members.find((m) => m.id === memberId) : undefined;

  const budget = memberId
    ? getMemberBudget(state, year, month, memberId)
    : getHouseholdBudget(state, year, month);
  const total = budgetTotal(budget);
  const householdSpent = monthExpenses(state, year, month);
  const spent = memberId ? memberSpent(state, memberId, year, month) : householdSpent;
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
    if (memberId) {
      return memberBudgetRows(state, budget, memberId).map((r) => ({
        ...r,
        essential: state.categories.find((c) => c.id === r.categoryId)?.essential,
      }));
    }
    return budget.lines.map((l) => {
      const cat = state.categories.find((c) => c.id === l.categoryId);
      const st = budgetLineStatus(state, budget, l.categoryId);
      return {
        ...st,
        categoryId: l.categoryId,
        name: cat?.name || "Other",
        group: cat?.group || "Other",
        essential: cat?.essential,
      };
    });
  }, [state, budget, memberId]);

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
        <Select value={scope} onValueChange={setScope}>
          <SelectTrigger className="w-[190px]" aria-label="Budget for">
            <span className="flex min-w-0 items-center gap-1.5 truncate">
              <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="household">Household (shared)</SelectItem>
            {members.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="secondary" className="capitalize">
          {method}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label={scopedMember ? `${scopedMember.name}'s Budget` : "Budget Total"}
          value={money(total)}
          tone="default"
        />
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
        {memberId ? (
          <StatCard
            label="Household Spent"
            value={money(householdSpent)}
            tone="default"
            sub={`${householdSpent ? Math.round((spent / householdSpent) * 100) : 0}% of the household`}
          />
        ) : (
          <StatCard
            label="Unallocated Income"
            value={money(unallocated)}
            tone={unallocated >= 0 ? "positive" : "negative"}
            sub={`Income: ${money(income)}`}
          />
        )}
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
              const nm = (month + 1) % 12;
              const ny = month === 11 ? year + 1 : year;
              const next = {
                year: ny,
                month: nm,
                method,
                lines: budget.lines,
                rollover: budget.rollover,
                memberId,
              };
              if (memberId) setState((s) => upsertMemberBudgetOp(s, next));
              else upsertBudget(next);
              toast.success(
                `Copied to ${monthLabel(ny, nm)}${scopedMember ? ` for ${scopedMember.name}` : ""}`,
              );
            }}
          >
            <Copy className="h-4 w-4" /> Copy to next month
          </Button>
        )}
        {budget && (
          <Button
            variant="outline"
            onClick={() => {
              if (memberId) setState((s) => deleteMemberBudgetOp(s, budget.id));
              else deleteBudget(budget.id);
              toast.success("Budget deleted");
            }}
          >
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        )}
      </div>

      <div className="mt-4">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="categories">By Category</TabsTrigger>
            <TabsTrigger value="envelope">Envelope</TabsTrigger>
            <TabsTrigger value="household">Household</TabsTrigger>
            <TabsTrigger value="summary">Summary</TabsTrigger>
          </TabsList>

          <TabsContent value="categories">
            <SectionCard
              title={
                scopedMember ? `Budget Lines — ${scopedMember.name}` : "Budget Lines"
              }
            >
              {lineRows.length ? (
                <div className="space-y-3">
                  {lineRows.map((r) => (
                    <div key={r.categoryId}>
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
                  description={
                    scopedMember
                      ? `Set up an envelope for ${scopedMember.name} in ${monthLabel(year, month)} to track their spending.`
                      : `Create a budget for ${monthLabel(year, month)} to start tracking planned vs actual.`
                  }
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
              {memberId ? (
                <p className="text-sm text-muted-foreground">
                  Rollover envelopes apply to the shared household budget. Switch the budget to{" "}
                  <strong className="text-foreground">Household (shared)</strong> to use them.
                </p>
              ) : (
                <BudgetEnvelopeView state={state} year={year} month={month} />
              )}
            </SectionCard>
          </TabsContent>

          <TabsContent value="household">
            <SectionCard title="Household members">
              <HouseholdBudgetTab
                year={year}
                month={month}
                onOpenMember={(id) => {
                  setScope(id);
                  setTab("categories");
                }}
              />
            </SectionCard>
          </TabsContent>

          <TabsContent value="summary">
            <SectionCard title="Budget Health">
              <div className="space-y-3 text-sm">
                <BudgetRow label="Total budget" value={money(total)} />
                <BudgetRow
                  label={scopedMember ? `${scopedMember.name}'s spending` : "Spent so far"}
                  value={money(spent)}
                  tone={spent > total ? "negative" : "default"}
                />
                <BudgetRow
                  label="Remaining"
                  value={money(remaining)}
                  tone={remaining >= 0 ? "positive" : "negative"}
                />
                {memberId ? (
                  <BudgetRow
                    label="Share of household spend"
                    value={`${householdSpent ? Math.round((spent / householdSpent) * 100) : 0}%`}
                  />
                ) : (
                  <>
                    <BudgetRow label="Income allocated" value={money(Math.min(total, income))} />
                    <BudgetRow
                      label="Unallocated"
                      value={money(unallocated)}
                      tone={unallocated >= 0 ? "positive" : "negative"}
                    />
                  </>
                )}
                <BudgetRow
                  label="Budget utilization"
                  value={`${total ? ((spent / total) * 100).toFixed(0) : 0}%`}
                  tone={total && spent > total ? "negative" : "default"}
                />
                <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">
                  <CalendarDays className="h-4 w-4" /> {remainingDays} days left ·{" "}
                  {money(dailyAllowance)}/day suggested
                </div>
                {total > 0 && spent > total && (
                  <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                    <AlertTriangle className="h-4 w-4" />{" "}
                    {scopedMember ? `${scopedMember.name} is` : "You're"} over budget this month.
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
          memberId={memberId}
          memberName={scopedMember?.name}
          onClose={() => setEditing(false)}
        />
      )}
    </AppLayout>
  );
}
