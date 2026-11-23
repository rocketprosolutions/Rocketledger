import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpen, Download, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import {
  buildLedger,
  withRunningBalances,
  filterLedger,
  ledgerSummary,
  ledgerTypeLabel,
  type LedgerType,
} from "@/lib/finance/ledger";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/ledger")({
  head: () => ({
    meta: [
      { title: "Transaction Ledger — MyFinance Pro" },
      {
        name: "description",
        content:
          "A unified chronological ledger of every income, expense, bill, transfer, debt and savings movement across your accounts.",
      },
      { property: "og:title", content: "Transaction Ledger — MyFinance Pro" },
      {
        property: "og:description",
        content: "Unified transaction log with running account balances.",
      },
    ],
  }),
  component: LedgerPage,
});

const TYPE_OPTIONS: (LedgerType | "all")[] = [
  "all",
  "income",
  "expense",
  "bill",
  "transfer-in",
  "transfer-out",
  "debt-payment",
  "savings",
  "tax",
  "adjustment",
  "opening",
];

const TYPE_BADGE: Record<LedgerType, string> = {
  income: "bg-success/15 text-success",
  expense: "bg-destructive/15 text-destructive",
  bill: "bg-destructive/15 text-destructive",
  "transfer-in": "bg-info/15 text-info",
  "transfer-out": "bg-warning/15 text-warning-foreground",
  "debt-payment": "bg-destructive/15 text-destructive",
  savings: "bg-primary/15 text-primary",
  tax: "bg-muted text-muted-foreground",
  adjustment: "bg-muted text-muted-foreground",
  opening: "bg-muted text-muted-foreground",
};

function LedgerPage() {
  const { state } = useFinance();
  const [account, setAccount] = useState<string>("all");
  const [type, setType] = useState<LedgerType | "all">("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const allEntries = useMemo(() => withRunningBalances(state, buildLedger(state)), [state]);
  const filtered = useMemo(() => {
    const filters: Parameters<typeof filterLedger>[1] = {
      account,
      type,
      search: search.trim(),
    };
    if (from) filters.from = from;
    if (to) filters.to = to;
    return filterLedger(allEntries, filters);
  }, [allEntries, account, type, search, from, to]);
  const summary = useMemo(() => ledgerSummary(filtered), [filtered]);

  const exportCsv = () => {
    const rows = [
      ["Date", "Type", "Description", "Category", "Account", "In", "Out", "Running Balance"],
      ...filtered.map((e) => [
        e.date,
        ledgerTypeLabel(e.type),
        e.description,
        e.category,
        e.accountName ?? "",
        e.delta > 0 ? (e.delta / 100).toFixed(2) : "",
        e.delta < 0 ? (-e.delta / 100).toFixed(2) : "",
        e.runningBalance !== null ? (e.runningBalance / 100).toFixed(2) : "",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ledger-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setAccount("all");
    setType("all");
    setSearch("");
    setFrom("");
    setTo("");
  };

  return (
    <AppLayout title="Transaction Ledger" description="Unified log of every financial movement">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Inflow"
          value={money(summary.totalIn)}
          tone="positive"
          icon={<ArrowDownToLine className="h-5 w-5" />}
        />
        <StatCard
          label="Total Outflow"
          value={money(summary.totalOut)}
          tone="negative"
          icon={<ArrowUpFromLine className="h-5 w-5" />}
        />
        <StatCard
          label="Net Movement"
          value={money(summary.net)}
          tone={summary.net >= 0 ? "positive" : "negative"}
          icon={<BookOpen className="h-5 w-5" />}
          sub={`${summary.count} entries`}
        />
      </div>

      <SectionCard
        title="Filters"
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={reset}>
              Reset
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!filtered.length}>
              <Download className="h-4 w-4" /> CSV
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Account</label>
            <Select value={account} onValueChange={setAccount}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All accounts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All accounts</SelectItem>
                {state.accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Type</label>
            <Select value={type} onValueChange={(v) => setType(v as LedgerType | "all")}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t === "all" ? "All types" : ledgerTypeLabel(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Search</label>
            <Input
              placeholder="Description, category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      </SectionCard>

      <div className="mt-4">
        <SectionCard title={`Ledger (${filtered.length})`}>
          {filtered.length ? (
            <div className="-mx-2 overflow-x-auto sm:mx-0">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-2 py-2 font-medium">Date</th>
                    <th className="px-2 py-2 font-medium">Type</th>
                    <th className="px-2 py-2 font-medium">Description</th>
                    <th className="px-2 py-2 font-medium">Account</th>
                    <th className="px-2 py-2 text-right font-medium">In</th>
                    <th className="px-2 py-2 text-right font-medium">Out</th>
                    <th className="px-2 py-2 text-right font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((e) => {
                    return (
                      <tr key={e.id} className="border-b border-border/60 last:border-0">
                        <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">
                          {shortDate(e.date)}
                        </td>
                        <td className="px-2 py-2">
                          <Badge
                            variant="secondary"
                            className={`text-[10px] ${TYPE_BADGE[e.type]}`}
                          >
                            {ledgerTypeLabel(e.type)}
                          </Badge>
                        </td>
                        <td className="px-2 py-2">
                          <div className="font-medium text-foreground">{e.description}</div>
                          <div className="text-xs text-muted-foreground">{e.category}</div>
                        </td>
                        <td className="px-2 py-2 text-muted-foreground">{e.accountName ?? "—"}</td>
                        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-success">
                          {e.delta > 0 ? money(e.delta) : ""}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-destructive">
                          {e.delta < 0 ? money(-e.delta) : ""}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums font-medium text-foreground">
                          {e.runningBalance !== null ? money(e.runningBalance) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No ledger entries"
              description="No transactions match your filters, or you haven't recorded any income, expenses, or transfers yet."
            />
          )}
        </SectionCard>
      </div>
    </AppLayout>
  );
}
