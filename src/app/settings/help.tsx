import { useRouter } from "expo-router";
import { Alert, Linking } from "react-native";

import { Group, LinkRow } from "@/components/Group";
import { emailHelp, reportProblem } from "@/lib/contact";
import { SettingsPage } from "@/settings/kit";

/* Settings, About and help. */
export default function HelpSettings() {
  const router = useRouter();
  return (
    <SettingsPage title="About and help" fallback="/settings">
      <Group>
        <LinkRow label="About Durus" tone="ink" onPress={() => router.push("/about")} />
        <LinkRow label="Privacy policy" tone="ink" onPress={() => void Linking.openURL("https://durus.space/privacy")} />
        <LinkRow label="Support" tone="ink" onPress={() => void Linking.openURL("https://durus.space/support")} />
      </Group>
      <Group>
        <LinkRow label="Report a problem" hint="Opens an email with your app version filled in" onPress={reportProblem} />
        <LinkRow label="Email us" tone="ink" onPress={emailHelp} />
      </Group>
      <Group>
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
      </Group>
    </SettingsPage>
  );
}
