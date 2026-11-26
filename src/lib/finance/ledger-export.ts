// Ledger export helpers — CSV + PDF. Extracted from the ledger route so the
// route module stays lean. Both run client-side (called from button clicks).
import { money, todayISO } from "./money";
import { ledgerTypeLabel, type LedgerEntry, type LedgerSummary } from "./ledger";
import { exportLedgerPdf } from "./pdf-export";

export function ledgerToCsv(sorted: LedgerEntry[]): string {
  const rows = [
    [
      "Date",
      "Type",
      "Description",
      "Category",
      "Account",
      "In",
      "Out",
      "Confirmed",
      "Running Balance",
    ],
    ...sorted.map((e) => [
      e.date,
      ledgerTypeLabel(e.type),
      e.description,
      e.category,
      e.accountName ?? "",
      e.delta > 0 ? (e.delta / 100).toFixed(2) : "",
      e.delta < 0 ? (-e.delta / 100).toFixed(2) : "",
      e.confirmed ? "Yes" : "No",
      e.netRunningBalance !== null && e.netRunningBalance !== undefined
        ? (e.netRunningBalance / 100).toFixed(2)
        : "",
    ]),
  ];
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function downloadLedgerCsv(sorted: LedgerEntry[]) {
  const csv = ledgerToCsv(sorted);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ledger-${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadLedgerPdf(
  sorted: LedgerEntry[],
  summary: LedgerSummary,
  runningBalance: number,
  projectedBalance: number,
) {
  exportLedgerPdf({
    confirmedBalance: runningBalance,
    projectedBalance,
    totalIn: summary.totalIn,
    totalOut: summary.totalOut,
    net: summary.net,
    rows: sorted.map((e) => ({
      date: e.date,
      type: ledgerTypeLabel(e.type),
      description: e.description,
      account: e.accountName ?? "",
      in: e.delta > 0 ? e.delta : 0,
      out: e.delta < 0 ? -e.delta : 0,
      confirmed: !!e.confirmed,
      running:
        e.netRunningBalance !== null && e.netRunningBalance !== undefined
          ? e.netRunningBalance
          : null,
    })),
  });
}

void money;
