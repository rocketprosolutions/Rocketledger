// Ledger filter panel — account / confirmation / type / search / date range,
// plus the column toggles and the CSV/PDF export actions. Extracted from the
// ledger route so the route module stays focused on table state.
import { Check, Columns3, Download, FileText, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/finance/widgets";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ledgerTypeLabel, type LedgerType } from "@/lib/finance/ledger";
import {
  DEFAULT_COLUMNS,
  type ColumnToggles,
  type ViewMode,
} from "@/components/finance/LedgerShared";
import type { Account } from "@/lib/finance/types";

export type ConfirmFilter = "all" | "confirmed" | "unconfirmed";

export const TYPE_OPTIONS: LedgerType[] = [
  "income",
  "expense",
  "bill",
  "transfer-in",
  "transfer-out",
  "debt-payment",
  "savings",
  "tax",
  "refund",
  "adjustment",
  "opening",
];

export function LedgerFiltersPanel({
  accounts,
  account,
  setAccount,
  confirmFilter,
  setConfirmFilter,
  types,
  onToggleType,
  search,
  setSearch,
  from,
  setFrom,
  to,
  setTo,
  view,
  columns,
  setColumns,
  onReset,
  onExportCsv,
  onExportPdf,
  canExport,
}: {
  accounts: Account[];
  account: string;
  setAccount: (v: string) => void;
  confirmFilter: ConfirmFilter;
  setConfirmFilter: (v: ConfirmFilter) => void;
  types: LedgerType[];
  onToggleType: (t: LedgerType) => void;
  search: string;
  setSearch: (v: string) => void;
  from: string;
  setFrom: (v: string) => void;
  to: string;
  setTo: (v: string) => void;
  view: ViewMode;
  columns: ColumnToggles;
  setColumns: (updater: (c: ColumnToggles) => ColumnToggles) => void;
  onReset: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  canExport: boolean;
}) {
  return (
    <SectionCard
      title="Filters"
      action={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onReset}>
            Reset
          </Button>
          <Button variant="outline" size="sm" onClick={onExportCsv} disabled={!canExport}>
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button size="sm" onClick={onExportPdf} disabled={!canExport}>
            <FileText className="h-4 w-4" /> PDF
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
              {accounts.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Confirmation</label>
          <Select
            value={confirmFilter}
            onValueChange={(v) => setConfirmFilter(v as ConfirmFilter)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All entries</SelectItem>
              <SelectItem value="confirmed">Confirmed only</SelectItem>
              <SelectItem value="unconfirmed">Unconfirmed only</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Type</label>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="w-full justify-start">
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                {types.length ? `${types.length} selected` : "All types"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel>Transaction types</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {TYPE_OPTIONS.map((t) => (
                <DropdownMenuItem
                  key={t}
                  className="cursor-pointer gap-2 capitalize"
                  onClick={(e) => {
                    e.preventDefault();
                    onToggleType(t);
                  }}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      types.includes(t)
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border"
                    }`}
                  >
                    {types.includes(t) && <Check className="h-3 w-3" />}
                  </span>
                  {ledgerTypeLabel(t)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">Search</label>
          <Input
            placeholder="Description, category…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      </div>

      {view === "detail" && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-xs font-medium text-muted-foreground">Columns:</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 gap-1">
                <Columns3 className="h-3.5 w-3.5" /> Show / hide
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48" align="start">
              <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {(Object.keys(DEFAULT_COLUMNS) as (keyof ColumnToggles)[]).map((k) => (
                <DropdownMenuItem
                  key={k}
                  className="cursor-pointer gap-2 capitalize"
                  onClick={(e) => {
                    e.preventDefault();
                    setColumns((c) => ({ ...c, [k]: !c[k] }));
                  }}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      columns[k]
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border"
                    }`}
                  >
                    {columns[k] && <Check className="h-3 w-3" />}
                  </span>
                  {k === "in"
                    ? "In"
                    : k === "out"
                      ? "Out"
                      : k === "balance"
                        ? "Running balance"
                        : k === "projected"
                          ? "Projected balance"
                          : k === "actual"
                            ? "Actual balance + diff"
                            : k}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="ml-auto text-xs text-muted-foreground">
            Click a column header to sort
          </span>
        </div>
      )}
    </SectionCard>
  );
}
