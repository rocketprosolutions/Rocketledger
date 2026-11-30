export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

/** Bump this on each shipped release. */
export const APP_VERSION = "2.5.1";

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: "2.5.0",
    date: "2026-11-30",
    title: "RocketLedger v2.5 — Mobile, insights & simulations",
    highlights: [
      "Installable PWA — add RocketLedger to your phone's home screen",
      "Simulation tab — model what-if scenarios in the ledger before you commit",
      "Smart Insights — savings rate, debt health, and data-driven financial coaching",
      "Kids Allowance tracker with Greenlight manual sync & CSV export",
      "Projected balance column — see your future balance if everything confirms",
      "Envelope budgeting with rollover, debt payoff comparison (snowball vs avalanche)",
      "PDF report exports across the Reports and Ledger pages",
      "Family access sharing so a household can see one shared ledger",
    ],
  },
  {
    version: "2.4.0",
    date: "2026-11-22",
    title: "v2.4 — Reconciliation, refunds & advisory insights",
    highlights: [
      "Ledger reconciliation helper to match statements",
      "Refund / reversal transaction type",
      "Inline note & tagging on ledger rows",
      "Days-of-cash-runway indicator on the dashboard",
    ],
  },
];

export function isNewer(a: string, b: string): boolean {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return true;
    if (da < db) return false;
  }
  return false;
}

export function getUnseenNotes(lastSeen: string | null): ReleaseNote[] {
  if (!lastSeen) return RELEASE_NOTES.slice(0, 3);
  return RELEASE_NOTES.filter((r) => isNewer(r.version, lastSeen));
}
