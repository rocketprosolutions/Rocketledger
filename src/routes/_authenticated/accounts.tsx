import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Wallet, ArrowLeftRight, Pencil, Trash2, Trash } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import { netWorth, totalAssets, totalLiabilities, isAsset } from "@/lib/finance/selectors";
import type { AccountType } from "@/lib/finance/types";
import { AppLayout } from "@/components/finance/AppLayout";
import { StatCard, SectionCard, EmptyState } from "@/components/finance/widgets";
import { QuickAddTransfer } from "@/components/finance/quick-add";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/accounts")({
  head: () => ({
    meta: [
      { title: "My Accounts — MyFinance Pro" },
      {
        name: "description",
        content:
          "Manage your checking, savings, credit, investment, and other financial accounts and net worth.",
      },
      { property: "og:title", content: "My Accounts — MyFinance Pro" },
      { property: "og:description", content: "Manage your accounts and net worth." },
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
  const { state, addAccount, updateAccount, deleteAccount } = useFinance();
  const [editing, setEditing] = useState<null | { id?: string }>({});
  const [transferOpen, setTransferOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const accounts = state.accounts;
  const assets = totalAssets(state);
  const liabilities = totalLiabilities(state);
  const nw = netWorth(state);

  return (
    <AppLayout
      title="My Accounts"
      description="Account balances, transfers & net worth"
      actions={
        <Button size="sm" onClick={() => setEditing({})}>
          <Plus className="h-4 w-4" /> Add Account
        </Button>
      }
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

      <div className="mt-4 mb-4">
        <Button variant="outline" size="sm" onClick={() => setTransferOpen(true)}>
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
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-sm font-semibold tabular-nums ${isAsset({ ...a, type: a.type }) ? "text-success" : "text-destructive"}`}
                  >
                    {money(a.currentBalance)}
                  </span>
                  <Button size="icon" variant="ghost" onClick={() => setEditing({ id: a.id })}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setConfirmDel(a.id)}>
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

      <Dialog open={!!confirmDel} onOpenChange={(v) => !v && setConfirmDel(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash className="h-5 w-5 text-destructive" /> Delete account?
            </DialogTitle>
            <DialogDescription>
              This will remove the account and its balance record. This cannot be undone.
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

function AccountDialog({
  editing,
  onClose,
  onSave,
}: {
  editing: { id?: string } | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    institution: string;
    type: AccountType;
    openingBalance: number;
    currentBalance: number;
    includeInNetWorth: boolean;
    active: boolean;
  }) => void;
}) {
  const { state } = useFinance();
  const existing = editing?.id ? state.accounts.find((a) => a.id === editing.id) : null;
  const [name, setName] = useState(existing?.name || "");
  const [institution, setInstitution] = useState(existing?.institution || "");
  const [type, setType] = useState<AccountType>(existing?.type || "checking");
  const [balance, setBalance] = useState(existing?.currentBalance || 0);
  const [includeInNetWorth, setIncludeInNetWorth] = useState(existing?.includeInNetWorth ?? true);

  return (
    <Dialog open={!!editing} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing?.id ? "Edit Account" : "Add Account"}</DialogTitle>
          <DialogDescription>Record a financial account and its current balance.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Account Nickname *</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Everyday Checking"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Institution</Label>
            <Input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="e.g. First National"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as AccountType)}>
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
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">
                {editing?.id ? "Current Balance" : "Opening Balance"} *
              </Label>
              <Input
                type="number"
                step="0.01"
                value={balance ? balance / 100 : ""}
                onChange={(e) => setBalance(Math.round((parseFloat(e.target.value) || 0) * 100))}
                placeholder="0.00"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeInNetWorth}
              onChange={(e) => setIncludeInNetWorth(e.target.checked)}
              className="size-4 rounded border-input"
            />
            Include in net worth
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!name) {
                toast.error("Enter an account name");
                return;
              }
              onSave({
                name,
                institution,
                type,
                openingBalance: existing?.openingBalance ?? balance,
                currentBalance: balance,
                includeInNetWorth,
                active: existing?.active ?? true,
              });
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
