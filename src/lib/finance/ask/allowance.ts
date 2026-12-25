// Kids allowance answer for the "Ask My Money" engine.

import type { FinanceState } from "../types";
import { money } from "../money";
import { choresForKid, earnedPending, kidAge, totalPaid } from "../allowance-ops";
import type { AskAnswer } from "./context";

export function answerAllowance(state: FinanceState): AskAnswer {
  const kids = state.kids ?? [];
  if (!kids.length) {
    return {
      title: "No kids set up yet",
      summary: "Add kids on the Kids Allowance page to track chores, pay per chore and payouts.",
      figures: [],
      points: [
        "Assign a pay amount per chore so kids see exactly what each job is worth.",
        "Pay out on a fixed day and record it — consistency is what teaches the habit.",
      ],
      followUps: ["What bills are due?", "What's my savings rate?"],
    };
  }
  return {
    title: `${kids.length} kid${kids.length === 1 ? "" : "s"} on the allowance plan`,
    summary: kids
      .map((k) => `${k.name} (${kidAge(k)}): ${money(earnedPending(state, k.id))} earned & unpaid`)
      .join(" · "),
    figures: kids.map((k) => ({
      label: k.name,
      value: `${money(earnedPending(state, k.id))} pending · ${money(totalPaid(state, k.id))} paid`,
    })),
    points: [
      "Pay only for completed chores — unchecked chores should stay unpaid.",
      ...kids.map(
        (k) =>
          `${k.name} has ${choresForKid(state, k.id).filter((c) => c.status === "pending").length} chore${choresForKid(state, k.id).filter((c) => c.status === "pending").length === 1 ? "" : "s"} still marked pending.`,
      ),
      "Use the Greenlight panel to reconcile money loaded vs. money earned.",
    ],
    followUps: ["How much cash do I have?", "Where did my money go this month?"],
  };
}
