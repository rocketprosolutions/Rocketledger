import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, TrendingUp, Pencil, Trash2, Check, RefreshCw } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO, monthKey } from "@/lib/finance/money";
import { monthIncome, incomeAverages, currentYearMonth } from "@/lib/finance/selectors";
import { incomeScenarios } from "@/lib/finance/income-scenarios";
import { isRecurringFrequency, generateOccurrenceDates } from "@/lib/finance/income-recurring";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import type { IncomeRecord, IncomeStatus, Frequency } from "@/lib/finance/types";

export const Route = createFileRoute("/_authenticated/income")({
  head: () => ({
    meta: [
      { title: "Income Manager — MyFinance Pro" },
      {
        name: "description",
        content:
          "Track salary, commissions, freelance and other income with forecasting scenarios.",
      },
      { property: "og:title", content: "Income Manager — MyFinance Pro" },
      { property: "og:description", content: "Track and forecast your income." },
    ],
  }),
  component: IncomePage,
});

const INCOME_CATEGORIES = [
  "Salary",
  "Hourly Wages",
  "Insurance Commissions",
  "Renewal Commissions",
  "Freelance Income",
  "Contract/1099 Income",
  "Business Distributions",
  "Bonuses",
  "Reimbursements",
  "Other Income",
];
const FREQUENCIES: Frequency[] = [
  "one-time",
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "annual",
  "irregular",
];
const STATUSES: IncomeStatus[] = ["expected", "received", "overdue", "canceled"];

function IncomePage() {
  const { state, addIncome, updateIncome, deleteIncome } = useFinance();
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<IncomeRecord | null>(null);
  const [filter, setFilter] = useState("all");
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const { year, month } = currentYearMonth();
  const inc = monthIncome(state, year, month);
  const avg3 = incomeAverages(state, 3);
  const avg6 = incomeAverages(state, 6);
  const avg12 = incomeAverages(state, 12);
  const scenarios = incomeScenarios(state, 12);
  const outstanding = state.income
    .filter((i) => i.status === "expected")
    .reduce((s, i) => s + (i.grossAmount - i.taxesWithheld - i.otherDeductions), 0);

  // Top up the next 3 months of expected occurrences for every recurring
  // income source, deduped by source + date so re-running never duplicates.
  const generateUpcoming = () => {
    const months = 3;
    const existing = new Set(state.income.map((i) => `${i.source}|${i.expectedDate}`));
    let added = 0;
    for (const rec of state.income) {
      if (!isRecurringFrequency(rec.frequency)) continue;
      const baseDate = rec.actualDate || rec.expectedDate;
      const dates = generateOccurrenceDates(rec.frequency, baseDate, months);
      for (const d of dates) {
        const key = `${rec.source}|${d}`;
        if (existing.has(key)) continue;
        existing.add(key);
        addIncome({
          source: rec.source,
          category: rec.category,
          grossAmount: rec.grossAmount,
          taxesWithheld: rec.taxesWithheld,
          otherDeductions: rec.otherDeductions,
          expectedDate: d,
          actualDate: null,
          frequency: rec.frequency,
          accountId: rec.accountId,
          status: "expected",
          notes: "Recurring occurrence",
        });
        added++;
      }
    }
    toast.success(
      added
        ? `Generated ${added} upcoming income record${added === 1 ? "" : "s"}`
        : "No new occurrences to generate",
    );
  };

  const filtered = useMemo(() => {
    let list = [...state.income].sort((a, b) =>
      (b.actualDate || b.expectedDate).localeCompare(a.actualDate || a.expectedDate),
    );
    if (filter === "received") list = list.filter((i) => i.status === "received");
    else if (filter === "expected") list = list.filter((i) => i.status === "expected");
    else if (filter === "overdue") list = list.filter((i) => i.status === "overdue");
    return list;
  }, [state.income, filter]);

  // Group by month
  const byMonth = useMemo(() => {
    const map = new Map<string, IncomeRecord[]>();
    for (const i of filtered) {
      const k = monthKey(i.actualDate || i.expectedDate);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(i);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  return (
    <AppLayout
      title="Income Manager"
      description="Track & forecast your income"
      actions={
        <Button size="sm" onClick={() => setQuick(true)}>
          <Plus className="h-4 w-4" /> Add Income
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Received This Month"
          value={money(inc.received)}
          tone="positive"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Expected This Month"
          value={money(inc.expected)}
          tone="info"
          icon={<TrendingUp className="h-5 w-5" />}
          sub={`Outstanding: ${money(outstanding)}`}
        />
        <StatCard
          label="Gross This Month"
          value={money(inc.gross)}
          tone="default"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="3 / 6 / 12 mo Avg"
          value={money(avg3)}
          tone="default"
          sub={`${money(avg6)} · ${money(avg12)}`}
        />
      </div>

      <div className="mt-6 mb-4 flex flex-wrap gap-2">
        {["all", "received", "expected", "overdue"].map((f) => (
          <Button
            key={f}
            size="sm"
            variant={filter === f ? "default" : "outline"}
            onClick={() => setFilter(f)}
            className="capitalize"
          >
            {f}
          </Button>
        ))}
      </div>

      <SectionCard
        title="Monthly Income Forecast Scenarios"
        action={<Badge variant="secondary">Estimates</Badge>}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              label: "Conservative",
              value: scenarios.conservative,
              tone: "text-muted-foreground",
              desc: "Lower-quarter of recent months",
            },
            {
              label: "Expected",
              value: scenarios.expected,
              tone: "text-info",
              desc: "Recurring + realistic variable",
            },
            {
              label: "Optimistic",
              value: scenarios.optimistic,
              tone: "text-success",
              desc: "Upper-quarter of recent months",
            },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {s.label}
              </div>
              <div className={`mt-1 text-xl font-bold tabular-nums ${s.tone}`}>
                {money(s.value)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{s.desc}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Based on {scenarios.basis.length} month
          {scenarios.basis.length === 1 ? "" : "s"} of received income. These are planning
          estimates, not guarantees.
        </p>
      </SectionCard>

      {byMonth.length ? (
        <div className="space-y-6">
          {byMonth.map(([mk, recs]) => (
            <SectionCard
              key={mk}
              title={new Date(
                Number(mk.slice(0, 4)),
                Number(mk.slice(5, 7)) - 1,
                1,
              ).toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
              action={
                <span className="text-sm font-medium text-muted-foreground">
                  {money(
                    recs.reduce(
                      (s, r) => s + (r.grossAmount - r.taxesWithheld - r.otherDeductions),
                      0,
                    ),
                  )}
                </span>
              }
            >
              <div className="space-y-2">
                {recs.map((i) => (
                  <div
                    key={i.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{i.source}</span>
                        <StatusBadge status={i.status} />
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {i.category} · {shortDate(i.actualDate || i.expectedDate)} · {i.frequency}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-sm font-semibold tabular-nums text-foreground">
                          {money(i.grossAmount - i.taxesWithheld - i.otherDeductions)}
                        </div>
                        {i.taxesWithheld > 0 && (
                          <div className="text-xs text-muted-foreground">
                            tax {money(i.taxesWithheld)}
                          </div>
                        )}
                      </div>
                      {i.status === "expected" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            updateIncome(i.id, { status: "received", actualDate: todayISO() });
                            toast.success("Marked received");
                          }}
                          title="Mark received"
                        >
                          <Check className="h-4 w-4 text-success" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" onClick={() => setEditing(i)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setConfirmDel(i.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No income records"
          description="Add your first income record to start tracking."
          action={
            <Button onClick={() => setQuick(true)}>
              <Plus className="h-4 w-4" /> Add Income
            </Button>
          }
        />
      )}

      <IncomeDialog open={quick} editing={null} onOpenChange={(v) => setQuick(v)} />
      <IncomeDialog
        open={!!editing}
        editing={editing}
        onOpenChange={(v) => !v && setEditing(null)}
      />

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete income record?</DialogTitle>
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
                  deleteIncome(confirmDel);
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

  function IncomeDialog({
    open,
    editing,
    onOpenChange,
  }: {
    open: boolean;
    editing: IncomeRecord | null;
    onOpenChange: (v: boolean) => void;
  }) {
    const [source, setSource] = useState(editing?.source || "");
    const [category, setCategory] = useState(editing?.category || "Salary");
    const [gross, setGross] = useState(editing?.grossAmount || 0);
    const [taxes, setTaxes] = useState(editing?.taxesWithheld || 0);
    const [deductions, setDeductions] = useState(editing?.otherDeductions || 0);
    const [expectedDate, setExpectedDate] = useState(editing?.expectedDate || todayISO());
    const [status, setStatus] = useState<IncomeStatus>(editing?.status || "expected");
    const [frequency, setFrequency] = useState<Frequency>(editing?.frequency || "monthly");
    const [accountId, setAccountId] = useState<string | null>(editing?.accountId || null);
    const [makeSeries, setMakeSeries] = useState(true);
    const [seriesMonths, setSeriesMonths] = useState(3);

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Income" : "Add Income"}</DialogTitle>
            <DialogDescription>Record income from any source.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Source *</Label>
              <Input
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g. ABC Insurance"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INCOME_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Gross *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={gross ? gross / 100 : ""}
                  onChange={(e) => setGross(Math.round((parseFloat(e.target.value) || 0) * 100))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Taxes</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={taxes ? taxes / 100 : ""}
                  onChange={(e) => setTaxes(Math.round((parseFloat(e.target.value) || 0) * 100))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Deductions</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={deductions ? deductions / 100 : ""}
                  onChange={(e) =>
                    setDeductions(Math.round((parseFloat(e.target.value) || 0) * 100))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Expected Date</Label>
                <Input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as IncomeStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s} className="capitalize">
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Frequency</Label>
                <Select value={frequency} onValueChange={(v) => setFrequency(v as Frequency)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FREQUENCIES.map((f) => (
                      <SelectItem key={f} value={f} className="capitalize">
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Account</Label>
                <Select
                  value={accountId || "none"}
                  onValueChange={(v) => setAccountId(v === "none" ? null : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {state.accounts
                      .filter((a) => a.active)
                      .map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {isRecurringFrequency(frequency) && (
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={makeSeries}
                    onCheckedChange={(v) => setMakeSeries(!!v)}
                    id="inc-series"
                  />
                  <div className="space-y-0.5">
                    <Label htmlFor="inc-series" className="text-xs font-medium cursor-pointer">
                      Create recurring series
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Generates expected occurrences for the next{" "}
                      <span className="font-medium text-foreground">{seriesMonths}</span> month
                      {seriesMonths === 1 ? "" : "s"}. Generated entries stay "Expected" until
                      received.
                    </p>
                  </div>
                </div>
                <Input
                  type="number"
                  min={1}
                  max={24}
                  value={seriesMonths}
                  onChange={(e) =>
                    setSeriesMonths(Math.max(1, Math.min(24, parseInt(e.target.value) || 1)))
                  }
                  className="w-20"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!source) {
                  toast.error("Enter a source");
                  return;
                }
                if (gross <= 0) {
                  toast.error("Enter gross amount");
                  return;
                }
                const data = {
                  source,
                  category,
                  grossAmount: gross,
                  taxesWithheld: taxes,
                  otherDeductions: deductions,
                  expectedDate,
                  frequency,
                  accountId,
                  status,
                  notes: editing?.notes || "",
                };
                if (editing) {
                  updateIncome(editing.id, {
                    ...data,
                    actualDate: status === "received" ? editing.actualDate || todayISO() : null,
                  });
                } else {
                  addIncome({ ...data, actualDate: null });
                }
                // Generate recurring series (works for both add and edit)
                let generated = 0;
                if (makeSeries && isRecurringFrequency(frequency)) {
                  const existing = new Set(
                    state.income.map((i) => `${i.source}|${i.expectedDate}`),
                  );
                  const dates = generateOccurrenceDates(frequency, expectedDate, seriesMonths);
                  for (const d of dates) {
                    if (existing.has(`${source}|${d}`)) continue;
                    addIncome({
                      source,
                      category,
                      grossAmount: gross,
                      taxesWithheld: taxes,
                      otherDeductions: deductions,
                      expectedDate: d,
                      actualDate: null,
                      frequency,
                      accountId,
                      status: "expected",
                      notes: "Recurring occurrence",
                    });
                    generated++;
                  }
                }
                toast.success(
                  generated > 0
                    ? `${editing ? "Income updated" : "Income added"} + ${generated} recurring occurrence${generated === 1 ? "" : "s"}`
                    : editing
                      ? "Income updated"
                      : "Income added",
                );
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
}

function StatusBadge({ status }: { status: IncomeStatus }) {
  const map = {
    received: {
      variant: "default" as const,
      extra: "bg-success/20 text-success border-success/30",
    },
    expected: { variant: "secondary" as const, extra: "bg-info/20 text-info border-info/30" },
    overdue: { variant: "destructive" as const, extra: "" },
    canceled: { variant: "outline" as const, extra: "" },
  };
  const m = map[status];
  return (
    <Badge variant={m.variant} className={`capitalize ${m.extra}`}>
      {status}
    </Badge>
  );
}
