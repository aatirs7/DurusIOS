import { useRouter } from "expo-router";
import { Linking, Platform } from "react-native";

import { showAlert } from "@/lib/alert";
import { Group, LinkRow } from "@/components/Group";
import { SettingsPage } from "@/settings/kit";

const WEB = Platform.OS === "web";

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
        {/* Setup again, keeping the account; setup stays done, so quitting midway changes nothing. */}
        <LinkRow
          label="Run setup again"
          onPress={() =>
            showAlert(
              "Run setup again?",
              WEB
                ? "Durus will ask your name and what you have memorized again. Nothing is lost, and you stay signed in."
                : "Durus will ask your name, what you have memorized and your reminders again. Nothing is lost, and you stay signed in.",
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
