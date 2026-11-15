import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Plus,
  TrendingDown,
  Pencil,
  Trash2,
  Search,
  Download,
  AlertTriangle,
  RotateCw,
  Upload,
  Paperclip,
  X,
  ImageIcon,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO, isSameMonth } from "@/lib/finance/money";
import { monthExpenses, expensesByGroup, currentYearMonth } from "@/lib/finance/selectors";
import { useReceiptUpload } from "@/lib/finance/use-receipt-upload";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { CategoryDonut } from "@/components/finance/charts";
import { ImportCsvDialog } from "@/components/finance/ImportCsvDialog";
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
import { toast } from "sonner";
import type { Expense } from "@/lib/finance/types";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({
    meta: [
      { title: "Expense Tracker — MyFinance Pro" },
      {
        name: "description",
        content:
          "Track spending by category, find duplicates, and export your expense history to CSV.",
      },
      { property: "og:title", content: "Expense Tracker — MyFinance Pro" },
      { property: "og:description", content: "Track and categorize your spending." },
    ],
  }),
  component: ExpensePage,
});

function ExpensePage() {
  const { state, addExpense, updateExpense, deleteExpense, setState } = useFinance();
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [essentialFilter, setEssentialFilter] = useState("all");

  const { year, month } = currentYearMonth();
  const total = monthExpenses(state, year, month);
  const essential = state.expenses
    .filter((e) => isSameMonth(e.date, year, month) && e.essential)
    .reduce((s, e) => s + e.amount, 0);
  const discretionary = total - essential;

  const palette: string[] = [
    "var(--color-chart-1)",
    "var(--color-chart-2)",
    "var(--color-chart-3)",
    "var(--color-chart-4)",
    "var(--color-chart-5)",
  ];
  const groupData = expensesByGroup(state, year, month).map((g, i) => ({
    name: g.group,
    value: g.amount,
    color: palette[i % palette.length] ?? "var(--color-chart-1)",
  }));

  // Possible duplicates: same name + amount within 3 days
  const possibleDups = useMemo(() => {
    const sorted = [...state.expenses].sort((a, b) => a.date.localeCompare(b.date));
    const dups: string[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i];
      const b = sorted[i - 1];
      if (!a || !b) continue;
      if (
        a.name.toLowerCase() === b.name.toLowerCase() &&
        a.amount === b.amount &&
        Math.abs(new Date(a.date).getTime() - new Date(b.date).getTime()) < 3 * 86400000
      ) {
        dups.push(a.id);
      }
    }
    return dups;
  }, [state.expenses]);

  const recurring = useMemo(() => state.expenses.filter((e) => e.recurring), [state.expenses]);

  const filtered = useMemo(() => {
    let list = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date));
    if (search)
      list = list.filter(
        (e) =>
          e.name.toLowerCase().includes(search.toLowerCase()) ||
          e.merchant.toLowerCase().includes(search.toLowerCase()),
      );
    if (catFilter !== "all") list = list.filter((e) => e.categoryId === catFilter);
    if (essentialFilter === "essential") list = list.filter((e) => e.essential);
    if (essentialFilter === "discretionary") list = list.filter((e) => !e.essential);
    return list;
  }, [state.expenses, search, catFilter, essentialFilter]);

  const exportCSV = () => {
    const rows = [
      ["Name", "Amount", "Date", "Merchant", "Category", "Essential", "Recurring", "Notes"],
    ];
    for (const e of state.expenses) {
      const cat = state.categories.find((c) => c.id === e.categoryId)?.name || "";
      rows.push([
        (e.amount / 100).toFixed(2),
        e.date,
        e.merchant,
        cat,
        e.essential ? "Yes" : "No",
        e.recurring ? "Yes" : "No",
        e.notes,
      ]);
    }
    const csv = rows
      .map((r) => r.map((c) => `"${(c || "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "expenses.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported expenses.csv");
  };

  const clearAllExpenses = () => {
    setState((s) => {
      // Refund every expense's amount to its linked account in one pass.
      const credits = new Map<string, number>();
      for (const e of s.expenses) {
        if (!e.accountId) continue;
        credits.set(e.accountId, (credits.get(e.accountId) ?? 0) + e.amount);
      }
      const accounts = s.accounts.map((a) => {
        const c = credits.get(a.id);
        return c ? { ...a, currentBalance: a.currentBalance + c } : a;
      });
      return { ...s, expenses: [], accounts };
    });
    toast.success("All expenses deleted");
    setConfirmClear(false);
  };

  return (
    <AppLayout
      title="Expense Tracker"
      description="Categorize & analyze spending"
      actions={
        <Button size="sm" onClick={() => setQuick(true)}>
          <Plus className="h-4 w-4" /> Add Expense
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Spent This Month"
          value={money(total)}
          tone="negative"
          icon={<TrendingDown className="h-5 w-5" />}
        />
        <StatCard
          label="Essential"
          value={money(essential)}
          tone="default"
          sub={`${total ? ((essential / total) * 100).toFixed(0) : 0}% of total`}
        />
        <StatCard
          label="Discretionary"
          value={money(discretionary)}
          tone="warning"
          sub={`${total ? ((discretionary / total) * 100).toFixed(0) : 0}% of total`}
        />
        <StatCard
          label="Transactions"
          value={String(state.expenses.length)}
          tone="default"
          sub={`${recurring.length} recurring`}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <SectionCard title="Spending by Group" className="lg:col-span-1">
          {groupData.length ? (
            <CategoryDonut data={groupData} />
          ) : (
            <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">
              No spending this month
            </div>
          )}
        </SectionCard>
        <SectionCard
          title="All Transactions"
          className="lg:col-span-2"
          action={
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="h-4 w-4" /> Import CSV
              </Button>
              <Button size="sm" variant="outline" onClick={exportCSV}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              {state.expenses.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmClear(true)}
                  className="text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" /> Delete All
                </Button>
              )}
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search transactions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Select value={catFilter} onValueChange={setCatFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {state.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={essentialFilter} onValueChange={setEssentialFilter}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="essential">Essential</SelectItem>
                <SelectItem value="discretionary">Discretionary</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="max-h-[420px] space-y-1.5 overflow-y-auto scrollbar-thin">
            {filtered.length ? (
              filtered.map((e) => {
                const cat = state.categories.find((c) => c.id === e.categoryId);
                const isDup = possibleDups.includes(e.id);
                return (
                  <div
                    key={e.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${isDup ? "border-warning/40 bg-warning/5" : "border-border"}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{e.name}</span>
                        {e.recurring && <RotateCw className="h-3 w-3 text-muted-foreground" />}
                        {isDup && <AlertTriangle className="h-3 w-3 text-warning" />}
                        {e.essential ? (
                          <Badge variant="secondary" className="text-[10px]">
                            essential
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            discretionary
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {e.merchant} · {cat?.name} · {shortDate(e.date)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {money(e.amount)}
                      </span>
                      <Button size="icon" variant="ghost" onClick={() => setEditing(e)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setConfirmDel(e.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })
            ) : (
              <EmptyMini text="No transactions match" />
            )}
          </div>
        </SectionCard>
      </div>

      <ExpenseDialog open={quick} editing={null} onOpenChange={(v) => setQuick(v)} />
      <ExpenseDialog
        open={!!editing}
        editing={editing}
        onOpenChange={(v) => !v && setEditing(null)}
      />
      <ImportCsvDialog open={importOpen} onOpenChange={setImportOpen} />

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete expense?</DialogTitle>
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
                  deleteExpense(confirmDel);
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

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete all expenses?</DialogTitle>
            <DialogDescription>
              This permanently removes all {state.expenses.length} expense transactions and refunds
              their amounts to the linked accounts. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={clearAllExpenses}>
              Delete All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );

  function ExpenseDialog({
    open,
    editing,
    onOpenChange,
  }: {
    open: boolean;
    editing: Expense | null;
    onOpenChange: (v: boolean) => void;
  }) {
    const [name, setName] = useState(editing?.name || "");
    const [amount, setAmount] = useState(editing?.amount || 0);
    const [date, setDate] = useState(editing?.date || todayISO());
    const [merchant, setMerchant] = useState(editing?.merchant || "");
    const [categoryId, setCategoryId] = useState(editing?.categoryId || "");
    const [accountId, setAccountId] = useState<string | null>(editing?.accountId || null);
    const [essential, setEssential] = useState(editing?.essential ?? false);
    const [recurring, setRecurring] = useState(editing?.recurring ?? false);
    const [notes, setNotes] = useState(editing?.notes || "");
    const [receiptPath, setReceiptPath] = useState<string | null>(editing?.receiptPath ?? null);
    const [receiptUrl, setReceiptUrl] = useState<string | null>(editing?.receiptUrl ?? null);
    const [uploading, setUploading] = useState(false);
    const uploadReceipt = useReceiptUpload();
    const groups = [...new Set(state.categories.map((c) => c.group))];

    const onReceiptFile = async (file: File) => {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Receipt must be under 10MB.");
        return;
      }
      setUploading(true);
      try {
        const path = await uploadReceipt(file);
        setReceiptPath(path);
        // fetch a short-lived signed URL for preview
        try {
          const supabase = await import("@/integrations/supabase/client").then((m) => m.supabase);
          const { data } = await supabase.storage.from("receipts").createSignedUrl(path, 60);
          setReceiptUrl(data?.signedUrl ?? null);
        } catch {
          setReceiptUrl(null);
        }
        toast.success("Receipt attached");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploading(false);
      }
    };

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Expense" : "Add Expense"}</DialogTitle>
            <DialogDescription>Record a spending transaction.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Name *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Groceries"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Amount *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={amount ? amount / 100 : ""}
                  onChange={(e) => setAmount(Math.round((parseFloat(e.target.value) || 0) * 100))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Date *</Label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Merchant</Label>
              <Input value={merchant} onChange={(e) => setMerchant(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Category *</Label>
              <Select
                value={categoryId || "none"}
                onValueChange={(v) => setCategoryId(v === "none" ? "" : v)}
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
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={essential}
                  onChange={(e) => setEssential(e.target.checked)}
                  className="size-4 rounded border-input"
                />{" "}
                Essential
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                  className="size-4 rounded border-input"
                />{" "}
                Recurring
              </label>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Notes</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            {/* Receipt attachment */}
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Receipt</Label>
              {receiptPath ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
                  <div className="flex items-center gap-2 text-sm text-foreground">
                    <ImageIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="truncate">Receipt attached</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {receiptUrl && (
                      <a
                        href={receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-info underline"
                      >
                        View
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setReceiptPath(null);
                        setReceiptUrl(null);
                        if (editing?.receiptPath)
                          updateExpense(editing.id, { receiptPath: null, receiptUrl: null });
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground hover:bg-muted/40">
                  <Paperclip className="h-4 w-4" />
                  {uploading ? "Uploading…" : "Attach receipt image (≤10MB)"}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onReceiptFile(f);
                    }}
                  />
                </label>
              )}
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
                if (amount <= 0) {
                  toast.error("Enter an amount");
                  return;
                }
                if (!categoryId) {
                  toast.error("Select a category");
                  return;
                }
                const data = {
                  name,
                  amount,
                  date,
                  merchant,
                  categoryId,
                  subcategory: "",
                  accountId,
                  paymentMethod: "Debit",
                  recurring,
                  essential,
                  notes,
                  receiptPath,
                  receiptUrl: receiptPath ? receiptUrl : null,
                };
                if (editing) {
                  updateExpense(editing.id, data);
                  toast.success("Expense updated");
                } else {
                  addExpense(data);
                  toast.success("Expense added");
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
}

function EmptyMini({ text }: { text: string }) {
  return (
    <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
