import { PrayerSettings } from "@/prayer/PrayerSettings";
import { SettingsPage } from "@/settings/kit";

/* Settings, Prayer times: the place, the method, Asr and the Live Activity. */
export default function PrayerTimesSettings() {
  return (
    <SettingsPage title="Prayer times" fallback="/settings">
      <PrayerSettings />
    </SettingsPage>
  );
}
