import { useAuth } from "@clerk/clerk-expo";
import { useRouter, type Href } from "expo-router";
import { Alert, Share, Switch } from "react-native";

import { Field } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { setHapticsEnabled } from "@/lib/haptics";
import { backupLine } from "@/lib/platformWords";
import { problemReport } from "@/lib/problemLog";
import { canRecite } from "@/recite/native";
import { SettingsPage, useSettingsConfig, useSwitchColors } from "@/settings/kit";
import { ago } from "@/quran/progress";
import { usePrefs } from "@/state/prefs";
import { backupProgress, deleteBackup, useLastBackup } from "@/sync/progressBackup";
import { inSeason } from "@/wrapped/figures";
import { useWrapped, useWrappedOpen, wrappedGate } from "@/wrapped/store";

/* Settings, This phone: haptics, motion, tips, and recitation kept offline. */
export default function PhoneSettings() {
  const router = useRouter();
  const { config, patch } = useSettingsConfig();
  const sw = useSwitchColors();
  const resetTips = usePrefs((st) => st.resetTips);
  const devTools = usePrefs((st) => st.devTools);
  const backupOff = usePrefs((st) => st.backupOff);
  const setBackupOff = usePrefs((st) => st.setBackupOff);
  const lastBackup = useLastBackup();
  const usageOff = usePrefs((st) => st.usageOff) === true;
  const setUsageOffPref = usePrefs((st) => st.setUsageOff);
  const keepPlace = usePrefs((st) => st.keepPlace) === true;
  const setKeepPlace = usePrefs((st) => st.setKeepPlace);
  const wrappedRow = useWrapped((st) => st.seen) && wrappedGate.live && inSeason(new Date());
  const { isSignedIn, getToken } = useAuth();
  const token = isSignedIn ? getToken : undefined;
  if (!config) return null;

  return (
    <SettingsPage title="Backup, haptics and motion" fallback="/settings">
      {/* Progress backup (src/sync/progressBackup.ts). */}
      <Group>
        <Field
          label="Back up my progress"
          hint={
            backupOff
              ? "Off. Your marks are only on this phone."
              : `${backupLine(!!isSignedIn)}${lastBackup
 ? ` Backed up ${ago(lastBackup, Date.now())}.` : ""}`
          }
        >
          <Switch
            value={!backupOff}
            onValueChange={(on) => {
              if (on) {
                setBackupOff(false);
                void backupProgress(token);
                return;
              }
              Alert.alert("Turn off backup?", "The copy on the Durus server is deleted. Your marks stay on this phone.", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Turn off",
                  style: "destructive",
                  onPress: () => {
                    setBackupOff(true);
                    void deleteBackup(token).then((ok) => {
                      if (!ok) Alert.alert("Not deleted yet", "Durus could not reach its server. Turn backup on and off again when you are online.");
                    });
                  },
                },
              ]);
            }}
            trackColor={sw}
          />
        </Field>
        <Field label="Share usage counts" hint="How often each screen is opened, summed over every phone. No account, no device, nothing you type. Helps decide what to improve.">
          <Switch value={!usageOff} onValueChange={(on) => setUsageOffPref(!on)} trackColor={sw} />
        </Field>
        {/* The log kept on this phone (src/lib/problemLog.ts). Nothing is sent unless they share it. */}
        <LinkRow
          label="Send a problem report"
          hint="If something froze or broke. A short log kept on this phone: no audio, nothing you typed. You choose who gets it."
          chevron={false}
          onPress={() => void problemReport().then((message) => Share.share({ message, title: "Durus problem report" })).catch(() => {})}
        />
      </Group>
      <Group>
        <Field label="Open where I left off" hint={keepPlace ? "Durus always opens on the page you were on." : "Off. Durus opens on Home once you have been away for an hour."}>
          <Switch value={keepPlace} onValueChange={setKeepPlace} trackColor={sw} />
        </Field>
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
        {/* In January, once it is out: to see it again. */}
        {wrappedRow ? <LinkRow label="Your first days with Durus" chevron={false} onPress={() => useWrappedOpen.setState({ open: true })} /> : null}
        {devTools ? <LinkRow label="Preview the wrapped" chevron={false} onPress={() => useWrappedOpen.setState({ open: true })} /> : null}
        {devTools ? <LinkRow label="Preview prompts" onPress={() => router.push("/prompts" as Href)} /> : null}
        {devTools ? <LinkRow label="Preview onboarding" onPress={() => router.push("/onboarding?preview=1")} /> : null}
        {devTools && canRecite() ? <LinkRow label="Recitation test" onPress={() => router.push("/recite-lab")} /> : null}
      </Group>

      {/* Offline recitation and the reciter moved to a page of their own, where they can be found (18 Dec): settings/offline. */}
      <Group>
        <LinkRow label="Offline and recitation" hint="Download the recitation, choose a reciter" onPress={() => router.push("/settings/offline" as Href)} />
      </Group>
    </SettingsPage>
  );
}
