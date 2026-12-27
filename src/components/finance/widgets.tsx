import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/finance/AnimatedNumber";

// Parse a money-formatted string like "$1,234.56" or "-$500.00" or "45%"
// back into a raw number for the animated counter to tween between.
function parseMoney(s: string): number {
  const cleaned = s.replace(/[^0-9.\-]/g, "");
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "positive" | "negative" | "warning" | "info";
  className?: string;
}) {
  const toneClass = {
    default: "text-foreground",
    positive: "text-success",
    negative: "text-destructive",
    warning: "text-warning",
    info: "text-info",
  }[tone];
  return (
    <Card className={cn("p-3.5 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
            {label}
          </p>
          <AnimatedNumber
            value={parseMoney(value)}
            format={() => value}
            className={cn(
              // `truncate` keeps a long figure from sliding underneath the
              // icon in a narrow card (it used to be clipped mid-number).
              "mt-1 block truncate font-display text-lg font-bold tabular-nums sm:mt-1.5 sm:text-2xl",
              toneClass,
            )}
          />
          {sub && (
            <div className="mt-1 truncate text-[11px] text-muted-foreground sm:text-xs">{sub}</div>
          )}
        </div>
        {icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground sm:h-10 sm:w-10">
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </div>
      <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionCard({
  title,
  action,
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("p-3.5 sm:p-5", className)}>
      <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
        <h3 className="font-display text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </Card>
  );
}
