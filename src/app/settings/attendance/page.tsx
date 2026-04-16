"use client";

import { AttendancePage } from "@/components/pages/attendance";
import { useSettings } from "@/hooks/use-settings";

export default function AttendanceSettingsPage() {
  const { settings, updateSettings, loading } = useSettings();
  return (
    <AttendancePage settings={settings} updateSettings={updateSettings} loading={loading} />
  );
}
