// DashboardExtras — bundles the dashboard widgets (setup wizard, monthly recap,
// financial command center, cash-flow forecast, obligations, alerts, favorites)
// into one component that uses useFinance internally, so the dashboard route
// only needs one import and one render line.
//
// The new reporting widgets honour the same show/hide + reorder preferences as
// the original stat cards, so Customize Dashboard controls all of them.
import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { useFinance } from "@/lib/finance/store";
import { getDashboardCards, type DashboardCardId } from "@/lib/finance/dashboard-config";
import { MonthlyRecapBanner } from "./MonthlyRecapBanner";
import { MonthlyClosePrompt } from "./MonthlyClosePrompt";
import { UpcomingObligationsWidget } from "./UpcomingObligationsWidget";
import { FavoritesShelf } from "./FavoritesShelf";
import { SetupWizard } from "./SetupWizard";
import { DashboardCommandCenter } from "./DashboardCommandCenter";
import { DashboardPeriodBar } from "./DashboardPeriodBar";
import { DashboardForecastWidget } from "./DashboardForecastWidget";
import { DashboardObligationsWidget } from "./DashboardObligationsWidget";
import { DashboardAlertsWidget } from "./DashboardAlertsWidget";
import { AffordabilityDialog } from "./AffordabilityDialog";
import { Button } from "@/components/ui/button";

export function DashboardExtras() {
  const { state } = useFinance();
  const [affordOpen, setAffordOpen] = useState(false);
  const cards = useMemo(() => getDashboardCards(state), [state]);
  const visible = (id: DashboardCardId) => cards.find((c) => c.id === id)?.visible ?? true;

  return (
    <>
      <SetupWizard />
      <MonthlyRecapBanner />
      {visible("monthlyClose") && <MonthlyClosePrompt />}
      <DashboardPeriodBar className="mt-4" />

      {visible("affordability") && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-foreground">Can I Afford It?</div>
            <div className="text-xs text-muted-foreground">
              Simulate a purchase against your real bills, income, and reserve — nothing is saved
              unless you choose to.
            </div>
          </div>
          <Button size="sm" onClick={() => setAffordOpen(true)}>
            Can I Afford It?
          </Button>
        </div>
      )}

      {visible("commandCenter") && (
        <div className="mt-4">
          <DashboardCommandCenter />
        </div>
      )}

      {(visible("forecastWidget") || visible("alertsWidget")) && (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {visible("forecastWidget") && (
            <div className="lg:col-span-2">
              <DashboardForecastWidget />
            </div>
          )}
          {visible("alertsWidget") && <DashboardAlertsWidget />}
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <UpcomingObligationsWidget />
        </div>
        <FavoritesShelf />
      </div>

      {visible("obligationsWidget") && (
        <div className="mt-4">
          <DashboardObligationsWidget />
        </div>
      )}

      <AffordabilityDialog open={affordOpen} onOpenChange={setAffordOpen} />
    </>
  );
}
