import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Plus,
  Wallet,
  ArrowLeftRight,
  Pencil,
  Trash2,
  Trash,
  History,
  Scale,
  Sliders,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { useCanEdit } from "@/lib/finance/membership";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import { netWorth, totalAssets, totalLiabilities, isAsset } from "@/lib/finance/selectors";
import {
  netWorthTrend,
  addBalanceSnapshot,
  reconcileAccount,
  adjustBalance,
  deleteSnapshot,
} from "@/lib/finance/account-balance";
import type { AccountType, Account } from "@/lib/finance/types";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { PageSection } from "@/components/finance/PageSection";
import { NetWorthTrend } from "@/components/finance/charts";
import { QuickAddTransfer } from "@/components/finance/quick-add";
import {
  AccountDialog,
  HistoryDialog,
  ReconcileDialog,
  AdjustDialog,
} from "@/components/finance/account-dialogs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({
    meta: [
      { title: "My Accounts — RocketLedger" },
      {
        name: "description",
        content: "Manage your financial accounts, balance history, reconciliation, and net worth.",
      },
      { property: "og:title", content: "My Accounts — RocketLedger" },
      {
        property: "og:description",
        content: "Manage your accounts, balance history, and net worth.",
      },
    ],
  }),
  component: AccountsPage,
});

const TYPE_LABELS: Record<AccountType, string> = {
  checking: "Checking",
  savings: "Savings",
  cash: "Cash",
  credit: "Credit Card",
  loan: "Loan",
  investment: "Investment",
  retirement: "Retirement",
  asset: "Other Asset",
  liability: "Other Liability",
};

function AccountsPage() {
  const { state, addAccount, updateAccount, deleteAccount, setState } = useFinance();
  const canEdit = useCanEdit();
  const [editing, setEditing] = useState<null | { id?: string }>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [historyAcc, setHistoryAcc] = useState<Account | null>(null);
  const [reconcileAcc, setReconcileAcc] = useState<Account | null>(null);
  const [adjustAcc, setAdjustAcc] = useState<Account | null>(null);

  const accounts = state.accounts;
  const assets = totalAssets(state);
  const liabilities = totalLiabilities(state);
  const nw = netWorth(state);
  const trend = netWorthTrend(state, 12);

  return (
    <AppLayout
      title="My Accounts"
      description="Account balances, transfers & net worth"
      actions={
        <Button size="sm" onClick={() => setEditing({})} disabled={!canEdit}>
          <Plus className="h-4 w-4" /> Add Account
        </Button>
      }
    >
      <PageSection
        id="overview"
        title="Overview"
        description="Assets, liabilities and net worth at a glance."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Total Assets"
            value={money(assets)}
            tone="positive"
            icon={<Wallet className="h-5 w-5" />}
          />
          <StatCard
            label="Total Liabilities"
            value={money(liabilities)}
            tone="negative"
            icon={<Wallet className="h-5 w-5" />}
          />
          <StatCard
            label="Net Worth"
            value={money(nw)}
            tone={nw >= 0 ? "positive" : "negative"}
            icon={<Wallet className="h-5 w-5" />}
          />
        </div>
      </PageSection>

      <PageSection
        id="net-worth"
        title="Net worth"
        description="How your balance sheet has moved over the last year."
      >
        <SectionCard title="Net Worth Trend (12 months)">
          {trend.length > 1 ? (
            <NetWorthTrend data={trend} />
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Add accounts and record balance snapshots to see your net worth trend.
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Trend estimates net worth at each month-end from your balance snapshots, opening
            balances, and debt payments. Reconcile accounts periodically for the most accurate
            history.
          </p>
        </SectionCard>
      </PageSection>

      <div className="mt-6 mb-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setTransferOpen(true)}
          disabled={!canEdit}
        >
          <ArrowLeftRight className="h-4 w-4" /> Transfer Money
        </Button>
      </div>

      <SectionCard title={`Accounts (${accounts.length})`}>
        {accounts.length ? (
          <div className="space-y-2">
            {accounts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{a.name}</span>
                    <Badge variant="secondary" className="capitalize">
                      {TYPE_LABELS[a.type]}
                    </Badge>
                    {!a.active && <Badge variant="outline">Archived</Badge>}
                    {!a.includeInNetWorth && <Badge variant="outline">Excluded</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {a.institution} · as of {shortDate(a.balanceAsOf)}
                    {(a.balanceHistory?.length ?? 0) > 0 && (
                      <>
                        {" "}
                        · {a.balanceHistory!.length} snapshot
                        {a.balanceHistory!.length > 1 ? "s" : ""}
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`mr-1 text-sm font-semibold tabular-nums ${isAsset({ ...a, type: a.type }) ? "text-success" : "text-destructive"}`}
                  >
                    {money(a.currentBalance)}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Balance history"
                    onClick={() => setHistoryAcc(a)}
                  >
                    <History className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Reconcile balance"
                    onClick={() => setReconcileAcc(a)}
                    disabled={!canEdit}
                  >
                    <Scale className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Adjust balance"
                    onClick={() => setAdjustAcc(a)}
                    disabled={!canEdit}
                  >
                    <Sliders className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setEditing({ id: a.id })}
                    disabled={!canEdit}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setConfirmDel(a.id)}
                    disabled={!canEdit}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No accounts yet"
            description="Add a checking, savings, credit, or investment account to get started."
            action={
              <Button onClick={() => setEditing({})}>
                <Plus className="h-4 w-4" /> Add Account
              </Button>
            }
          />
        )}
      </SectionCard>

      <AccountDialog
        key={editing?.id ?? (editing ? "new" : "closed")}
        editing={editing}
        onClose={() => setEditing(null)}
        onSave={(data) => {
          if (editing?.id) {
            updateAccount(editing.id, { ...data, balanceAsOf: todayISO() });
            toast.success("Account updated");
          } else {
            addAccount({ ...data, balanceAsOf: todayISO() });
            toast.success("Account added");
          }
          setEditing(null);
        }}
      />

      <QuickAddTransfer open={transferOpen} onOpenChange={setTransferOpen} />

      <HistoryDialog
        account={historyAcc}
        onClose={() => setHistoryAcc(null)}
        onDeleteSnap={(snapId) => {
          if (!historyAcc) return;
          setState((prev) => deleteSnapshot(prev, historyAcc.id, snapId));
          setHistoryAcc((prev) =>
            prev
              ? {
                  ...prev,
                  balanceHistory: (prev.balanceHistory ?? []).filter((s) => s.id !== snapId),
                }
              : prev,
          );
          toast.success("Snapshot removed");
        }}
        onAddSnap={(balance, note) => {
          if (!historyAcc) return;
          setState((prev) => addBalanceSnapshot(prev, historyAcc.id, balance, note));
          setHistoryAcc((prev) =>
            prev
              ? {
                  ...prev,
                  balanceHistory: [
                    ...(prev.balanceHistory ?? []),
                    {
                      id: "tmp",
                      date: todayISO(),
                      balance,
                      note: note ?? "",
                      source: "manual" as const,
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }
              : prev,
          );
          toast.success("Balance snapshot recorded");
        }}
      />

      <ReconcileDialog
        account={reconcileAcc}
        onClose={() => setReconcileAcc(null)}
        onSave={(newBalance, note) => {
          if (!reconcileAcc) return;
          setState((prev) => reconcileAccount(prev, reconcileAcc.id, newBalance, note));
          toast.success("Account reconciled");
          setReconcileAcc(null);
        }}
      />

      <AdjustDialog
        account={adjustAcc}
        onClose={() => setAdjustAcc(null)}
        onSave={(delta, note) => {
          if (!adjustAcc) return;
          setState((prev) => adjustBalance(prev, adjustAcc.id, delta, note));
          toast.success("Balance adjusted");
          setAdjustAcc(null);
        }}
      />

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash className="h-5 w-5 text-destructive" /> Delete account?
            </DialogTitle>
            <DialogDescription>
              This will remove the account and its balance history. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDel(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmDel) {
                  deleteAccount(confirmDel);
                  toast.success("Account deleted");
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
