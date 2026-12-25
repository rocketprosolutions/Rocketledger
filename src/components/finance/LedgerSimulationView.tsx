// LedgerSimulationView — a "what-if" sandbox for the ledger. The user can
// toggle confirmations and edit dates on a *copy* of the ledger state and
// watch how the running balance and flow totals would change, without
// touching their real state.
//
// The simulation operates EXACTLY like the official ledger: it rebuilds the
// ledger from a simulated FinanceState using the same `buildLedger` +
// `withRunningBalances` pipeline, applies the same `applyConfirm`/
// `applyUnconfirm` side effects (marking income received, bills paid), and
// overrides source-record dates so the rebuild reflects the user's edits —
// so simulated balances, flow totals, and row deltas always match what the
// official ledger would show if the user actually confirmed those rows on
// those dates.
//
// Controls:
//   - Confirm all / Unconfirm all / Confirm up to a date / Reset to actual
//   - Per-row confirm toggle (click the row's simulate checkbox)
//   - Per-row date edit (click the date cell — opening/adjustment rows excluded)
import { useEffect, useMemo, useState } from "react";
import {
  FlaskConical,
  RotateCcw,
  CheckCheck,
  X,
  CalendarDays,
  CalendarClock,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/finance/widgets";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import {
  buildLedger,
  withRunningBalances,
  withDisplayBalance,
  countsTowardBalance,
  projectedDelta,
  ledgerTypeLabel,
  type LedgerEntry,
} from "@/lib/finance/ledger";
import { applyConfirm, applyUnconfirm } from "@/lib/finance/ledger-confirm";
import { TYPE_BADGE } from "@/components/finance/LedgerShared";
import type { FinanceState } from "@/lib/finance/types";

interface SimRow {
  entry: LedgerEntry;
  simConfirmed: boolean;
  simRunning: number;
  simProjected: number;
}

/** Apply user-overridden dates to the source records so the simulated
 *  ledger rebuilds with the new dates (affecting sort order, running
 *  balances, and flow totals). Each ledger entry id maps to the underlying
 *  record's date field, so editing a row's date moves the whole entry. */
function applySimDates(state: FinanceState, simDates: Map<string, string>): FinanceState {
  let next = state;
  for (const [entryId, date] of simDates) {
    if (!date) continue;
    if (entryId.startsWith("income-")) {
      const id = entryId.slice("income-".length);
      next = {
        ...next,
        income: next.income.map((i) => (i.id === id ? { ...i, expectedDate: date } : i)),
      };
    } else if (entryId.startsWith("bill-")) {
      const id = entryId.slice("bill-".length);
      next = { ...next, bills: next.bills.map((b) => (b.id === id ? { ...b, dueDate: date } : b)) };
    } else if (entryId.startsWith("expense-")) {
      const id = entryId.slice("expense-".length);
      next = {
        ...next,
        expenses: next.expenses.map((ex) => (ex.id === id ? { ...ex, date } : ex)),
      };
    } else if (entryId.startsWith("transfer-out-")) {
      const id = entryId.slice("transfer-out-".length);
      next = { ...next, transfers: next.transfers.map((t) => (t.id === id ? { ...t, date } : t)) };
    } else if (entryId.startsWith("transfer-in-")) {
      const id = entryId.slice("transfer-in-".length);
      next = { ...next, transfers: next.transfers.map((t) => (t.id === id ? { ...t, date } : t)) };
    } else if (entryId.startsWith("debt-")) {
      const id = entryId.slice("debt-".length);
      next = {
        ...next,
        debtPayments: next.debtPayments.map((p) => (p.id === id ? { ...p, date } : p)),
      };
    } else if (entryId.startsWith("savings-")) {
      const id = entryId.slice("savings-".length);
      next = {
        ...next,
        savingsContributions: next.savingsContributions.map((c) =>
          c.id === id ? { ...c, date } : c,
        ),
      };
    } else if (entryId.startsWith("tax-")) {
      const id = entryId.slice("tax-".length);
      next = {
        ...next,
        taxPayments: next.taxPayments.map((t) => (t.id === id ? { ...t, date } : t)),
      };
    } else if (entryId.startsWith("refund-")) {
      const id = entryId.slice("refund-".length);
      next = { ...next, refunds: next.refunds.map((r) => (r.id === id ? { ...r, date } : r)) };
    }
  }
  return next;
}

/** Build a simulated state by applying the same confirm/unconfirm side
 *  effects the official ledger uses, then rebuild the ledger from that
 *  state so the simulation stays perfectly in sync with the real ledger.
 *  Date overrides are applied first so the rebuild reflects the user's
 *  edits.
 *
 *  A row's SETTLEMENT — not the stored confirmation id list — is what moves
 *  the running balance (see `countsTowardBalance`), so each row's real
 *  settled state is compared against the checkbox: ticked-but-unsettled rows
 *  get confirmed (bill paid / income received) and unticked-but-settled rows
 *  get unconfirmed, which reverts them. */
function buildSimEntries(
  state: FinanceState,
  simConfirmed: Set<string>,
  simDates: Map<string, string>,
  realEntries: LedgerEntry[],
): LedgerEntry[] {
  let simState: FinanceState = { ...state, confirmedLedgerIds: [...simConfirmed] };
  simState = applySimDates(simState, simDates);

  for (const e of realEntries) {
    const want = e.id.startsWith("opening-") || simConfirmed.has(e.id);
    const settled = e.settled !== false;
    if (want && !settled) simState = applyConfirm(simState, e.id);
    else if (!want && settled) simState = applyUnconfirm(simState, e.id);
  }

  return withRunningBalances(simState, buildLedger(simState));
}

/** Sort exactly like the official ledger table: opening balances first, then
 *  rows whose money has moved (settled), then pending rows — each tier
 *  ordered by date. Mirrors `sortEntries` in LedgerViews so the simulation
 *  displays in the same order the user sees in the real ledger. */
function displayOrder(entries: LedgerEntry[]): LedgerEntry[] {
  const tier = (e: LedgerEntry) => (e.type === "opening" ? 0 : countsTowardBalance(e) ? 1 : 2);
  return [...entries].sort((a, b) => {
    const ta = tier(a);
    const tb = tier(b);
    if (ta !== tb) return ta - tb;
    return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
}

/** Recompute the simulated rows with per-row running + projected balances,
 *  accumulated in the exact order the table renders (top-to-bottom).
 *
 *  The running balance advances for every row whose money has actually moved
 *  — the same rule the real ledger uses (`countsTowardBalance`). Ticking a row
 *  in the sim marks the bill paid / income received, which is what settles it,
 *  so the column still responds to the checkboxes. */
function computeSimRows(entries: LedgerEntry[], simConfirmed: Set<string>): SimRow[] {
  const rows: SimRow[] = [];
  let net = 0;
  let projected = 0;
  for (const e of displayOrder(entries)) {
    const confirmed = e.id.startsWith("opening-") || simConfirmed.has(e.id);
    if (countsTowardBalance(e)) net += e.delta;
    projected += projectedDelta(e);
    rows.push({
      entry: e,
      simConfirmed: confirmed,
      simRunning: net,
      simProjected: projected,
    });
  }
  return rows;
}

function flowTotals(rows: SimRow[]) {
  let totalIn = 0;
  let totalOut = 0;
  for (const r of rows) {
    const e = r.entry;
    if (e.type === "opening" || e.type === "adjustment") continue;
    if (e.type === "transfer-in" || e.type === "transfer-out") continue;
    // Every settled row counts, matching the running balance — otherwise the
    // simulated net movement would read $0 whenever nothing was ticked.
    if (e.settled === false) continue;
    if (e.delta > 0) totalIn += e.delta;
    else if (e.delta < 0) totalOut += -e.delta;
  }
  return { totalIn, totalOut, net: totalIn - totalOut };
}

export function LedgerSimulationView({
  state,
  actualConfirmedBalance,
  actualProjectedBalance,
  onApply,
}: {
  state: FinanceState;
  actualConfirmedBalance: number;
  actualProjectedBalance: number;
  onApply?: (confirmedIds: string[]) => void;
}) {
  // The real entries (with running balances) — used to seed the simulated
  // confirmed set and to know the full id list.
  const realEntries = useMemo(() => withRunningBalances(state, buildLedger(state)), [state]);

  // Map of original (actual) dates by entry id — used to detect
  // modifications and to revert a date back to its actual value.
  const originalDates = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of realEntries) m.set(e.id, e.date);
    return m;
  }, [realEntries]);

  // Which rows have actually settled in the REAL ledger — the baseline the
  // simulation's checkboxes are compared against.
  const realConfirmed = useMemo(
    () => new Set(realEntries.filter((e) => e.settled !== false).map((e) => e.id)),
    [realEntries],
  );

  // The real ledger's running balance per entry, replayed in the same display
  // order the simulation table uses, so the "Actual" column is a true
  // side-by-side comparison.
  const realDisplayById = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of withDisplayBalance(displayOrder(realEntries))) {
      if (e.displayBalance !== null && e.displayBalance !== undefined) {
        m.set(e.id, e.displayBalance);
      }
    }
    return m;
  }, [realEntries]);

  // Seed the simulated confirmed set from the REAL ledger's settled rows, so
  // the simulation opens as an exact mirror of the live ledger.
  const initialConfirmed = useMemo(
    () =>
      new Set(
        realEntries
          .filter((e) => e.id.startsWith("opening-") || e.settled !== false)
          .map((e) => e.id),
      ),
    [realEntries],
  );
  const [simConfirmed, setSimConfirmed] = useState<Set<string>>(initialConfirmed);
  const [simDates, setSimDates] = useState<Map<string, string>>(new Map());
  const [upToDate, setUpToDate] = useState<string>(todayISO());

  // Persist the SIMULATION-only state to localStorage so the user's sim
  // checks/unchecks survive a page refresh WITHOUT touching the real
  // ledger. Only "Apply to ledger" writes to the real FinanceState.
  const SIM_KEY = "rocketledger-sim-ledger";
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SIM_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { ids: string[]; dates: Record<string, string> };
      if (saved.ids?.length) setSimConfirmed(new Set(saved.ids));
      if (saved.dates && Object.keys(saved.dates).length)
        setSimDates(new Map(Object.entries(saved.dates)));
    } catch {
      // ignore malformed storage
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      const payload = JSON.stringify({
        ids: [...simConfirmed],
        dates: Object.fromEntries(simDates),
      });
      localStorage.setItem(SIM_KEY, payload);
    } catch {
      // ignore quota errors
    }
  }, [simConfirmed, simDates]);

  const simEntries = useMemo(
    () => buildSimEntries(state, simConfirmed, simDates, realEntries),
    [state, simConfirmed, simDates, realEntries],
  );
  const rows = useMemo(() => computeSimRows(simEntries, simConfirmed), [simEntries, simConfirmed]);
  const flows = useMemo(() => flowTotals(rows), [rows]);

  // The simulated running balance is the last row's displayed balance, so the
  // card and the "Sim. Balance" column can never disagree.
  const simBalance = rows.length ? (rows[rows.length - 1]?.simRunning ?? 0) : 0;
  const simProjected = rows.length ? (rows[rows.length - 1]?.simProjected ?? 0) : 0;
  const delta = simBalance - actualConfirmedBalance;

  // The simulation is a SANDBOX — toggling rows only mutates the local
  // simulated state. Nothing is committed to the real ledger until the user
  // explicitly clicks "Apply to ledger".

  const toggle = (id: string) => {
    setSimConfirmed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  /** Override a row's date in the simulation. Clearing the input (or
   *  matching the original date) reverts the row to its actual date. */
  const setSimDate = (id: string, date: string) =>
    setSimDates((prev) => {
      const next = new Map(prev);
      if (!date || date === (originalDates.get(id) ?? "")) next.delete(id);
      else next.set(id, date);
      return next;
    });

  const confirmAll = () => setSimConfirmed(new Set(simEntries.map((e) => e.id)));
  const unconfirmAll = () =>
    setSimConfirmed(
      new Set(simEntries.filter((e) => e.id.startsWith("opening-")).map((e) => e.id)),
    );
  const reset = () => {
    // Rebuild the simulated confirmed set directly from the CURRENT live
    // ledger's settled rows (not a stale snapshot) and clear all date
    // overrides + the persisted sim state, so the sim mirrors the real
    // ledger exactly.
    setSimConfirmed(
      new Set(
        realEntries
          .filter((e) => e.id.startsWith("opening-") || e.settled !== false)
          .map((e) => e.id),
      ),
    );
    setSimDates(new Map());
    try {
      localStorage.removeItem(SIM_KEY);
    } catch {
      // ignore
    }
  };
  const confirmUpTo = () => {
    const cutoff = upToDate;
    setSimConfirmed(
      new Set(
        simEntries.filter((e) => e.id.startsWith("opening-") || e.date <= cutoff).map((e) => e.id),
      ),
    );
  };

  const pendingCount = simEntries.filter((e) => e.settled === false).length;
  const editedDateCount = simDates.size;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
        <div className="flex items-start gap-2">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Simulation mode</span> — toggle
            confirmations and edit dates to preview how your running balance would change. This is a
            sandbox — nothing is saved until you click{" "}
            <span className="font-medium text-foreground">Apply to ledger</span>. {pendingCount}{" "}
            pending transaction{pendingCount === 1 ? "" : "s"} to simulate
            {editedDateCount > 0
              ? ` · ${editedDateCount} date${editedDateCount === 1 ? "" : "s"} edited`
              : ""}
            .
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="Simulated Balance"
          value={money(simBalance)}
          tone={simBalance >= 0 ? "positive" : "negative"}
          icon={<FlaskConical className="h-5 w-5" />}
          sub={`${simConfirmed.size} of ${simEntries.length} confirmed`}
        />
        <StatCard
          label="Actual Balance"
          value={money(actualConfirmedBalance)}
          tone={actualConfirmedBalance >= 0 ? "positive" : "negative"}
          icon={<RotateCcw className="h-5 w-5" />}
          sub="Current confirmed state"
        />
        <StatCard
          label="Difference"
          value={`${delta >= 0 ? "+" : ""}${money(delta)}`}
          tone={delta >= 0 ? "positive" : "negative"}
          icon={<CalendarDays className="h-5 w-5" />}
          sub="Simulated − actual"
        />
        <StatCard
          label="Sim. Projected"
          value={money(simProjected)}
          tone={simProjected >= 0 ? "positive" : "negative"}
          icon={<CalendarDays className="h-5 w-5" />}
          sub="If all pending clear"
        />
        <StatCard
          label="Sim. Net Movement"
          value={money(flows.net)}
          tone={flows.net >= 0 ? "positive" : "negative"}
          icon={<FlaskConical className="h-5 w-5" />}
          sub={`${money(flows.totalIn)} in / ${money(flows.totalOut)} out`}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3">
        <Button size="sm" onClick={confirmAll}>
          <CheckCheck className="h-4 w-4" /> Confirm all
        </Button>
        <Button size="sm" variant="outline" onClick={unconfirmAll}>
          <X className="h-4 w-4" /> Unconfirm all
        </Button>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={confirmUpTo}>
            <CalendarDays className="h-4 w-4" /> Confirm up to
          </Button>
          <Input
            type="date"
            value={upToDate}
            onChange={(e) => setUpToDate(e.target.value)}
            className="h-8 w-[150px]"
          />
        </div>
        <div className="flex-1" />
        {onApply && (
          <Button
            size="sm"
            onClick={() => onApply([...simConfirmed])}
            disabled={simConfirmed.size === initialConfirmed.size && simDates.size === 0}
            title="Commit the simulated confirmations to your real ledger"
          >
            <Check className="h-4 w-4" /> Apply to ledger
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={reset}>
          <RotateCcw className="h-4 w-4" /> Reset to actual
        </Button>
      </div>

      <div className="-mx-2 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="ledger-sticky-head">
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="w-10 px-2 py-2">Sim</th>
              <th className="px-2 py-2">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3 w-3" /> Date
                </span>
              </th>
              <th className="px-2 py-2">Type</th>
              <th className="px-2 py-2">Description</th>
              <th className="px-2 py-2 text-right">In</th>
              <th className="px-2 py-2 text-right">Out</th>
              <th className="px-2 py-2 text-right">Sim. Balance</th>
              <th className="px-2 py-2 text-right">Actual</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const e = r.entry;
              // Only bills and income have a settlement the user controls, so
              // only those rows are toggleable in the sandbox.
              const canToggle = e.type === "income" || e.type === "bill";
              const changed =
                !e.id.startsWith("opening-") && r.simConfirmed !== realConfirmed.has(e.id);
              const isDateEdited = simDates.has(e.id);
              const canEditDate = e.type !== "opening" && e.type !== "adjustment";
              const actualBal = realDisplayById.get(e.id);
              return (
                <tr
                  key={e.id}
                  onClick={() => canToggle && toggle(e.id)}
                  className={`border-b border-border/60 last:border-0 transition-colors ${
                    canToggle ? "cursor-pointer" : ""
                  } ${r.simConfirmed ? "bg-primary/5" : "bg-muted/40"} ${
                    changed ? "ring-1 ring-inset ring-warning/40" : ""
                  }`}
                >
                  <td className="px-2 py-2">
                    <input
                      type="checkbox"
                      checked={r.simConfirmed}
                      disabled={!canToggle}
                      onChange={() => toggle(e.id)}
                      onClick={(ev) => ev.stopPropagation()}
                      aria-label={`Simulate confirm ${e.description}`}
                      className={`h-4 w-4 rounded border-border accent-primary ${
                        canToggle ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                      }`}
                    />
                  </td>
                  <td className="whitespace-nowrap px-2 py-2">
                    {canEditDate ? (
                      <input
                        type="date"
                        value={e.date}
                        onChange={(ev) => setSimDate(e.id, ev.target.value)}
                        onClick={(ev) => ev.stopPropagation()}
                        aria-label={`Edit date for ${e.description}`}
                        className={`h-7 w-[128px] rounded border px-1.5 text-xs [color-scheme:dark] focus:outline-none ${
                          isDateEdited
                            ? "border-warning/60 bg-warning/10 text-warning"
                            : "border-border/40 bg-transparent text-muted-foreground hover:border-primary/50 focus:border-primary"
                        }`}
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">{shortDate(e.date)}</span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <Badge variant="secondary" className={`text-[10px] ${TYPE_BADGE[e.type]}`}>
                      {ledgerTypeLabel(e.type)}
                    </Badge>
                  </td>
                  <td className="px-2 py-2 font-medium text-foreground">{e.description}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-success">
                    {e.delta > 0
                      ? money(e.delta)
                      : e.settled === false && e.type === "income"
                        ? money(e.amount)
                        : ""}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-destructive">
                    {e.delta < 0
                      ? money(-e.delta)
                      : e.settled === false && e.type !== "income"
                        ? money(e.amount)
                        : ""}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right font-medium tabular-nums text-foreground">
                    {money(r.simRunning)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-muted-foreground">
                    {actualBal !== undefined ? money(actualBal) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
