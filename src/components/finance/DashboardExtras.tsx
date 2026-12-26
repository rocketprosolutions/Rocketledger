// DashboardExtras — bundles the dashboard widgets (setup wizard, monthly recap,
// financial command center, cash-flow forecast, obligations, alerts, favorites)
// into one component that uses useFinance internally, so the dashboard route
// only needs one import and one render line.
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { MonthlyRecapBanner } from "./MonthlyRecapBanner";
import { UpcomingObligationsWidget } from "./UpcomingObligationsWidget";
import { FavoritesShelf } from "./FavoritesShelf";
import { SetupWizard } from "./SetupWizard";
import { DashboardCommandCenter } from "./DashboardCommandCenter";
import { DashboardForecastWidget } from "./DashboardForecastWidget";
import { DashboardObligationsWidget } from "./DashboardObligationsWidget";
import { DashboardAlertsWidget } from "./DashboardAlertsWidget";
import { AffordabilityDialog } from "./AffordabilityDialog";
import { Button } from "@/components/ui/button";

export function DashboardExtras() {
  const [affordOpen, setAffordOpen] = useState(false);

  return (
    <>
      <SetupWizard />
      <MonthlyRecapBanner />

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
        <Sparkles className="h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground">Can I afford it?</div>
          <div className="text-xs text-muted-foreground">
            Simulate a purchase against your real bills, income, and reserve — nothing is saved
            unless you choose to.
          </div>
        </div>
        <Button size="sm" onClick={() => setAffordOpen(true)}>
          Run simulation
        </Button>
      </div>

      <div className="mt-4">
        <DashboardCommandCenter />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DashboardForecastWidget />
        </div>
        <DashboardAlertsWidget />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <UpcomingObligationsWidget />
        </div>
        <FavoritesShelf />
      </div>

      <div className="mt-4">
        <DashboardObligationsWidget />
      </div>

      <AffordabilityDialog open={affordOpen} onOpenChange={setAffordOpen} />
    </>
  );
}
