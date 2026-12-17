import { useRouter, type Href } from "expo-router";
import { Alert, Switch } from "react-native";

import { Field } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { setHapticsEnabled } from "@/lib/haptics";
import { canRecite } from "@/recite/native";
import { SettingsPage, useSettingsConfig, useSwitchColors } from "@/settings/kit";
import { OfflineRecitation } from "@/settings/OfflineRecitation";
import { usePrefs } from "@/state/prefs";

/* Settings, This phone: haptics, motion, tips, and recitation kept offline. */
export default function PhoneSettings() {
  const router = useRouter();
  const { config, patch } = useSettingsConfig();
  const sw = useSwitchColors();
  const resetTips = usePrefs((st) => st.resetTips);
  const devTools = usePrefs((st) => st.devTools);
  if (!config) return null;

  return (
    <SettingsPage title="This phone" fallback="/settings">
      <Group>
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
        <Field label="Reduce motion" hint="The card turn becomes a fade">
          <Switch value={config.reduceMotion} onValueChange={(reduceMotion) => patch({ reduceMotion })} trackColor={sw} />
        </Field>
        {/* Every first-visit tip again, each on its page's next visit. */}
        <LinkRow
          label="Show tips again"
          chevron={false}
          onPress={() => {
            resetTips();
            Alert.alert("Tips are back", "Each page shows its tip the next time you open it.");
          }}
        />
        {/* Developer rows, hidden unless switched on by holding the version in About. */}
        {devTools ? (
          <LinkRow
            label="Replay first visit"
            hint="Every page tip and the AI search notice"
            chevron={false}
            onPress={() => {
              /* Owner, 16 Dec: replay what a new person sees, to polish the tips. */
              usePrefs.setState({ tipsSeen: [], aiNoticeSeen: false });
              Alert.alert("First visit again", "Open each tab and the reader to see what a new person sees.");
            }}
          />
        ) : null}
        {devTools ? <LinkRow label="Preview prompts" onPress={() => router.push("/prompts" as Href)} /> : null}
        {devTools ? <LinkRow label="Preview onboarding" onPress={() => router.push("/onboarding?preview=1")} /> : null}
        {devTools && canRecite() ? <LinkRow label="Recitation test" onPress={() => router.push("/recite-lab")} /> : null}
      </Group>

      <OfflineRecitation />
    </SettingsPage>
  );
}
