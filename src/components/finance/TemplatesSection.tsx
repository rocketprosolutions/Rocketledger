// Transaction templates manager — save reusable transactions (rent, payroll,
// subscriptions) and one-click apply them with today's date.
import { useState } from "react";
import { BookmarkPlus, Play, Trash2, Zap } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, todayISO } from "@/lib/finance/money";
import { addTemplate, applyTemplate, deleteTemplate } from "@/lib/finance/templates";
import { SectionCard } from "./widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const KIND_LABEL: Record<string, string> = {
  income: "Income",
  expense: "Expense",
  transfer: "Transfer",
};

export function TemplatesSection() {
  const { state, setState } = useFinance();
  const templates = state.templates || [];
  const [kind, setKind] = useState<"income" | "expense" | "transfer">("expense");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState<string>("");
  const [toAccountId, setToAccountId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");

  const save = () => {
    const cents = Math.round((parseFloat(amount) || 0) * 100);
    if (!name.trim() || cents <= 0) {
      toast.error("Enter a name and amount");
      return;
    }
    setState((s) =>
      addTemplate(s, {
        name: name.trim(),
        kind,
        amount: cents,
        description: name.trim(),
        accountId: accountId || null,
        toAccountId: kind === "transfer" ? toAccountId || null : null,
        categoryId: kind === "expense" ? categoryId || null : null,
        ...(kind === "income" ? { source: name.trim() } : {}),
      }),
    );
    toast.success("Template saved");
    setName("");
    setAmount("");
  };

  const apply = (id: string) => {
    const tpl = templates.find((t) => t.id === id);
    if (!tpl) return;
    setState((s) => applyTemplate(s, tpl, todayISO()));
    toast.success(`"${tpl.name}" added with today's date`);
  };

  return (
    <SectionCard
      title={
        <span className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" /> Transaction Templates
        </span>
      }
    >
      <p className="mb-3 text-xs text-muted-foreground">
        Save frequently repeated transactions and re-add them in one click with today's date.
      </p>

      {/* Save new template */}
      <div className="mb-4 grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-5">
        <div className="space-y-1">
          <Label className="text-xs">Type</Label>
          <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="income">Income</SelectItem>
              <SelectItem value="expense">Expense</SelectItem>
              <SelectItem value="transfer">Transfer</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rent" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Amount</Label>
          <Input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
          />
        </div>
        {kind === "expense" ? (
          <div className="space-y-1">
            <Label className="text-xs">Category</Label>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Pick" />
              </SelectTrigger>
              <SelectContent>
                {state.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : kind === "transfer" ? (
          <div className="space-y-1">
            <Label className="text-xs">To account</Label>
            <Select value={toAccountId} onValueChange={setToAccountId}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Pick" />
              </SelectTrigger>
              <SelectContent>
                {state.accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div />
        )}
        <div className="space-y-1">
          <Label className="text-xs">Account</Label>
          <Select value={accountId} onValueChange={setAccountId}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Pick" />
            </SelectTrigger>
            <SelectContent>
              {state.accounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="sm:col-span-5">
          <Button size="sm" onClick={save} className="gap-1.5">
            <BookmarkPlus className="h-4 w-4" /> Save template
          </Button>
        </div>
      </div>

      {/* Existing templates */}
      {templates.length ? (
        <div className="space-y-2">
          {templates.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-foreground">{t.name}</span>
                  <Badge variant="secondary" className="text-[10px]">
                    {KIND_LABEL[t.kind]}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {money(t.amount)}
                  {t.accountId
                    ? ` · ${state.accounts.find((a) => a.id === t.accountId)?.name ?? ""}`
                    : ""}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="outline" onClick={() => apply(t.id)} className="gap-1">
                  <Play className="h-3 w-3" /> Apply
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setState((s) => deleteTemplate(s, t.id));
                    toast("Template removed");
                  }}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No templates yet — save your first one above.
        </p>
      )}
    </SectionCard>
  );
}
