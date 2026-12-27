// Dashboard banners — the transient prompts that sit above the metrics:
// the first-run setup wizard, the monthly recap, and the monthly-close nudge.
//
// The dashboard's actual widgets are composed in the route (index.tsx) so the
// page reads top-to-bottom as labelled sections instead of one flat stack.
import { useMemo } from "react";
import { useFinance } from "@/lib/finance/store";
import { getDashboardCards, type DashboardCardId } from "@/lib/finance/dashboard-config";
import { MonthlyRecapBanner } from "./MonthlyRecapBanner";
import { MonthlyClosePrompt } from "./MonthlyClosePrompt";
import { SetupWizard } from "./SetupWizard";

export function DashboardBanners() {
  const { state } = useFinance();
  const cards = useMemo(() => getDashboardCards(state), [state]);
  const visible = (id: DashboardCardId) => cards.find((c) => c.id === id)?.visible ?? true;

  return (
    <>
      <SetupWizard />
      <MonthlyRecapBanner />
      {visible("monthlyClose") && <MonthlyClosePrompt />}
    </>
  );
}
