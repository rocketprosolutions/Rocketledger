// DebtPayoffComparison — side-by-side Snowball vs. Avalanche comparison.
// Runs simulatePayoff for both strategies at the same extra-payment level and
// shows total interest, payoff time, and interest saved vs. minimums-only,
// with a per-debt payoff order list for the winning strategy.
import { useMemo, useState } from "react";
import { Snowflake, Flame, Trophy } from "lucide-react";
import type { FinanceState } from "@/lib/finance/types";
import { money, shortDate } from "@/lib/finance/money";
import { simulatePayoff, type PayoffResult } from "@/lib/finance/selectors";
import { SectionCard } from "./widgets";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface Props {
  state: FinanceState;
}

function StrategyColumn({
  name,
  icon,
  sim,
  base,
  winner,
}: {
  name: string;
  icon: React.ReactNode;
  sim: PayoffResult;
  base: PayoffResult;
  winner: boolean;
}) {
  const saved = Math.max(0, base.totalInterest - sim.totalInterest);
  const monthsSaved = Math.max(0, base.months - sim.months);
  return (
    <div
      className={cn(
        "rounded-xl border p-4 transition-colors",
        winner ? "border-primary/60 bg-primary/5" : "border-border bg-card",
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
          {icon} {name}
        </div>
        {winner && (
          <Badge className="gap-1 bg-primary text-primary-foreground">
            <Trophy className="h-3 w-3" /> Winner
          </Badge>
        )}
      </div>
      <div className="mt-3 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Payoff time</span>
          <span className="font-semibold tabular-nums">
            {sim.months} mo · {shortDate(sim.payoffDate)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Total interest</span>
          <span className="font-semibold tabular-nums">{money(sim.totalInterest)}</span>
        </div>
        {saved > 0 && (
          <div className="flex justify-between border-t border-border pt-1.5">
            <span className="text-success">vs. minimums</span>
            <span className="font-semibold tabular-nums text-success">
              {money(saved)} · {monthsSaved} mo faster
            </span>
          </div>
        )}
      </div>
      {/* Payoff order */}
      <div className="mt-3 space-y-1">
        <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Payoff order
        </div>
        {sim.perDebt.slice(0, 5).map((d, i) => (
          <div key={d.id} className="flex items-center justify-between text-xs">
            <span className="text-foreground">
              <span className="mr-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-muted text-[10px] font-bold">
                {i + 1}
              </span>
              {d.name}
            </span>
            <span className="tabular-nums text-muted-foreground">{d.months} mo</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DebtPayoffComparison({ state }: Props) {
  const [extra, setExtra] = useState(20000);
  const base = useMemo(() => simulatePayoff(state, 0, "avalanche"), [state]);
  const snowball = useMemo(() => simulatePayoff(state, extra, "snowball"), [state, extra]);
  const avalanche = useMemo(() => simulatePayoff(state, extra, "avalanche"), [state, extra]);

  if (state.debts.length === 0) return null;

  const avalancheWins =
    avalanche.totalInterest < snowball.totalInterest ||
    (avalanche.totalInterest === snowball.totalInterest && avalanche.months <= snowball.months);

  return (
    <SectionCard
      title="Strategy Comparison — Snowball vs. Avalanche"
      action={
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Extra/mo</Label>
          <Input
            type="number"
            step="25"
            className="h-8 w-24 text-xs"
            value={extra / 100}
            onChange={(e) =>
              setExtra(Math.max(0, Math.round((parseFloat(e.target.value) || 0) * 100)))
            }
          />
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <StrategyColumn
          name="Snowball"
          icon={<Snowflake className="h-4 w-4 text-info" />}
          sim={snowball}
          base={base}
          winner={!avalancheWins}
        />
        <StrategyColumn
          name="Avalanche"
          icon={<Flame className="h-4 w-4 text-destructive" />}
          sim={avalanche}
          base={base}
          winner={avalancheWins}
        />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Snowball pays smallest balances first (quick wins); Avalanche pays highest APR first (least
        interest). Both apply the same extra payment — pick the one you'll stick with.
      </p>
    </SectionCard>
  );
}
