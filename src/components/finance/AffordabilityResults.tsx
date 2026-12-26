// Verdict + metrics panel for the "Can I Afford It?" simulator.
//
// Presentational only: every number comes from the deterministic engine in
// `@/lib/finance/affordability`, so this panel can never invent a figure.

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  TrendingDown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { money } from "@/lib/finance/money";
import { AFFORDABILITY_LABEL, type AffordabilityResult } from "@/lib/finance/affordability";
import { AffordabilityChart } from "@/components/finance/AffordabilityChart";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<
  AffordabilityResult["status"],
  { wrap: string; text: string; icon: typeof CheckCircle2 }
> = {
  affordable: {
    wrap: "border-success/40 bg-success/10",
    text: "text-success",
    icon: CheckCircle2,
  },
  caution: {
    wrap: "border-warning/40 bg-warning/10",
    text: "text-warning",
    icon: AlertTriangle,
  },
  "not-recommended": {
    wrap: "border-destructive/40 bg-destructive/10",
    text: "text-destructive",
    icon: ShieldAlert,
  },
  "insufficient-info": {
    wrap: "border-border bg-muted/40",
    text: "text-muted-foreground",
    icon: HelpCircle,
  },
};

function Metric({
  label,
  value,
  tone = "default",
  sub,
}: {
  label: string;
  value: string;
  tone?: "default" | "positive" | "negative" | "warning" | undefined;
  sub?: string | undefined;
}) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2">
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 text-sm font-semibold tabular-nums",
          tone === "positive" && "text-success",
          tone === "negative" && "text-destructive",
          tone === "warning" && "text-warning",
          tone === "default" && "text-foreground",
        )}
      >
        {value}
      </div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function AffordabilityResults({ result }: { result: AffordabilityResult }) {
  const style = STATUS_STYLES[result.status];
  const Icon = style.icon;

  return (
    <div className="space-y-4">
      <div className={cn("rounded-lg border px-4 py-3", style.wrap)}>
        <div className="flex items-start gap-2">
          <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", style.text)} />
          <div className="min-w-0">
            <div className={cn("text-sm font-semibold", style.text)}>
              {AFFORDABILITY_LABEL[result.status]}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {result.explanation}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Metric
          label="Balance before"
          value={money(result.balanceBeforePurchase)}
          sub={result.purchaseDate}
        />
        <Metric
          label="Balance after"
          value={money(result.balanceAfterPurchase)}
          tone={result.balanceAfterPurchase < 0 ? "negative" : "default"}
        />
        <Metric
          label="Lowest projected"
          value={money(result.lowestAfter)}
          tone={
            result.lowestAfter < 0
              ? "negative"
              : result.lowestAfter < result.minReserve
                ? "warning"
                : "positive"
          }
          sub={result.lowestAfterDate ?? undefined}
        />
        <Metric
          label="Ending projected"
          value={money(result.endingAfter)}
          tone={result.endingAfter < 0 ? "negative" : "default"}
          sub={`vs ${money(result.endingBefore)} without`}
        />
        <Metric label="Max safe purchase" value={money(result.maxSafeAmount)} tone="positive" />
        <Metric
          label="Days below reserve"
          value={String(result.daysBelowReserve)}
          tone={result.daysBelowReserve > 0 ? "warning" : "positive"}
          sub={`Reserve ${money(result.minReserve)}`}
        />
        <Metric
          label="Overdraft days"
          value={String(result.overdraftDates.length)}
          tone={result.overdraftDates.length ? "negative" : "positive"}
        />
        <Metric
          label="Lowest without purchase"
          value={money(result.lowestBefore)}
          sub={result.lowestBeforeDate ?? undefined}
        />
      </div>

      {result.dependsOnExpectedIncome && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-warning">
          <TrendingDown className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            This verdict relies on expected income arriving on time. Without it the balance falls to{" "}
            {money(result.conservativeLowest)}.
          </span>
        </div>
      )}

      <div className="rounded-lg border border-border p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <CalendarClock className="h-3.5 w-3.5" /> Projected cash flow — next {result.horizonDays}{" "}
          days
        </div>
        <AffordabilityChart
          series={result.series}
          minReserve={result.minReserve}
          purchaseDate={result.purchaseDate}
        />
      </div>

      {result.affectedObligations.length > 0 && (
        <div className="rounded-lg border border-border p-3">
          <div className="mb-2 text-xs font-medium text-muted-foreground">
            Obligations this purchase squeezes
          </div>
          <ul className="space-y-1.5">
            {result.affectedObligations.slice(0, 6).map((o, i) => (
              <li key={`${o.date}-${o.label}-${i}`} className="flex items-center gap-2 text-xs">
                <ArrowDownRight className="h-3.5 w-3.5 shrink-0 text-destructive" />
                <span className="min-w-0 flex-1 truncate text-foreground">{o.label}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{o.date}</span>
                <Badge variant="secondary" className="shrink-0 text-[10px] text-destructive">
                  {money(o.shortfall)} short
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(result.status === "caution" || result.status === "not-recommended") && (
        <div className="rounded-lg border border-border p-3">
          <div className="mb-2 text-xs font-medium text-muted-foreground">Better alternatives</div>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li className="flex items-start gap-2">
              <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              <span>
                Spend up to{" "}
                <span className="font-medium text-foreground">{money(result.maxSafeAmount)}</span>{" "}
                and stay above your reserve.
              </span>
            </li>
            {result.additionalFundsNeeded > 0 && (
              <li className="flex items-start gap-2">
                <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                <span>
                  You need{" "}
                  <span className="font-medium text-foreground">
                    {money(result.additionalFundsNeeded)}
                  </span>{" "}
                  more headroom for the full amount.
                </span>
              </li>
            )}
            <li className="flex items-start gap-2">
              <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                {result.earliestAffordableDate
                  ? `Waiting until ${result.earliestAffordableDate} (${result.waitingDays} day${
                      result.waitingDays === 1 ? "" : "s"
                    }) makes the full amount affordable.`
                  : `No date in the next ${result.horizonDays} days makes the full amount affordable.`}
              </span>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
