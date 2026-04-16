"use client";

import { SchedulingPage } from "@/components/pages/scheduling";
import { useSettings } from "@/hooks/use-settings";

export default function SchedulingSettingsPage() {
  const { settings, updateSettings, loading } = useSettings();
  return (
    <SchedulingPage settings={settings} updateSettings={updateSettings} loading={loading} />
  );
}
