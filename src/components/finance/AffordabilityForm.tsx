// Input form for the "Can I Afford It?" simulator.

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FinanceState, Frequency } from "@/lib/finance/types";
import { money } from "@/lib/finance/money";

export interface AffordabilityFormValues {
  name: string;
  amount: string; // dollars, as typed
  date: string;
  accountId: string;
  categoryId: string;
  recurring: boolean;
  frequency: Frequency;
  minReserve: string; // dollars, as typed
  horizonDays: number;
  includeExpectedIncome: boolean;
  notes: string;
}

const HORIZONS = [7, 14, 30, 60, 90];

const FREQUENCIES: { value: Frequency; label: string }[] = [
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "semimonthly", label: "Twice a month" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annual", label: "Yearly" },
];

export function AffordabilityForm({
  state,
  values,
  onChange,
  amountRef,
}: {
  state: FinanceState;
  values: AffordabilityFormValues;
  onChange: (patch: Partial<AffordabilityFormValues>) => void;
  amountRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const account = state.accounts.find((a) => a.id === values.accountId);
  const effectiveReserve = account?.minReserve ?? state.preferences.cashBufferTarget ?? 0;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="aff-name" className="text-xs">
            What are you buying?
          </Label>
          <Input
            id="aff-name"
            placeholder="New laptop"
            value={values.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="aff-amount" className="text-xs">
            Amount
          </Label>
          <Input
            id="aff-amount"
            ref={amountRef}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            placeholder="0.00"
            value={values.amount}
            onChange={(e) => onChange({ amount: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="aff-date" className="text-xs">
            Planned purchase date
          </Label>
          <Input
            id="aff-date"
            type="date"
            value={values.date}
            onChange={(e) => onChange({ date: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Payment account</Label>
          <Select value={values.accountId} onValueChange={(v) => onChange({ accountId: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Choose an account" />
            </SelectTrigger>
            <SelectContent>
              {state.accounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name} — {money(a.currentBalance)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Category</Label>
          <Select value={values.categoryId} onValueChange={(v) => onChange({ categoryId: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Uncategorized" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Uncategorized</SelectItem>
              {state.categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Forecast period</Label>
          <Select
            value={String(values.horizonDays)}
            onValueChange={(v) => onChange({ horizonDays: Number(v) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HORIZONS.map((h) => (
                <SelectItem key={h} value={String(h)}>
                  Next {h} days
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="aff-reserve" className="text-xs">
            Minimum cash reserve
          </Label>
          <Input
            id="aff-reserve"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={values.minReserve}
            onChange={(e) => onChange({ minReserve: e.target.value })}
          />
          <p className="text-[11px] text-muted-foreground">
            Defaults to {money(effectiveReserve)} for this account.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Recurring purchase</Label>
          <div className="flex items-center gap-2">
            <Switch
              checked={values.recurring}
              onCheckedChange={(v) => onChange({ recurring: v })}
              aria-label="Recurring purchase"
            />
            <span className="text-xs text-muted-foreground">
              {values.recurring ? "Repeats on a schedule" : "One-time purchase"}
            </span>
          </div>
          {values.recurring && (
            <Select
              value={values.frequency}
              onValueChange={(v) => onChange({ frequency: v as Frequency })}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCIES.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
        <div>
          <div className="text-xs font-medium text-foreground">Count expected income</div>
          <p className="text-[11px] text-muted-foreground">
            Off = conservative forecast that ignores money you haven't received yet.
          </p>
        </div>
        <Switch
          checked={values.includeExpectedIncome}
          onCheckedChange={(v) => onChange({ includeExpectedIncome: v })}
          aria-label="Count expected income"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="aff-notes" className="text-xs">
          Notes (optional)
        </Label>
        <Textarea
          id="aff-notes"
          rows={2}
          placeholder="Why this purchase matters, or what you'd cut to fund it."
          value={values.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
        />
      </div>
    </div>
  );
}
