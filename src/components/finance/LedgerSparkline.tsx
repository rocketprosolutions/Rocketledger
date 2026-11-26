// A tiny dependency-free sparkline for the ledger balance trend.
// Renders an inline SVG polyline scaled to fit the given width/height.
import { useMemo } from "react";

export function LedgerSparkline({
  values,
  width = 120,
  height = 32,
  positive = true,
}: {
  values: number[];
  width?: number;
  height?: number;
  positive?: boolean;
}) {
  const { path, area, lastPt } = useMemo(() => {
    if (values.length < 2) return { path: "", area: "", lastPt: null as [number, number] | null };
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const span = hi - lo || 1;
    const pad = 2;
    const w = width - pad * 2;
    const h = height - pad * 2;
    const pts: [number, number][] = values.map((v, i) => {
      const x = pad + (i / (values.length - 1)) * w;
      const y = pad + h - ((v - lo) / span) * h;
      return [x, y];
    });
    const line = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
      .join(" ");
    const last = pts[pts.length - 1];
    const first = pts[0];
    const areaPath =
      last && first
        ? `${line} L${last[0].toFixed(1)},${(height - pad).toFixed(1)} L${first[0].toFixed(1)},${(height - pad).toFixed(1)} Z`
        : "";
    return { path: line, area: areaPath, lastPt: last ?? null };
  }, [values, width, height]);

  const stroke = positive ? "var(--color-success)" : "var(--color-destructive)";
  const fill = positive ? "var(--color-success)" : "var(--color-destructive)";

  if (values.length < 2) {
    return (
      <svg width={width} height={height} className="opacity-40" aria-hidden>
        <line
          x1="2"
          y1={height / 2}
          x2={width - 2}
          y2={height / 2}
          stroke="var(--color-muted-foreground)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      </svg>
    );
  }

  return (
    <svg width={width} height={height} className="overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={`rl-spark-${positive ? "up" : "down"}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} stopOpacity="0.28" />
          <stop offset="100%" stopColor={fill} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#rl-spark-${positive ? "up" : "down"})`} />
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {lastPt && <circle cx={lastPt[0]} cy={lastPt[1]} r="2" fill={stroke} />}
    </svg>
  );
}
