"use client";

import { PaymentsPage } from "@/components/pages/payments";
import { useSettings } from "@/hooks/use-settings";

export default function PaymentsSettingsPage() {
  const { settings, updateSettings, loading } = useSettings();
  return (
    <PaymentsPage settings={settings} updateSettings={updateSettings} loading={loading} />
  );
}
