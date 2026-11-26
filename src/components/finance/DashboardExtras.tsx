// DashboardExtras — bundles the new dashboard widgets (monthly recap banner,
// upcoming obligations timeline, favorites shelf) into one component that
// uses useFinance internally, so the dashboard route only needs one import
// and one render line.
import { MonthlyRecapBanner } from "./MonthlyRecapBanner";
import { UpcomingObligationsWidget } from "./UpcomingObligationsWidget";
import { FavoritesShelf } from "./FavoritesShelf";

export function DashboardExtras() {
  return (
    <>
      <MonthlyRecapBanner />
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <UpcomingObligationsWidget />
        </div>
        <FavoritesShelf />
      </div>
    </>
  );
}
