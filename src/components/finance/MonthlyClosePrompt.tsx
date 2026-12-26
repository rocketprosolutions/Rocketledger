// Dashboard prompt for the monthly close ritual. Appears only while the month
// that needs closing still has unfinished steps, and disappears once it is
// closed — so it is a nudge, never permanent furniture.
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ClipboardCheck } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { closeSummary, suggestedCloseMonth } from "@/lib/finance/monthly-close";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export function MonthlyClosePrompt() {
  const { state } = useFinance();
  const target = useMemo(() => suggestedCloseMonth(), []);
  const summary = useMemo(() => closeSummary(state, target.year, target.month), [state, target]);

  if (summary.closedAt || summary.doneCount === summary.totalCount) return null;

  return (
    <div className="mt-4 rounded-xl border border-border bg-card px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ClipboardCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground">
            {summary.label} isn&apos;t closed yet
          </div>
          <div className="text-xs text-muted-foreground">
            {summary.doneCount} of {summary.totalCount} steps done
            {summary.pending.length > 0
              ? ` · ${summary.pending.length} transaction${summary.pending.length === 1 ? "" : "s"} still pending`
              : ""}
          </div>
          <Progress value={summary.progress} className="mt-2 h-1.5" />
        </div>
        <Button size="sm" asChild>
          <Link to="/close">Close the month</Link>
        </Button>
      </div>
    </div>
  );
}
