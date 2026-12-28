// Dashboard financial alerts widget.
//
// Renders the deterministic alerts from `generateDashboardAlerts` with a
// severity dot, a one-line explanation, a jump link, and a dismiss action. The
// dismissal list lives in dashboardPrefs so it persists per user.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, BellRing, Check, Info, X } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { generateDashboardAlerts, type AlertSeverity } from "@/lib/finance/dashboard-alerts";
import { SectionCard } from "@/components/finance/widgets";
import { Button } from "@/components/ui/button";

const SEVERITY_META: Record<AlertSeverity, { icon: typeof Info; className: string }> = {
  critical: { icon: AlertTriangle, className: "text-destructive" },
  warning: { icon: AlertTriangle, className: "text-warning" },
  info: { icon: Info, className: "text-primary" },
};

export function DashboardAlertsWidget() {
  const { state, setState } = useFinance();
  const prefs = state.dashboardPrefs ?? {};
  const dismissed = prefs.dismissedAlerts ?? [];

  const alerts = useMemo(
    () =>
      generateDashboardAlerts(state, {
        accountId: prefs.accountId && prefs.accountId !== "all" ? prefs.accountId : null,
        // Same scope as the command center: "All accounts" must forecast every
        // account, not fall back to the default one.
        allAccounts: !(prefs.accountId && prefs.accountId !== "all"),
        horizonDays: prefs.forecastDays ?? 30,
        minReserve: prefs.minReserve ?? null,
        highSpendMultiplier: prefs.highSpendMultiplier ?? 1.5,
      }).filter((a) => !dismissed.includes(a.id)),
    [
      state,
      prefs.accountId,
      prefs.forecastDays,
      prefs.minReserve,
      prefs.highSpendMultiplier,
      dismissed,
    ],
  );

  const dismiss = (id: string) =>
    setState((s) => ({
      ...s,
      dashboardPrefs: {
        ...(s.dashboardPrefs ?? {}),
        dismissedAlerts: [...(s.dashboardPrefs?.dismissedAlerts ?? []), id],
      },
    }));

  const restore = () =>
    setState((s) => ({
      ...s,
      dashboardPrefs: { ...(s.dashboardPrefs ?? {}), dismissedAlerts: [] },
    }));

  return (
    <SectionCard
      title="Financial Alerts"
      action={
        dismissed.length > 0 ? (
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={restore}>
            <Check className="mr-1 h-3 w-3" /> Restore {dismissed.length} dismissed
          </Button>
        ) : undefined
      }
    >
      {alerts.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-3 text-xs text-success">
          <Check className="h-4 w-4 shrink-0" />
          <span>No alerts — your forecast, bills, and budgets all look healthy.</span>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {alerts.map((a) => {
            const meta = SEVERITY_META[a.severity];
            const Icon = meta.icon;
            return (
              <li
                key={a.id}
                className="flex items-start gap-2 rounded-lg border border-border px-3 py-2"
              >
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.className}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-foreground">{a.title}</div>
                  <div className="text-[11px] leading-snug text-muted-foreground">{a.detail}</div>
                </div>
                {a.to && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 shrink-0 px-2 text-[11px]"
                    asChild
                  >
                    <Link to={a.to}>View</Link>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(a.id)}
                  aria-label={`Dismiss ${a.title}`}
                  className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <BellRing className="h-3 w-3" />
        Alerts use the same forecast engine as the ledger — they never invent balances.
      </div>
    </SectionCard>
  );
}
