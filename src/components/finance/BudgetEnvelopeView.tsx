// Envelope (rollover) view for the monthly budget page.

import { useMemo } from "react";
import { money, monthLabel } from "@/lib/finance/money";
import { envelopeLines, totalRolloverInto } from "@/lib/finance/envelope";
import { EmptyState } from "@/components/finance/widgets";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { FinanceState } from "@/lib/finance/types";

export function BudgetRow({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "positive" | "negative";
}) {
  const c =
    tone === "positive"
      ? "text-success"
      : tone === "negative"
        ? "text-destructive"
        : "text-foreground";
  return (
    <div className="flex items-center justify-between border-b border-border pb-2">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-semibold tabular-nums ${c}`}>{value}</span>
    </div>
  );
}

export function BudgetEnvelopeView({
  state,
  year,
  month,
}: {
  state: FinanceState;
  year: number;
  month: number;
}) {
  const lines = useMemo(() => envelopeLines(state, year, month), [state, year, month]);
  const rolloverTotal = totalRolloverInto(state, year, month);
  const envelopeTotal = lines.reduce((s, l) => s + l.envelope, 0);
  const spentTotal = lines.reduce((s, l) => s + l.spent, 0);
  const remainingTotal = envelopeTotal - spentTotal;

  if (!lines.length) {
    return (
      <EmptyState
        title="No budget to envelope"
        description={`Create a budget for ${monthLabel(year, month)} first — then enable rollover to carry unused funds forward.`}
        action={null}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Total envelope</div>
          <div className="text-lg font-bold tabular-nums text-foreground">
            {money(envelopeTotal)}
          </div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Rollover in</div>
          <div className="text-lg font-bold tabular-nums text-primary">{money(rolloverTotal)}</div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Spent</div>
          <div className="text-lg font-bold tabular-nums text-destructive">{money(spentTotal)}</div>
        </div>
        <div className="rounded-lg border border-border p-3">
          <div className="text-xs text-muted-foreground">Remaining</div>
          <div
            className={`text-lg font-bold tabular-nums ${remainingTotal >= 0 ? "text-success" : "text-destructive"}`}
          >
            {money(remainingTotal)}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {lines.map((l) => (
          <div key={l.categoryId}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">{l.name}</span>
                <Badge variant="outline" className="text-[10px]">
                  {l.group}
                </Badge>
                {l.rollover !== 0 && (
                  <Badge
                    variant="secondary"
                    className={`text-[10px] ${l.rollover > 0 ? "text-success" : "text-destructive"}`}
                  >
                    {l.rollover > 0 ? "+" : ""}
                    {money(l.rollover)} rollover
                  </Badge>
                )}
                {l.over && (
                  <Badge variant="destructive" className="text-[10px]">
                    over
                  </Badge>
                )}
              </div>
              <span className="tabular-nums text-muted-foreground">
                {money(l.spent)} / {money(l.envelope)}
              </span>
            </div>
            <Progress
              value={Math.min(100, l.utilization)}
              className={
                l.over
                  ? "bg-destructive/20 [&>span]:bg-destructive"
                  : l.utilization >= 80
                    ? "bg-warning/20 [&>span]:bg-warning"
                    : ""
              }
            />
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>Budgeted: {money(l.budgeted)}</span>
              <span className={l.remaining >= 0 ? "text-success" : "text-destructive"}>
                {l.remaining >= 0
                  ? `${money(l.remaining)} left`
                  : `${money(Math.abs(l.remaining))} over`}
              </span>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Envelope budgeting rolls unused funds (or overspends) from last month into this month's
        envelope when <strong className="text-foreground">Allow rollover</strong> is on. Edit the
        budget and check the box to enable it.
      </p>
    </div>
  );
}
