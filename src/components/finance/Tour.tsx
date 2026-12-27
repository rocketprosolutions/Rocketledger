import { useContext, useState, useEffect, useCallback, useRef, type ReactNode } from "react";
import { sharedContext } from "@/lib/shared-context";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, X, Sparkles } from "lucide-react";

const SEEN_KEY = "myfinance-pro-tour-seen";

export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** CSS selector for the element to spotlight. Omit for a centered intro/finale. */
  selector?: string;
  placement?: "right" | "bottom" | "top" | "left" | "center";
}

const STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Welcome to RocketLedger",
    body: "Your private personal finance command center. Let's take a quick tour of what's here. You can skip anytime — replay it later from Settings.",
    placement: "center",
  },
  {
    id: "nav-dashboard",
    title: "Dashboard",
    body: "Your daily financial snapshot: available cash, income, expenses, bills, debt, savings, and a 30-day cash projection — all calculated from your real data.",
    selector: '[data-tour="nav-dashboard"]',
    placement: "right",
  },
  {
    id: "dash-quickactions",
    title: "Quick Actions",
    body: "Add income, expenses, bills, debt, transfers, and savings goals in one click from anywhere on the dashboard.",
    selector: '[data-tour="dash-quickactions"]',
    placement: "bottom",
  },
  {
    id: "dash-cash",
    title: "Available Cash",
    body: "This is how much money is currently available. It tracks your confirmed ledger balance so it stays accurate as you reconcile transactions.",
    selector: '[data-tour="dash-cash"]',
    placement: "bottom",
  },
  {
    id: "nav-accounts",
    title: "My Accounts",
    body: "Manage checking, savings, credit, loans, and investment accounts. Adjust balances, transfer money, and track your net worth over time.",
    selector: '[data-tour="nav-accounts"]',
    placement: "right",
  },
  {
    id: "nav-ledger",
    title: "Transaction Ledger",
    body: "A unified log of every financial movement. Confirm transactions to update your running balance, add notes and tags, and reconcile against statements.",
    selector: '[data-tour="nav-ledger"]',
    placement: "right",
  },
  {
    id: "nav-income",
    title: "Income Manager",
    body: "Track salary, commissions, freelance, and 1099 income. Forecast with conservative / expected / optimistic scenarios and generate recurring series.",
    selector: '[data-tour="nav-income"]',
    placement: "right",
  },
  {
    id: "nav-expenses",
    title: "Expense Tracker",
    body: "Log and categorize spending, detect duplicates and recurring charges, spot unusually large expenses, and export to CSV.",
    selector: '[data-tour="nav-expenses"]',
    placement: "right",
  },
  {
    id: "nav-budget",
    title: "Monthly Budget",
    body: "Build a budget per month by category using zero-based, 50/30/20, or custom methods. See utilization, daily spending allowance, and rollover.",
    selector: '[data-tour="nav-budget"]',
    placement: "right",
  },
  {
    id: "nav-bills",
    title: "Bills",
    body: "Track every bill and its due date, auto-generate recurring occurrences, and see what's upcoming, overdue, and affordable against your cash.",
    selector: '[data-tour="nav-bills"]',
    placement: "right",
  },
  {
    id: "nav-debt",
    title: "Debt Manager",
    body: "Track credit cards, loans, and other debts. Compare snowball vs. avalanche payoff strategies and simulate extra payments.",
    selector: '[data-tour="nav-debt"]',
    placement: "right",
  },
  {
    id: "nav-savings",
    title: "Savings & Goals",
    body: "Set savings goals with target dates and contribution targets, track progress, and calculate emergency-fund coverage.",
    selector: '[data-tour="nav-savings"]',
    placement: "right",
  },
  {
    id: "nav-calendar",
    title: "Financial Calendar",
    body: "See paydays, bill due dates, debt payments, and savings contributions on one calendar with monthly, weekly, and agenda views.",
    selector: '[data-tour="nav-calendar"]',
    placement: "right",
  },
  {
    id: "nav-forecast",
    title: "Cash Flow Forecast",
    body: "Project your cash balance 7 days to 12 months out, and model scenarios like reduced income or unexpected expenses.",
    selector: '[data-tour="nav-forecast"]',
    placement: "right",
  },
  {
    id: "nav-tax",
    title: "Tax Planning",
    body: "Reserve a configurable percentage of qualifying income for taxes, track quarterly estimates, and monitor your tax reserve balance.",
    selector: '[data-tour="nav-tax"]',
    placement: "right",
  },
  {
    id: "nav-reports",
    title: "Reports & Analytics",
    body: "Generate income, expense, budget-vs-actual, cash flow, debt, savings, and annual summary reports with CSV export.",
    selector: '[data-tour="nav-reports"]',
    placement: "right",
  },
  {
    id: "nav-insights",
    title: "Financial Insights",
    body: "Automated, data-driven alerts about spending trends, budget risks, cash flow, and savings opportunities — clearly labeled as estimates.",
    selector: '[data-tour="nav-insights"]',
    placement: "right",
  },
  {
    id: "nav-settings",
    title: "Settings",
    body: "Configure currency, theme, budget method, tax reserve, and financial targets. Back up or restore your data, and replay this tour anytime.",
    selector: '[data-tour="nav-settings"]',
    placement: "right",
  },
  {
    id: "finale",
    title: "You're all set",
    body: "Start by adding an account and your first income record — the dashboard fills in automatically. Everything is stored privately and syncs to your account.",
    placement: "center",
  },
];

interface TourContextValue {
  active: boolean;
  step: number;
  start: () => void;
  dismiss: () => void;
  next: () => void;
  back: () => void;
  goTo: (i: number) => void;
  total: number;
}

const TourContext = sharedContext<TourContextValue>("__rocketledger_tour_context__");

export function TourProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const autoTriedRef = useRef(false);

  const dismiss = useCallback(() => {
    setActive(false);
    setStep(0);
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // ignore
    }
  }, []);

  const start = useCallback(() => {
    setStep(0);
    setActive(true);
  }, []);

  const next = useCallback(() => {
    setStep((s) => {
      if (s >= STEPS.length - 1) {
        setActive(false);
        try {
          localStorage.setItem(SEEN_KEY, "1");
        } catch {
          // ignore
        }
        return 0;
      }
      return s + 1;
    });
  }, []);

  const back = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);

  const goTo = useCallback((i: number) => setStep(i), []);

  // Auto-start on first authenticated visit (once per browser).
  useEffect(() => {
    if (active || autoTriedRef.current) return undefined;
    autoTriedRef.current = true;
    if (typeof window === "undefined") return undefined;
    const path = window.location.pathname;
    if (path === "/auth") return undefined;
    let seen = false;
    try {
      seen = !!localStorage.getItem(SEEN_KEY);
    } catch {
      // ignore
    }
    if (seen) return undefined;
    // small delay so the layout/nav has mounted
    const t = setTimeout(() => setActive(true), 600);
    return () => clearTimeout(t);
  }, [active]);

  // Lock body scroll while active.
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);

  return (
    <TourContext.Provider
      value={{ active, step, start, dismiss, next, back, goTo, total: STEPS.length }}
    >
      {children}
      {active && (
        <TourOverlay
          steps={STEPS}
          step={step}
          onNext={next}
          onBack={back}
          onDismiss={dismiss}
          onGoTo={goTo}
        />
      )}
    </TourContext.Provider>
  );
}

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error("useTour must be used within TourProvider");
  return ctx;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function TourOverlay({
  steps,
  step,
  onNext,
  onBack,
  onDismiss,
  onGoTo,
}: {
  steps: TourStep[];
  step: number;
  onNext: () => void;
  onBack: () => void;
  onDismiss: () => void;
  onGoTo: (i: number) => void;
}) {
  const s = steps[step];
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [tick, setTick] = useState(0);

  const selector = s?.selector;

  // Re-measure on step change, scroll, resize.
  useEffect(() => {
    if (!selector) {
      setTargetRect(null);
      return undefined;
    }
    const measure = () => {
      const el = document.querySelector(selector) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      // wait a tick for scroll to settle
      requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        setTargetRect({ top: r.top, left: r.left, width: r.width, height: r.height });
      });
    };
    measure();
    const onScroll = () => setTick((t) => t + 1);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [selector, tick]);

  // Compute popover position.
  const pad = 8;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const popW = 320;
  const popMaxH = 240;

  let popStyle: React.CSSProperties = {};
  const placement = s?.placement ?? "right";

  if (placement === "center" || !targetRect) {
    popStyle = {
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      width: "min(92vw, 440px)",
    };
  } else {
    const r = targetRect;
    if (placement === "right") {
      let left = r.left + r.width + 16;
      if (left + popW > vw - pad) left = Math.max(pad, r.left - popW - 16); // flip to left
      const top = Math.min(Math.max(pad, r.top + r.height / 2 - popMaxH / 2), vh - popMaxH - pad);
      popStyle = { top, left, width: popW };
    } else if (placement === "bottom") {
      let top = r.top + r.height + 16;
      if (top + popMaxH > vh - pad) top = Math.max(pad, r.top - popMaxH - 16); // flip above
      let left = r.left;
      if (left + popW > vw - pad) left = Math.max(pad, vw - popW - pad);
      popStyle = { top, left, width: popW };
    } else if (placement === "top") {
      let top = r.top - popMaxH - 16;
      if (top < pad) top = r.top + r.height + 16;
      let left = r.left;
      if (left + popW > vw - pad) left = Math.max(pad, vw - popW - pad);
      popStyle = { top, left, width: popW };
    } else {
      // left
      let left = r.left - popW - 16;
      if (left < pad) left = r.left + r.width + 16;
      const top = Math.min(Math.max(pad, r.top), vh - popMaxH - pad);
      popStyle = { top, left, width: popW };
    }
  }

  const spotlightStyle: React.CSSProperties = targetRect
    ? {
        position: "fixed",
        top: targetRect.top - 6,
        left: targetRect.left - 6,
        width: targetRect.width + 12,
        height: targetRect.height + 12,
        borderRadius: 12,
        boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.72)",
        border: "2px solid var(--primary, #3b82f6)",
        transition: "all 0.25s ease",
        pointerEvents: "none",
        zIndex: 60,
      }
    : {
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.72)",
        zIndex: 60,
        pointerEvents: "none",
      };

  const isLast = step === steps.length - 1;

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Guided tour">
      <div style={spotlightStyle} />
      <div
        style={{
          position: "fixed",
          ...popStyle,
          zIndex: 61,
          maxHeight: popMaxH + 80,
        }}
        className="overflow-hidden rounded-xl border border-border bg-card p-5 shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-primary">
            <Sparkles className="h-4 w-4" />
            <span className="text-[11px] font-semibold uppercase tracking-wide">
              {step + 1} / {steps.length}
            </span>
          </div>
          <button
            onClick={onDismiss}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Skip tour"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <h3 className="font-display text-lg font-bold text-foreground">{s?.title ?? ""}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s?.body ?? ""}</p>

        {/* step dots */}
        <div className="mt-4 flex flex-wrap gap-1">
          {steps.map((st, i) => (
            <button
              key={st.id}
              onClick={() => onGoTo(i)}
              aria-label={`Go to step ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-5 bg-primary" : "w-1.5 bg-muted hover:bg-muted-foreground/50"
              }`}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            Skip tour
          </Button>
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="outline" size="sm" onClick={onBack}>
                <ChevronLeft className="h-4 w-4" /> Back
              </Button>
            )}
            <Button size="sm" onClick={onNext}>
              {isLast ? "Get started" : "Next"}
              {!isLast && <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
