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
    <Card
      className={cn("h-full p-3.5 transition-colors hover:border-primary/30 sm:p-4", className)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-[11px]">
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
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground sm:h-9 sm:w-9">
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
  description,
  action,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex h-full flex-col p-3.5 sm:p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-2 sm:mb-4">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-semibold text-foreground">{title}</h3>
          {description && (
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </Card>
  );
}

/**
 * A labelled band on a page. Dashboard sections use it to turn a wall of cards
 * into a readable hierarchy: one heading, one optional sentence, then the
 * widgets that belong together.
 */
export function SectionHeading({
  title,
  description,
  action,
  className,
}: {
  title: string;
  // `| undefined` is required: callers forward an optional prop straight
  // through (`description={description}`), which `exactOptionalPropertyTypes`
  // rejects unless the target explicitly allows undefined.
  description?: string | undefined;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex flex-wrap items-end justify-between gap-2", className)}>
      <div className="min-w-0">
        <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs leading-snug text-muted-foreground/80">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
