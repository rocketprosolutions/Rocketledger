import { createFileRoute } from "@tanstack/react-router";
import { useFinance } from "@/lib/finance/store";
import { AppLayout } from "@/components/finance/AppLayout";
import { SettingsTabs } from "@/components/finance/SettingsTabs";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — RocketLedger" },
      {
        name: "description",
        content:
          "Configure currency, budget method, tax reserve, theme, categories, and manage your data.",
      },
      { property: "og:title", content: "Settings — RocketLedger" },
      { property: "og:description", content: "App settings and data management." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { state } = useFinance();
  void state;
  return (
    <AppLayout title="Settings" description="Preferences & data management">
      <SettingsTabs />
    </AppLayout>
  );
}
