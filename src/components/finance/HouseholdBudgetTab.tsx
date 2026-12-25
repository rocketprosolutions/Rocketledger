// Household tab for the Monthly Budget page: add household members, see each
// person's envelope vs. real spending, and jump into a member's budget.

import { useState } from "react";
import { UserPlus, Trash2, ChevronRight, Users, Info } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/lib/finance/store";
import { money } from "@/lib/finance/money";
import {
  addMemberOp,
  deleteMemberOp,
  memberSummaries,
  membersNeedingBudget,
  unattributedSpent,
} from "@/lib/finance/household-budget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

export function HouseholdBudgetTab({
  year,
  month,
  onOpenMember,
}: {
  year: number;
  month: number;
  onOpenMember: (memberId: string) => void;
}) {
  const { state, setState } = useFinance();
  const [name, setName] = useState("");
  const summaries = memberSummaries(state, year, month);
  const needing = membersNeedingBudget(state, year, month);
  const unassigned = unattributedSpent(state, year, month);

  const add = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Enter a name");
      return;
    }
    setState((s) => addMemberOp(s, { name: trimmed }));
    setName("");
    toast.success(`${trimmed} added`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="Add a household member (e.g. Dakota)"
          aria-label="Household member name"
          className="flex-1"
        />
        <Button onClick={add} className="shrink-0">
          <UserPlus className="h-4 w-4" /> Add member
        </Button>
      </div>

      {summaries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center">
          <Users className="mx-auto h-6 w-6 text-muted-foreground" />
          <p className="mt-2 text-sm font-medium text-foreground">No household members yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add each person who spends from this account. Give them their own envelope on this page,
            and tag expenses with “Paid by” so their spending is measured separately — all inside the
            same shared RocketLedger account.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {summaries.map((m) => (
            <div
              key={m.memberId ?? "unassigned"}
              className="rounded-xl border border-border bg-card p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: m.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-semibold text-foreground">{m.name}</span>
                  {m.status === "over" && (
                    <Badge variant="destructive" className="text-[10px]">
                      over
                    </Badge>
                  )}
                  {!m.hasBudget && m.memberId && (
                    <Badge variant="outline" className="text-[10px]">
                      no budget
                    </Badge>
                  )}
                </div>
                {m.memberId && (
                  <div className="flex shrink-0 items-center">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onOpenMember(m.memberId as string)}
                    >
                      Open <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove ${m.name}`}
                      onClick={() => {
                        setState((s) => deleteMemberOp(s, m.memberId as string));
                        toast.success(`${m.name} removed`);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                )}
              </div>

              <div className="mt-2 flex items-baseline justify-between text-sm">
                <span className="tabular-nums font-semibold text-foreground">
                  {money(m.spent)}
                </span>
                <span className="tabular-nums text-xs text-muted-foreground">
                  {m.hasBudget ? `of ${money(m.budgeted)}` : "no envelope set"}
                </span>
              </div>
              {m.hasBudget && (
                <>
                  <Progress
                    value={Math.min(100, m.utilization)}
                    className={
                      m.status === "over"
                        ? "mt-2 bg-destructive/20 [&>span]:bg-destructive"
                        : m.status === "approaching" || m.status === "at"
                          ? "mt-2 bg-warning/20 [&>span]:bg-warning"
                          : "mt-2"
                    }
                  />
                  <div className="mt-1 text-xs text-muted-foreground">
                    <span className={m.remaining >= 0 ? "text-success" : "text-destructive"}>
                      {m.remaining >= 0
                        ? `${money(m.remaining)} left`
                        : `${money(Math.abs(m.remaining))} over`}
                    </span>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {needing.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>
            {needing.map((m) => m.name).join(", ")} {needing.length === 1 ? "has" : "have"} spending
            this month but no envelope yet. Open their budget and set limits so overspending shows up
            early.
          </span>
        </div>
      )}

      {unassigned > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {money(unassigned)} of this month's spending isn't attributed to anyone. Add a “Paid by”
            member on an expense to count it toward that person's envelope.
          </span>
        </div>
      )}
    </div>
  );
}
