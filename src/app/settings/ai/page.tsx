"use client";

import { AISettingsPage } from "@/components/pages/ai-settings";
import { useSettings } from "@/hooks/use-settings";

export default function AIPage() {
  const { settings, updateSettings, loading } = useSettings();
  return (
    <AISettingsPage settings={settings} updateSettings={updateSettings} loading={loading} />
  );
}
