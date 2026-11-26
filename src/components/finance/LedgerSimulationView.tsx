// LedgerSimulationView — a "what-if" sandbox for the ledger. The user can
// toggle confirmations on a *copy* of the entries and watch how the running
// balance and flow totals would change, without touching their real state.
//
// Controls:
//   - Confirm all / Unconfirm all / Confirm up to a date / Reset to actual
//   - Per-row toggle (click the row's simulate checkbox)
//
// The simulated running balance is recomputed from scratch using the same
// rules as `withRunningBalances`: opening balances always count, only
// simulated-confirmed + settled entries move the net balance, and the
// projected balance includes every entry as if confirmed.
import { useMemo, useState } from "react";
import { FlaskConical, RotateCcw, CheckCheck, X, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/finance/widgets";
import { money, shortDate, todayISO } from "@/lib/finance/money";
import { ledgerTypeLabel, type LedgerEntry } from "@/lib/finance/ledger";
import { TYPE_BADGE } from "@/components/finance/LedgerShared";

/** Intended delta for an entry as if it were confirmed/settled. Mirrors the
 *  private `projectedDelta` in ledger.ts so the simulation stays consistent.
 *  Scheduled entries (expected income / unpaid bills) carry delta: 0 in the
 *  ledger; their intended effect once confirmed is ±amount based on type. */
function intendedDelta(e: LedgerEntry): number {
  if (e.delta !== 0) return e.delta;
  if (e.type === "income") return e.amount;
  if (e.type === "bill") return -e.amount;
  return 0;
}

interface SimRow {
  entry: LedgerEntry;
  simConfirmed: boolean;
  simRunning: number;
  simProjected: number;
}

/** Sort into chronological order (opening balances first) so the running
 *  balance replays correctly regardless of the display sort the route uses. */
function chronological(entries: LedgerEntry[]): LedgerEntry[] {
  return [...entries].sort((a, b) => {
    if (a.type === "opening" && b.type !== "opening") return -1;
    if (b.type === "opening" && a.type !== "opening") return 1;
    return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
}

/** Recompute simulated running + projected balances from the entry list and a
 *  simulated confirmed set, in chronological order. Confirming a scheduled
 *  row applies its intended delta (income +amount, bill −amount) so the
 *  balance actually moves when you toggle it. */
function computeSimRows(entries: LedgerEntry[], simConfirmed: Set<string>): SimRow[] {
  const rows: SimRow[] = [];
  let net = 0;
  let projected = 0;
  for (const e of chronological(entries)) {
    const confirmed = e.id.startsWith("opening-") || simConfirmed.has(e.id);
    if (confirmed && e.type === "opening") {
      net += e.delta;
    } else if (confirmed && e.type !== "adjustment") {
      net += intendedDelta(e);
    }
    if (e.type !== "adjustment") projected += intendedDelta(e);
    rows.push({ entry: e, simConfirmed: confirmed, simRunning: net, simProjected: projected });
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
    if (!r.simConfirmed) continue;
    const d = intendedDelta(e);
    if (d > 0) totalIn += d;
    else if (d < 0) totalOut += -d;
  }
  return { totalIn, totalOut, net: totalIn - totalOut };
}

export function LedgerSimulationView({
  entries,
  actualConfirmedBalance,
  actualProjectedBalance,
}: {
  entries: LedgerEntry[];
  actualConfirmedBalance: number;
  actualProjectedBalance: number;
}) {
  // Seed the simulated confirmed set from the real confirmed state.
  const initialConfirmed = useMemo(
    () => new Set(entries.filter((e) => e.confirmed).map((e) => e.id)),
    // Only seed once on mount / when the entry set identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries],
  );
  const [simConfirmed, setSimConfirmed] = useState<Set<string>>(initialConfirmed);
  const [upToDate, setUpToDate] = useState<string>(todayISO());

  const rows = useMemo(() => computeSimRows(entries, simConfirmed), [entries, simConfirmed]);
  const flows = useMemo(() => flowTotals(rows), [rows]);

  const simBalance = rows.length ? rows[rows.length - 1]!.simRunning : 0;
  const simProjected = rows.length ? rows[rows.length - 1]!.simProjected : 0;
  const delta = simBalance - actualConfirmedBalance;

  const toggle = (id: string) =>
    setSimConfirmed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const confirmAll = () => setSimConfirmed(new Set(entries.map((e) => e.id)));
  const unconfirmAll = () =>
    setSimConfirmed(new Set(entries.filter((e) => e.id.startsWith("opening-")).map((e) => e.id)));
  const reset = () => setSimConfirmed(new Set(initialConfirmed));
  const confirmUpTo = () => {
    const cutoff = upToDate;
    setSimConfirmed(
      new Set(
        entries.filter((e) => e.id.startsWith("opening-") || e.date <= cutoff).map((e) => e.id),
      ),
    );
  };

  const pendingCount = entries.filter((e) => !e.confirmed && !e.id.startsWith("opening-")).length;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
        <div className="flex items-start gap-2">
          <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Simulation mode</span> — toggle
            confirmations to preview how your running balance would change. Nothing is saved until
            you confirm from the main ledger views. {pendingCount} pending transaction
            {pendingCount === 1 ? "" : "s"} to simulate.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="Simulated Balance"
          value={money(simBalance)}
          tone={simBalance >= 0 ? "positive" : "negative"}
          icon={<FlaskConical className="h-5 w-5" />}
          sub={`${simConfirmed.size} of ${entries.length} confirmed`}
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
        <Button size="sm" variant="ghost" onClick={reset}>
          <RotateCcw className="h-4 w-4" /> Reset to actual
        </Button>
      </div>

      <div className="-mx-2 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="ledger-sticky-head">
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="w-10 px-2 py-2">Sim</th>
              <th className="px-2 py-2">Date</th>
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
              const changed = r.simConfirmed !== !!e.confirmed;
              return (
                <tr
                  key={e.id}
                  onClick={() => toggle(e.id)}
                  className={`cursor-pointer border-b border-border/60 last:border-0 transition-colors ${
                    r.simConfirmed ? "bg-primary/5" : "bg-muted/40"
                  } ${changed ? "ring-1 ring-inset ring-warning/40" : ""}`}
                >
                  <td className="px-2 py-2">
                    <input
                      type="checkbox"
                      checked={r.simConfirmed}
                      onChange={() => toggle(e.id)}
                      onClick={(ev) => ev.stopPropagation()}
                      aria-label={`Simulate confirm ${e.description}`}
                      className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
                    />
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">
                    {shortDate(e.date)}
                  </td>
                  <td className="px-2 py-2">
                    <Badge variant="secondary" className={`text-[10px] ${TYPE_BADGE[e.type]}`}>
                      {ledgerTypeLabel(e.type)}
                    </Badge>
                  </td>
                  <td className="px-2 py-2 font-medium text-foreground">{e.description}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-success">
                    {(() => {
                      const d = r.simConfirmed ? intendedDelta(e) : e.delta;
                      return d > 0 ? money(d) : "";
                    })()}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-destructive">
                    {(() => {
                      const d = r.simConfirmed ? intendedDelta(e) : e.delta;
                      return d < 0
                        ? money(-d)
                        : !r.simConfirmed && e.settled === false
                          ? money(e.amount)
                          : "";
                    })()}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right font-medium tabular-nums text-foreground">
                    {money(r.simRunning)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-muted-foreground">
                    {e.netRunningBalance !== null && e.netRunningBalance !== undefined
                      ? money(e.netRunningBalance)
                      : "—"}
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
