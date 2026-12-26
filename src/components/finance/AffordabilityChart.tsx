// Scenario comparison chart for the "Can I Afford It?" simulator.
//
// Plots the baseline projected balance against the balance with the proposed
// purchase applied, plus the minimum-reserve and zero-balance thresholds, so the
// user can see exactly which day a purchase would hurt. Hovering a date shows
// the transactions that moved the balance that day.

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money } from "@/lib/finance/money";
import type { DailyPoint } from "@/lib/finance/forecast-events";

interface ChartRow {
  date: string;
  label: string;
  baseline: number;
  withPurchase: number;
  inflow: number;
  outflow: number;
  purchase: number;
  notes: string[];
}

function toRows(series: DailyPoint[]): ChartRow[] {
  return series.map((p) => ({
    date: p.date,
    label: p.date.slice(5),
    baseline: p.baseline / 100,
    withPurchase: p.withPurchase / 100,
    inflow: p.inflow / 100,
    outflow: p.outflow / 100,
    purchase: p.purchase / 100,
    notes: p.events.map(
      (e) => `${e.label} ${e.amount < 0 ? "-" : "+"}${money(Math.abs(e.amount))}`,
    ),
  }));
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload: ChartRow }[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-medium text-popover-foreground">{row.date}</div>
      <div className="flex items-center justify-between gap-4 text-muted-foreground">
        <span>Without purchase</span>
        <span className="tabular-nums text-foreground">{money(row.baseline * 100)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 text-muted-foreground">
        <span>With purchase</span>
        <span className="tabular-nums text-foreground">{money(row.withPurchase * 100)}</span>
      </div>
      {row.purchase > 0 && (
        <div className="mt-1 flex items-center justify-between gap-4 text-warning">
          <span>Purchase</span>
          <span className="tabular-nums">-{money(row.purchase * 100)}</span>
        </div>
      )}
      {row.notes.length > 0 && (
        <ul className="mt-1 space-y-0.5 border-t border-border pt-1 text-[11px] text-muted-foreground">
          {row.notes.slice(0, 5).map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AffordabilityChart({
  series,
  minReserve,
  purchaseDate,
}: {
  series: DailyPoint[];
  minReserve: number;
  purchaseDate: string;
}) {
  if (!series.length) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
        Run a simulation to see the projected cash flow.
      </div>
    );
  }
  const rows = toRows(series);
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--color-border)" }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
            tickLine={false}
            axisLine={false}
            width={64}
            tickFormatter={(v: number) => `$${Math.round(v).toLocaleString("en-US")}`}
          />
          <Tooltip content={<ChartTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: 11, color: "var(--color-muted-foreground)" }}
            iconType="line"
          />
          <ReferenceLine
            y={0}
            stroke="var(--color-destructive)"
            strokeDasharray="4 4"
            label={{
              value: "Zero",
              position: "insideBottomRight",
              fontSize: 10,
              fill: "var(--color-destructive)",
            }}
          />
          <ReferenceLine
            y={minReserve / 100}
            stroke="var(--color-warning)"
            strokeDasharray="4 4"
            label={{
              value: "Reserve",
              position: "insideTopRight",
              fontSize: 10,
              fill: "var(--color-warning)",
            }}
          />
          <ReferenceLine
            x={purchaseDate.slice(5)}
            stroke="var(--color-primary)"
            strokeOpacity={0.4}
          />
          <Line
            type="monotone"
            dataKey="baseline"
            name="Without purchase"
            stroke="var(--color-muted-foreground)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="withPurchase"
            name="With purchase"
            stroke="var(--color-primary)"
            strokeWidth={2.5}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
