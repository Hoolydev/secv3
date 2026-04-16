"use client";

import { IntegrationsPage } from "@/components/pages/integrations";
import { useSettings } from "@/hooks/use-settings";
import { useCredentials } from "@/hooks/use-credentials";

export default function IntegrationsSettingsPage() {
  const settingsHook = useSettings();
  const credentialsHook = useCredentials();

  return (
    <IntegrationsPage
      settings={settingsHook.settings}
      updateSettings={settingsHook.updateSettings}
      credentials={credentialsHook}
    />
  );
}
