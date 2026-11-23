import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useTour } from "@/components/finance/Tour";
import {
  Settings as SettingsIcon,
  Download,
  Trash2,
  Sparkles,
  Palette,
  DollarSign,
  Bell,
  DatabaseBackup,
  RotateCcw,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { AppLayout } from "@/components/finance/AppLayout";
import { SectionCard } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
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
import { breachedSpendingAlerts } from "@/lib/finance/spending-alerts";
import { money } from "@/lib/finance/money";
import { FamilyAccessCard } from "@/components/finance/FamilyAccessCard";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — RocketLedger" },
      {
        name: "description",
        content: "Configure currency, budget method, tax reserve, theme, and manage your data.",
      },
      { property: "og:title", content: "Settings — RocketLedger" },
      { property: "og:description", content: "App settings and data management." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { state, updatePreferences, exportData, importData, loadDemo, clearAll } = useFinance();
  const tour = useTour();
  const p = state.preferences;
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<string>("");

  const handleExport = () => {
    const data = exportData();
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `myfinance-pro-backup-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Backup downloaded");
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        const summary =
          `Accounts: ${Array.isArray(parsed["accounts"]) ? parsed["accounts"].length : 0} · ` +
          `Income: ${Array.isArray(parsed["income"]) ? parsed["income"].length : 0} · ` +
          `Expenses: ${Array.isArray(parsed["expenses"]) ? parsed["expenses"].length : 0} · ` +
          `Bills: ${Array.isArray(parsed["bills"]) ? parsed["bills"].length : 0} · ` +
          `Debts: ${Array.isArray(parsed["debts"]) ? parsed["debts"].length : 0} · ` +
          `Goals: ${Array.isArray(parsed["goals"]) ? parsed["goals"].length : 0}`;
        setImportSummary(summary);
        setPendingImport(text);
      } catch {
        toast.error("Import failed — invalid JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    const ok = importData(pendingImport);
    if (ok) toast.success("Data restored from backup");
    else toast.error("Restore failed — invalid file");
    setPendingImport(null);
    setImportSummary("");
  };

  return (
    <AppLayout title="Settings" description="Preferences & data management">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <FamilyAccessCard />
        </div>
        <SectionCard
          title="Preferences"
          action={<SettingsIcon className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Currency</Label>
                <Select
                  value={p.currency}
                  onValueChange={(v) => updatePreferences({ currency: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["USD", "EUR", "GBP", "CAD", "AUD"].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">First day of week</Label>
                <Select
                  value={String(p.firstDayOfWeek)}
                  onValueChange={(v) => updatePreferences({ firstDayOfWeek: Number(v) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Sunday</SelectItem>
                    <SelectItem value="1">Monday</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Budget method</Label>
              <Select
                value={p.budgetMethod}
                onValueChange={(v) => updatePreferences({ budgetMethod: v as never })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="50-30-20">50/30/20</SelectItem>
                  <SelectItem value="zero-based">Zero-Based</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Appearance"
          action={<Palette className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Theme</Label>
              <Select
                value={p.theme}
                onValueChange={(v) => updatePreferences({ theme: v as never })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Financial Targets"
          action={<DollarSign className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Cash buffer target ({p.currency})</Label>
              <Input
                type="number"
                step="50"
                value={p.cashBufferTarget ? p.cashBufferTarget / 100 : ""}
                onChange={(e) =>
                  updatePreferences({
                    cashBufferTarget: Math.round((parseFloat(e.target.value) || 0) * 100),
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Emergency fund target (months)</Label>
              <Input
                type="number"
                min="1"
                max="24"
                value={p.emergencyFundMonths}
                onChange={(e) =>
                  updatePreferences({ emergencyFundMonths: Number(e.target.value) || 3 })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Budget warning threshold (%)</Label>
              <Input
                type="number"
                min="50"
                max="100"
                value={p.warningThreshold}
                onChange={(e) =>
                  updatePreferences({ warningThreshold: Number(e.target.value) || 80 })
                }
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Tax" action={<DollarSign className="h-4 w-4 text-muted-foreground" />}>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Federal reserve %</Label>
              <Input
                type="number"
                min="0"
                max="50"
                value={p.taxReservePercent}
                onChange={(e) =>
                  updatePreferences({ taxReservePercent: Number(e.target.value) || 0 })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">State reserve %</Label>
              <Input
                type="number"
                min="0"
                max="50"
                value={p.stateTaxReservePercent}
                onChange={(e) =>
                  updatePreferences({ stateTaxReservePercent: Number(e.target.value) || 0 })
                }
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Backup & Restore"
          action={<DatabaseBackup className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Download a complete JSON backup of every account, transaction, budget, bill, debt, and
              goal. Restore it later (or on another device) to recover your full financial history.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={handleExport}>
                <Download className="h-4 w-4" /> Download Backup
              </Button>
              <label>
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => document.getElementById("restore-file")?.click()}
                >
                  <RotateCcw className="h-4 w-4" /> Restore from Backup
                </Button>
                <input
                  id="restore-file"
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImportFile}
                />
              </label>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Current data:</strong> {state.accounts.length}{" "}
              accounts · {state.income.length} income · {state.expenses.length} expenses ·{" "}
              {state.bills.length} bills · {state.debts.length} debts · {state.goals.length} goals
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Demo & Reset"
          action={<Bell className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                loadDemo();
                toast.success("Demo data loaded");
              }}
            >
              <Sparkles className="h-4 w-4" /> Load Demo Data
            </Button>
            <Button variant="destructive" onClick={() => setConfirmClear(true)}>
              <Trash2 className="h-4 w-4" /> Clear All Data
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Download a backup before clearing — this replaces all local records.
          </p>
        </SectionCard>

        <SectionCard
          title="Help & Tour"
          action={<GraduationCap className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              New to RocketLedger? Replay the guided walkthrough to relearn where everything lives —
              dashboard, accounts, ledger, income, budgets, bills, debt, savings, and forecasting.
            </p>
            <Button variant="outline" onClick={tour.start}>
              <GraduationCap className="h-4 w-4" /> Replay guided tour
            </Button>
          </div>
        </SectionCard>

        <SectionCard title="About" action={<Sparkles className="h-4 w-4 text-muted-foreground" />}>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              <strong className="text-foreground">RocketLedger</strong> — a private personal finance
              platform.
            </p>
            <p>
              Accounts: {state.accounts.length} · Income: {state.income.length} · Expenses:{" "}
              {state.expenses.length}
            </p>
            <p>
              Bills: {state.bills.length} · Debts: {state.debts.length} · Goals:{" "}
              {state.goals.length}
            </p>
            <p className="text-xs">
              Bank connectivity is not connected. Balances are manual. Never store online banking
              passwords here.
            </p>
          </div>
        </SectionCard>
      </div>

      {confirmClear && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setConfirmClear(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-2 font-display text-lg font-bold text-foreground">Clear all data?</h3>
            <p className="mb-4 text-sm text-muted-foreground">
              This permanently deletes all accounts, transactions, budgets, and goals from this
              browser. Export first if you want a backup.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmClear(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  clearAll();
                  toast.success("All data cleared");
                  setConfirmClear(false);
                }}
              >
                Delete Everything
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={!!pendingImport} onOpenChange={(v) => !v && setPendingImport(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore from backup?</DialogTitle>
            <DialogDescription>
              This replaces all current data with the contents of the backup file. Your existing
              records will be overwritten.
            </DialogDescription>
          </DialogHeader>
          {importSummary && (
            <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Backup contents:</strong> {importSummary}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingImport(null)}>
              Cancel
            </Button>
            <Button onClick={confirmImport}>
              <RotateCcw className="h-4 w-4" /> Restore
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
