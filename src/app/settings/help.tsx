import { useRouter, type Href } from "expo-router";
import { Alert, Linking, Share } from "react-native";

import { Group, LinkRow } from "@/components/Group";
import { useWhatsNew } from "@/components/WhatsNew";
import { emailHelp, reportProblem } from "@/lib/contact";
import { problemReport } from "@/lib/problemLog";
import { canRecite } from "@/recite/native";
import { SettingsPage } from "@/settings/kit";
import { usePrefs } from "@/state/prefs";
import { inSeason } from "@/wrapped/figures";
import { useMayPreview, useWrapped, useWrappedOpen, wrappedGate } from "@/wrapped/store";

/* Settings, Help and about: getting help, seeing something again, and what Durus is. */
export default function HelpSettings() {
  const router = useRouter();
  const resetTips = usePrefs((st) => st.resetTips);
  const devTools = usePrefs((st) => st.devTools);
  const mayPreview = useMayPreview();
  const wrappedRow = useWrapped((st) => st.seen) && wrappedGate.live && inSeason(new Date());
  return (
    <SettingsPage title="Help and about" fallback="/settings">
      <Group>
        <LinkRow label="Report a problem" onPress={reportProblem} />
        <LinkRow label="Ask a question" onPress={emailHelp} />
        {/* The log kept on this phone (src/lib/problemLog.ts). Nothing is sent unless they share it. */}
        <LinkRow
          label="Share the problem log"
          hint="If something froze or broke. No audio, nothing you typed"
          chevron={false}
          onPress={() => void problemReport().then((message) => Share.share({ message, title: "Durus problem report" })).catch(() => {})}
        />
      </Group>
      <Group>
        {/* Every first-visit tip again, each on its page's next visit. */}
        <LinkRow
          label="Show tips again"
          chevron={false}
          onPress={() => {
            resetTips();
            Alert.alert("Tips are back", "Each page shows its tip the next time you open it.");
          }}
        />
        {/* Setup again, keeping the account; setup stays done, so quitting midway changes nothing. */}
        <LinkRow
          label="Run setup again"
          onPress={() =>
            Alert.alert(
              "Run setup again?",
              "Durus will ask your name, what you have memorized and your reminders again. Nothing is lost, and you stay signed in.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Run setup",
                  onPress: () => router.push("/onboarding?rerun=1"),
                },
              ],
            )
          }
        />
        {/* In January, once it is out: to see it again. */}
        {wrappedRow ? <LinkRow label="Your first days with Durus" chevron={false} onPress={() => useWrappedOpen.setState({ open: true, style: undefined, whose: "mine" })} /> : null}
      </Group>
      <Group>
        <LinkRow label="About Durus" onPress={() => router.push("/about")} />
        <LinkRow label="Privacy policy" onPress={() => void Linking.openURL("https://durus.space/privacy")} />
      </Group>
      {/* On the owner's account only (owner, 31 Dec: "Nobody else should be able to"). */}
      {mayPreview ? (
        <Group>
          <LinkRow label="Preview the wrapped" hint="Five new looks to pick from" onPress={() => router.push("/wrapped-preview" as Href)} />
        </Group>
      ) : null}
      {/* Hidden unless switched on by holding the version in About. All of them here, apart from everyone's settings. */}
      {devTools ? (
        <Group title="Developer">
          <LinkRow
            label="Replay first visit"
            chevron={false}
            onPress={() => {
              /* Owner, 16 Dec: replay what a new person sees, to polish the tips. */
              usePrefs.setState({ tipsSeen: [], aiNoticeSeen: false });
              Alert.alert("First visit again", "Open each tab and the reader to see what a new person sees.");
            }}
          />
          <LinkRow label="Preview what's new" chevron={false} onPress={() => useWhatsNew.setState({ open: true })} />
          <LinkRow label="Preview prompts" onPress={() => router.push("/prompts" as Href)} />
          <LinkRow label="Preview onboarding" onPress={() => router.push("/onboarding?preview=1")} />
          <LinkRow label="Record onboarding" onPress={() => router.push("/onboarding?preview=1&record=1")} />
          {canRecite() ? <LinkRow label="Recitation test" onPress={() => router.push("/recite-lab")} /> : null}
          <LinkRow label="Add cards from a pasted block" onPress={() => router.push("/paste")} />
        </Group>
      ) : null}
    </SettingsPage>
  );
}
