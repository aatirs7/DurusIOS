import { useRouter } from "expo-router";
import { Platform, Switch } from "react-native";

import { showAlert } from "@/lib/alert";
import { Field } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { setHapticsEnabled } from "@/lib/haptics";
import { canRecite } from "@/recite/native";
import { SettingsPage, useSettingsConfig, useSwitchColors } from "@/settings/kit";
import { OfflineRecitation } from "@/settings/OfflineRecitation";
import { usePrefs } from "@/state/prefs";

/* The web build has no haptics or offline recitation (src/lib/haptics.ts, OfflineRecitation). */
const WEB = Platform.OS === "web";

/* Settings, This phone: haptics, motion, tips, and recitation kept offline. */
export default function PhoneSettings() {
  const router = useRouter();
  const { config, patch } = useSettingsConfig();
  const sw = useSwitchColors();
  const resetTips = usePrefs((st) => st.resetTips);
  const devTools = usePrefs((st) => st.devTools);
  if (!config) return null;

  return (
    <SettingsPage title={WEB ? "This browser" : "This phone"} fallback="/settings">
      <Group>
        {WEB ? null : (
          <Field label="Haptics" hint="A tap when you choose an answer">
            <Switch
              value={config.hapticsEnabled}
              onValueChange={(hapticsEnabled) => {
                setHapticsEnabled(hapticsEnabled);
                patch({ hapticsEnabled });
              }}
              trackColor={sw}
            />
          </Field>
        )}
        <Field label="Reduce motion" hint="The card turn becomes a fade">
          <Switch value={config.reduceMotion} onValueChange={(reduceMotion) => patch({ reduceMotion })} trackColor={sw} />
        </Field>
        {/* Every first-visit tip again, each on its page's next visit. */}
        <LinkRow
          label="Show tips again"
          chevron={false}
          onPress={() => {
            resetTips();
            showAlert("Tips are back", "Each page shows its tip the next time you open it.");
          }}
        />
        {/* Developer rows, hidden unless switched on by holding the version in About. */}
        {devTools ? <LinkRow label="Preview onboarding" onPress={() => router.push("/onboarding?preview=1")} /> : null}
        {devTools && canRecite() ? <LinkRow label="Recitation test" onPress={() => router.push("/recite-lab")} /> : null}
      </Group>

      <OfflineRecitation />
    </SettingsPage>
  );
}
