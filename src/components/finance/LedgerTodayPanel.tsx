// "Where you are today" — a position panel pinned above the ledger table.
//
// The ledger is a long log, so the one question it never answered at a glance
// was "where are we right now?". This splits the log at today: what cleared,
// what is still pending today, what is overdue, and what is coming next —
// all from the same entries the table below renders.
import { useMemo } from "react";
import { AlertTriangle, CalendarDays, CheckCheck, CornerDownRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { money, shortDate } from "@/lib/finance/money";
import { todayPosition } from "@/lib/finance/ledger-today";
import { useFinance } from "@/lib/finance/store";
import { cn } from "@/lib/utils";

function MiniStat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "default" | "positive" | "negative" | "warning";
}) {
  return (
    <div className="rounded-lg border border-border bg-background/60 px-2.5 py-2">
      <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 text-sm font-semibold tabular-nums",
          tone === "positive"
            ? "text-success"
            : tone === "negative"
              ? "text-destructive"
              : tone === "warning"
                ? "text-warning-foreground"
                : "text-foreground",
        )}
      >
        {value}
      </div>
      <div className="mt-0.5 truncate text-[10px] text-muted-foreground">{sub}</div>
    </div>
  );
}

export function LedgerTodayPanel({
  onJumpToToday,
  onShowTodayOnly,
  onConfirmDue,
}: {
  onJumpToToday: () => void;
  onShowTodayOnly: () => void;
  onConfirmDue: (ids: string[]) => void;
}) {
  const { state } = useFinance();
  const pos = useMemo(() => todayPosition(state), [state]);

  if (!pos.hasData) return null;

  const dueIds = [...pos.overdue.map((e) => e.id), ...pos.pendingToday.map((e) => e.id)];
  const plural = (n: number) => (n === 1 ? "" : "s");

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <CalendarDays className="h-4 w-4" />
          </div>
          <span className="truncate text-sm font-semibold text-foreground">
            Where you are today
          </span>
          <Badge variant="secondary" className="shrink-0 text-[10px]">
            {shortDate(pos.today)}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={onJumpToToday}>
            <CornerDownRight className="h-4 w-4" /> Jump to today
          </Button>
          <Button size="sm" variant="outline" onClick={onShowTodayOnly}>
            Today only
          </Button>
          <Button size="sm" onClick={() => onConfirmDue(dueIds)} disabled={!dueIds.length}>
            <CheckCheck className="h-4 w-4" /> Confirm {dueIds.length} due
          </Button>
        </div>
      </div>

      <div className="grid gap-3 px-3 py-3 sm:px-4 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div className="rounded-lg border border-border bg-muted/20 px-3 py-2.5">
          <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Balance today
          </div>
          <div
            className={cn(
              "mt-0.5 font-display text-2xl font-bold tabular-nums",
              pos.balanceToday < 0 ? "text-destructive" : "text-foreground",
            )}
          >
            {money(pos.balanceToday)}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Settled money through {shortDate(pos.today)}
          </div>
          <div className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">
            <div>
              If everything due clears:{" "}
              <span
                className={cn(
                  "font-semibold tabular-nums",
                  pos.balanceIfCleared < 0 ? "text-destructive" : "text-foreground",
                )}
              >
                {money(pos.balanceIfCleared)}
              </span>
            </div>
            <div>
              In {pos.windowDays} days:{" "}
              <span
                className={cn(
                  "font-semibold tabular-nums",
                  pos.projectedAtWindowEnd < 0 ? "text-destructive" : "text-foreground",
                )}
              >
                {money(pos.projectedAtWindowEnd)}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MiniStat
            label="Cleared today"
            value={money(pos.clearedTodayNet)}
            sub={`${pos.clearedTodayCount} transaction${plural(pos.clearedTodayCount)}`}
            tone={pos.clearedTodayNet >= 0 ? "positive" : "negative"}
          />
          <MiniStat
            label="Pending today"
            value={money(pos.pendingTodayNet)}
            sub={`${pos.pendingToday.length} to confirm`}
            tone={pos.pendingToday.length ? "warning" : "default"}
          />
          <MiniStat
            label="Overdue"
            value={money(pos.overdueNet)}
            sub={`${pos.overdue.length} past due`}
            tone={pos.overdue.length ? "negative" : "default"}
          />
          <MiniStat
            label={`Next ${pos.windowDays} days`}
            value={money(pos.upcomingNet)}
            sub={`${pos.upcoming.length} upcoming`}
            tone={pos.upcomingNet < 0 ? "negative" : "default"}
          />
        </div>
      </div>

      {pos.overdue.length > 0 && (
        <div className="flex items-start gap-2 border-t border-border bg-destructive/5 px-3 py-2 text-[11px] text-muted-foreground sm:px-4">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
          <span>
            <span className="font-medium text-foreground">
              {pos.overdue.length} item{plural(pos.overdue.length)} slipped past its date
            </span>{" "}
            — {pos.overdue
              .slice(0, 3)
              .map((e) => `${e.description} (${shortDate(e.date)})`)
              .join(", ")}
            {pos.overdue.length > 3 ? ` and ${pos.overdue.length - 3} more` : ""}. Confirm or
            reschedule {pos.overdue.length === 1 ? "it" : "them"} to keep the balance honest.
          </span>
        </div>
      )}

      <div className="border-t border-border px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span>
            Month to date:{" "}
            <span className="font-medium text-success tabular-nums">{money(pos.monthIn)} in</span>{" "}
            ·{" "}
            <span className="font-medium text-destructive tabular-nums">
              {money(pos.monthOut)} out
            </span>{" "}
            · net{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {money(pos.monthNet)}
            </span>
          </span>
          <span>
            {pos.settledCount} settled · {pos.pendingCount} pending
          </span>
        </div>
        <div
          className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
          title={`${Math.round(pos.monthProgress)}% through the month`}
        >
          <div
            className="h-full rounded-full bg-primary/70"
            style={{ width: `${pos.monthProgress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
