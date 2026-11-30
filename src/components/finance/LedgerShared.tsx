// Shared ledger helpers and constants — extracted from LedgerViews.tsx so
// each view module (DetailView, CompactView, GroupedView) can import them
// without creating a cycle or bloating a single file.
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/finance/money";
import {
  ledgerTypeLabel,
  ledgerTypeSign,
  type LedgerType,
  type LedgerEntry,
} from "@/lib/finance/ledger";

export type ViewMode = "detail" | "compact" | "grouped";
export type SortField =
  "date" | "type" | "description" | "category" | "account" | "amount" | "balance" | "projected";
export type SortDir = "asc" | "desc";

export interface ColumnToggles {
  date: boolean;
  type: boolean;
  description: boolean;
  category: boolean;
  account: boolean;
  in: boolean;
  out: boolean;
  balance: boolean;
  projected: boolean;
  actual: boolean;
}

export const DEFAULT_COLUMNS: ColumnToggles = {
  date: true,
  type: true,
  description: true,
  category: true,
  account: true,
  in: true,
  out: true,
  balance: true,
  projected: true,
  actual: false,
};

export interface RowHandlers {
  onConfirm: (id: string, datePaid?: string) => void;
  onUnconfirm: (id: string) => void;
  onEdit: (e: LedgerEntry) => void;
  onNote: (e: LedgerEntry) => void;
  onInlineEdit: (
    e: LedgerEntry,
    field: "description" | "amount" | "date",
    value: string | number,
  ) => void;
  noteFor: (id: string) => string;
  tagsFor: (id: string) => string[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  focusedId?: string | null;
  onRowFocus?: (id: string) => void;
}

export const TYPE_BADGE: Record<LedgerType, string> = {
  income: "bg-success/15 text-success",
  expense: "bg-destructive/15 text-destructive",
  bill: "bg-destructive/15 text-destructive",
  "transfer-in": "bg-info/15 text-info",
  "transfer-out": "bg-warning/15 text-warning-foreground",
  "debt-payment": "bg-destructive/15 text-destructive",
  savings: "bg-primary/15 text-primary",
  tax: "bg-muted text-muted-foreground",
  refund: "bg-success/15 text-success",
  adjustment: "bg-muted text-muted-foreground",
  opening: "bg-muted text-muted-foreground",
};

export function SelectCheckbox({
  checked,
  onChange,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: () => void;
  "aria-label"?: string;
}) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
      onClick={(e) => e.stopPropagation()}
      aria-label={ariaLabel}
      className="h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-primary"
    />
  );
}

export function ConfirmButton({
  confirmed,
  onConfirm,
  onUnconfirm,
}: {
  confirmed: boolean;
  onConfirm: () => void;
  onUnconfirm: () => void;
}) {
  return (
    <Button
      size="icon"
      variant={confirmed ? "secondary" : "outline"}
      className={`h-6 w-6 shrink-0 ${
        confirmed
          ? "bg-success/20 text-success ring-1 ring-success/40 hover:bg-success/30"
          : "text-muted-foreground hover:bg-accent"
      }`}
      onClick={(e) => {
        e.stopPropagation();
        if (confirmed) onUnconfirm();
        else onConfirm();
      }}
      title={confirmed ? "Confirmed — click to unconfirm" : "Mark as confirmed"}
      aria-pressed={confirmed}
    >
      <Check className="h-3 w-3" />
    </Button>
  );
}

export function ReconcileDiff({ actual, computed }: { actual: number; computed: number }) {
  const diff = actual - computed;
  if (Math.abs(diff) < 1) return <span className="text-success">✓</span>;
  return (
    <span className={diff > 0 ? "text-success" : "text-destructive"}>
      {diff > 0 ? "+" : ""}
      {money(diff)}
    </span>
  );
}

export function AmountCell({ e }: { e: LedgerEntry }) {
  if (e.delta > 0) return <div className="text-sm font-medium text-success">{money(e.delta)}</div>;
  if (e.delta < 0)
    return <div className="text-sm font-medium text-destructive">{money(-e.delta)}</div>;
  if (e.settled === false) {
    // Scheduled (unsettled) entries carry delta 0; route by the type's
    // intended sign so expected income shows in the In column (green) and
    // unpaid bills/expenses show in the Out column (red), not the reverse.
    const sign = ledgerTypeSign(e.type);
    if (sign === "in")
      return <div className="text-sm font-medium text-success/80">{money(e.amount)}</div>;
    if (sign === "out")
      return <div className="text-sm font-medium text-destructive/80">{money(e.amount)}</div>;
  }
  return null;
}

export const VIEW_MODES: { value: ViewMode; label: string; icon: typeof Check }[] = [
  { value: "detail", label: "Detailed table", icon: Check },
  { value: "compact", label: "Compact register", icon: Check },
  { value: "grouped", label: "Grouped by day", icon: Check },
];

export { ledgerTypeLabel };
