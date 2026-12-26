import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, Trash2, TrendingUp } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { askMoney, SUGGESTED_QUESTIONS, type AskAnswer } from "@/lib/finance/ask";
import { AppLayout } from "@/components/finance/AppLayout";
import { AffordabilityButton } from "@/components/finance/AffordabilityDialog";
import { SectionCard } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/ask")({
  head: () => ({
    meta: [
      { title: "Ask My Money — RocketLedger" },
      {
        name: "description",
        content:
          "Ask plain-English questions about your own finances and get exact answers computed from your ledger, bills, budgets and debts.",
      },
      { property: "og:title", content: "Ask My Money — RocketLedger" },
      {
        property: "og:description",
        content: "Plain-English answers computed from your real RocketLedger data.",
      },
    ],
  }),
  component: AskPage,
});

interface Turn {
  question: string;
  answer: AskAnswer;
}

function AskPage() {
  const { state } = useFinance();
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  const ask = (question: string) => {
    const q = question.trim();
    if (!q) return;
    // Answers are computed from live state on every ask, so figures are current.
    setTurns((prev) => [...prev, { question: q, answer: askMoney(q, state) }]);
    setInput("");
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length]);

  return (
    <AppLayout
      title="Ask My Money"
      description="Plain-English answers from your own data"
      actions={<AffordabilityButton label="Can I Afford It?" />}
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-4 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Bot className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-foreground">Ask My Money</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Type a question like “how much did I spend on groceries last month?” — every
                  answer is calculated from your live ledger, bills, budgets and debts. Nothing
                  leaves your account.
                </p>
              </div>
            </div>
            <form
              className="mt-4 flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about spending, cash, bills, debt, budgets…"
                aria-label="Ask a money question"
                className="flex-1"
              />
              <Button type="submit" disabled={!input.trim()} className="shrink-0">
                <Send className="h-4 w-4" /> Ask
              </Button>
            </form>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.slice(0, 6).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  className="rounded-full border border-border bg-background/60 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {turns.length === 0 ? (
            <SectionCard title="Try asking">
              <div className="grid gap-2 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 truncate">{s}</span>
                  </button>
                ))}
              </div>
            </SectionCard>
          ) : (
            <div className="space-y-3">
              {turns.map((t, i) => (
                <div key={`${t.question}-${i}`} className="space-y-2">
                  <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-sm text-primary-foreground">
                    {t.question}
                  </div>
                  <AnswerCard answer={t.answer} onFollowUp={ask} />
                </div>
              ))}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="space-y-3">
          <SectionCard title="What it can answer">
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>• Spending totals and per-category breakdowns</li>
              <li>• “Can I afford…” checks against real cash and bills</li>
              <li>• Budget envelopes, over/under status, safe-to-spend per day</li>
              <li>• Bills due, overdue bills and what's coming next</li>
              <li>• Debt balances, rates and payoff priorities</li>
              <li>• Net worth, cash and savings rate</li>
              <li>• Household spending per member and kids allowance owed</li>
            </ul>
          </SectionCard>
          {turns.length > 0 && (
            <Button variant="outline" className="w-full" onClick={() => setTurns([])}>
              <Trash2 className="h-4 w-4" /> Clear conversation
            </Button>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

function AnswerCard({
  answer,
  onFollowUp,
}: {
  answer: AskAnswer;
  onFollowUp: (q: string) => void;
}) {
  return (
    <div className="max-w-full rounded-2xl rounded-bl-sm border border-border bg-card p-3 shadow-sm sm:p-4">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Bot className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-sm font-bold text-foreground">{answer.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{answer.summary}</p>
        </div>
      </div>

      {answer.figures.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {answer.figures.map((f, i) => (
            <div
              key={`${f.label}-${i}`}
              className="rounded-lg border border-border bg-background/60 px-2.5 py-2"
            >
              <div className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                {f.label}
              </div>
              <div
                className={cn(
                  "truncate text-sm font-semibold tabular-nums",
                  f.tone === "positive" && "text-success",
                  f.tone === "negative" && "text-destructive",
                  f.tone === "warning" && "text-warning",
                  (!f.tone || f.tone === "default") && "text-foreground",
                )}
              >
                {f.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {answer.points.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {answer.points.map((p, i) => (
            <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-foreground">
              <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="min-w-0">{p}</span>
            </li>
          ))}
        </ul>
      )}

      {answer.followUps.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-2.5">
          {answer.followUps.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFollowUp(f)}
              className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {f}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default AskPage;
