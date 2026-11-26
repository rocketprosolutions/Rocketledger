// Settings section for per-category & per-account spending alerts.
import { useState } from "react";
import { Bell, Plus, Trash2, AlertTriangle } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { SectionCard } from "@/components/finance/widgets";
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
import { Switch } from "@/components/ui/switch";
import { money, todayISO, isSameMonth } from "@/lib/finance/money";
import { currentYearMonth } from "@/lib/finance/selectors";
import { breachedSpendingAlerts } from "@/lib/finance/spending-alerts";
import { toast } from "sonner";

export function SpendingAlertsSection() {
  const { state, setState, updatePreferences } = useFinance();
  const alerts = state.spendingAlerts ?? [];
  const [cat, setCat] = useState("");
  const [limit, setLimit] = useState(0);
  const { year, month } = currentYearMonth();

  const add = () => {
    if (!cat) {
      toast.error("Pick a category");
      return;
    }
    if (limit <= 0) {
      toast.error("Enter a monthly limit above $0");
      return;
    }
    setState((s) => ({
      ...s,
      spendingAlerts: [
        ...(s.spendingAlerts ?? []).filter((a) => a.categoryId !== cat),
        { categoryId: cat, limit },
      ],
    }));
    toast.success("Spending alert added");
    setCat("");
    setLimit(0);
  };

  const remove = (categoryId: string) =>
    setState((s) => ({
      ...s,
      spendingAlerts: (s.spendingAlerts ?? []).filter((a) => a.categoryId !== categoryId),
    }));

  const breached = breachedSpendingAlerts(state);

  return (
    <SectionCard
      title="Spending Alerts"
      action={<Bell className="h-4 w-4 text-muted-foreground" />}
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Browser push notifications</Label>
          <div className="flex items-center gap-2">
            <Switch
              checked={state.preferences.notificationsEnabled ?? false}
              onCheckedChange={(v) => {
                updatePreferences({ notificationsEnabled: v });
                if (v && typeof window !== "undefined" && "Notification" in window) {
                  Notification.requestPermission().then((perm) => {
                    if (perm !== "granted")
                      toast.error("Notifications blocked — enable in your browser settings.");
                  });
                }
              }}
            />
            <span className="text-xs text-muted-foreground">
              Get notified about due bills, low cash runway, and budget breaches even when
              RocketLedger isn't open.
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-muted/20 p-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[160px] flex-1 space-y-1.5">
              <Label className="text-xs font-medium">Category</Label>
              <Select value={cat || "none"} onValueChange={(v) => setCat(v === "none" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Pick a category" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {state.categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-28 space-y-1.5">
              <Label className="text-xs font-medium">Monthly limit</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={limit ? (limit / 100).toFixed(2) : ""}
                onChange={(e) => setLimit(Math.round((parseFloat(e.target.value) || 0) * 100))}
              />
            </div>
            <Button size="sm" onClick={add}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </div>

        {alerts.length > 0 ? (
          <div className="space-y-1.5">
            {alerts.map((a) => {
              const c = state.categories.find((x) => x.id === a.categoryId);
              const spent = state.expenses
                .filter((e) => e.categoryId === a.categoryId && isSameMonth(e.date, year, month))
                .reduce((s, e) => s + e.amount, 0);
              const breach = breached.find((b) => b.categoryId === a.categoryId);
              return (
                <div
                  key={a.categoryId}
                  className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {c?.name ?? a.categoryId}
                      </span>
                      {breach ? (
                        <Badge variant="destructive" className="text-[10px]">
                          <AlertTriangle className="mr-1 h-3 w-3" />
                          {breach.pct.toFixed(0)}%
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          {spent > 0 ? ((spent / a.limit) * 100).toFixed(0) : 0}%
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      {money(spent)} / {money(a.limit)} this month
                    </div>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => remove(a.categoryId)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No spending alerts yet. Add one above to get a bell + browser notification the moment a
            category crosses your monthly cap.
          </p>
        )}
        <p className="text-xs text-muted-foreground">Today: {todayISO()}</p>
      </div>
    </SectionCard>
  );
}
