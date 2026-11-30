// SettingsTabs — a cleaner tabbed settings layout. Groups all settings into
// Profile, Preferences, Categories, Data, and Family tabs with a search
// filter that highlights matching sections. Uses the existing store actions.
import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { KeyRound, Loader2, Check } from "lucide-react";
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
  Search,
  Tags,
  Users,
  SlidersHorizontal,
  Plus,
} from "lucide-react";
import { useFinance } from "@/lib/finance/store";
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
import { money } from "@/lib/finance/money";
import { useTour } from "@/components/finance/Tour";
import { Zap } from "lucide-react";
import { FamilyAccessCard } from "@/components/finance/FamilyAccessCard";
import { SpendingAlertsSection } from "@/components/finance/SpendingAlertsSection";
import { TemplatesSection } from "@/components/finance/TemplatesSection";
import { cn } from "@/lib/utils";

type TabId = "profile" | "preferences" | "categories" | "alerts" | "templates" | "data" | "family";

const TABS: { id: TabId; label: string; icon: typeof SettingsIcon }[] = [
  { id: "profile", label: "Profile", icon: SettingsIcon },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "alerts", label: "Alerts", icon: Bell },
  { id: "templates", label: "Templates", icon: Zap },
  { id: "data", label: "Data", icon: DatabaseBackup },
  { id: "family", label: "Family", icon: Users },
];

export function SettingsTabs() {
  const {
    state,
    updatePreferences,
    addCategory,
    deleteCategory,
    exportData,
    importData,
    loadDemo,
    clearAll,
  } = useFinance();
  const tour = useTour();
  const p = state.preferences;
  const [tab, setTab] = useState<TabId>("profile");
  const [search, setSearch] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState("");
  const [newCat, setNewCat] = useState({ name: "", group: "", color: "#5b8def", essential: false });

  // Change-password local state
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [pwDone, setPwDone] = useState(false);

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwNew || pwNew.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (pwNew !== pwConfirm) {
      toast.error("New passwords don't match");
      return;
    }
    setPwBusy(true);
    setPwDone(false);
    try {
      const { error } = await supabase.auth.updateUser({ password: pwNew });
      if (error) throw error;
      toast.success("Password updated");
      setPwCurrent("");
      setPwNew("");
      setPwConfirm("");
      setPwDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update password");
      setPwDone(false);
    } finally {
      setPwBusy(false);
    }
  };

  const match = (label: string) => !search || label.toLowerCase().includes(search.toLowerCase());

  const handleExport = () => {
    const data = exportData();
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `rocketledger-backup-${stamp}.json`;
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
          `Bills: ${Array.isArray(parsed["bills"]) ? parsed["bills"].length : 0}`;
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

  const addNewCat = () => {
    if (!newCat.name.trim()) return;
    addCategory({
      name: newCat.name.trim(),
      group: newCat.group.trim() || "Other",
      color: newCat.color,
      essential: newCat.essential,
    });
    toast.success("Category added");
    setNewCat({ name: "", group: "", color: "#5b8def", essential: false });
  };

  return (
    <div>
      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search settings…"
          className="pl-9"
        />
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-border pb-px">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-t-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        {tab === "profile" && (
          <>
            {match("Appearance") && (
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
            )}
            {match("Help & Tour") && (
              <SectionCard
                title="Help & Tour"
                action={<GraduationCap className="h-4 w-4 text-muted-foreground" />}
              >
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Replay the guided walkthrough to relearn where everything lives.
                  </p>
                  <Button variant="outline" onClick={tour.start}>
                    <GraduationCap className="h-4 w-4" /> Replay guided tour
                  </Button>
                </div>
              </SectionCard>
            )}
            {match("Account & Security") && (
              <SectionCard
                title="Account & Security"
                action={<KeyRound className="h-4 w-4 text-muted-foreground" />}
              >
                <form onSubmit={submitPassword} className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Set or update the password for your account. Use this to set a password if you
                    signed in without one.
                  </p>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">New password</Label>
                    <Input
                      type="password"
                      value={pwNew}
                      onChange={(e) => setPwNew(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="max-w-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Confirm new password</Label>
                    <Input
                      type="password"
                      value={pwConfirm}
                      onChange={(e) => setPwConfirm(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className="max-w-sm"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Button type="submit" disabled={pwBusy || !pwNew || !pwConfirm}>
                      {pwBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : pwDone ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      {pwBusy ? "Updating…" : pwDone ? "Saved" : "Save password"}
                    </Button>
                    {pwDone && (
                      <span className="text-xs text-muted-foreground">
                        Password updated successfully.
                      </span>
                    )}
                  </div>
                </form>
              </SectionCard>
            )}
            {match("About") && (
              <SectionCard
                title="About"
                action={<Sparkles className="h-4 w-4 text-muted-foreground" />}
              >
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>
                    <strong className="text-foreground">RocketLedger</strong> — a private personal
                    finance platform.
                  </p>
                  <p>
                    Accounts: {state.accounts.length} · Income: {state.income.length} · Expenses:{" "}
                    {state.expenses.length}
                  </p>
                  <p>
                    Bills: {state.bills.length} · Debts: {state.debts.length} · Goals:{" "}
                    {state.goals.length}
                  </p>
                </div>
              </SectionCard>
            )}
          </>
        )}

        {tab === "preferences" && (
          <>
            {match("Preferences") && (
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
            )}
            {match("Financial Targets") && (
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
            )}
            {match("Tax") && (
              <SectionCard
                title="Tax"
                action={<DollarSign className="h-4 w-4 text-muted-foreground" />}
              >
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
            )}
          </>
        )}

        {tab === "categories" && (
          <SectionCard
            title="Expense Categories"
            action={<Tags className="h-4 w-4 text-muted-foreground" />}
          >
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/20 p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Input
                    placeholder="Name"
                    value={newCat.name}
                    onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                  />
                  <Input
                    placeholder="Group"
                    value={newCat.group}
                    onChange={(e) => setNewCat({ ...newCat, group: e.target.value })}
                  />
                  <input
                    type="color"
                    value={newCat.color}
                    onChange={(e) => setNewCat({ ...newCat, color: e.target.value })}
                    className="h-9 w-full rounded-md border border-border"
                  />
                  <Button size="sm" onClick={addNewCat} className="gap-1.5">
                    <Plus className="h-4 w-4" /> Add
                  </Button>
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={newCat.essential}
                    onChange={(e) => setNewCat({ ...newCat, essential: e.target.checked })}
                  />
                  Essential category
                </label>
              </div>
              <div className="max-h-96 space-y-1 overflow-y-auto">
                {state.categories
                  .filter(
                    (c) =>
                      !search ||
                      c.name.toLowerCase().includes(search.toLowerCase()) ||
                      c.group.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-2 rounded-lg border border-border px-3 py-2"
                    >
                      <div
                        className="h-4 w-4 shrink-0 rounded-full"
                        style={{ background: c.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-foreground">{c.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.group} {c.essential && "· essential"}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          deleteCategory(c.id);
                          toast("Category removed");
                        }}
                        className="rounded p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </SectionCard>
        )}

        {tab === "data" && (
          <>
            {match("Backup & Restore") && (
              <SectionCard
                title="Backup & Restore"
                action={<DatabaseBackup className="h-4 w-4 text-muted-foreground" />}
              >
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Download a complete JSON backup or restore from a previous backup file.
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
                    <strong className="text-foreground">Current data:</strong>{" "}
                    {state.accounts.length} accounts · {state.income.length} income ·{" "}
                    {state.expenses.length} expenses · {state.bills.length} bills ·{" "}
                    {state.debts.length} debts · {state.goals.length} goals
                  </div>
                </div>
              </SectionCard>
            )}
            {match("Demo & Reset") && (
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
            )}
          </>
        )}

        {tab === "alerts" && <SpendingAlertsSection />}

        {tab === "templates" && <TemplatesSection />}

        {tab === "family" && <FamilyAccessCard />}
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
              browser.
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
                <AlertTriangle className="h-4 w-4" /> Delete Everything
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
              This replaces all current data with the contents of the backup file.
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
    </div>
  );
}
