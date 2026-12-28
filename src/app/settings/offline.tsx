import { View } from "react-native";

import { Group } from "@/components/Group";
import { Text } from "@/components/Text";
import { OfflineRecitation } from "@/settings/OfflineRecitation";
import { ReciterPicker } from "@/settings/ReciterPicker";
import { SpokenPicker } from "@/settings/SpokenPicker";
import { SettingsPage } from "@/settings/kit";
import { space } from "@/theme/layout";

/*
  Settings, Offline and recitation (owner, 18 Dec: a friend asked how to use
  Durus offline, and the switch was at the bottom of "This phone"). What
  works without a connection, said plainly, then the one thing to turn on.
*/
const LINES: [string, string][] = [
  ["Always works offline", "The Arabic of the whole Quran, your marks and bookmarks, the Arabic course, and reciting with the microphone once it has been set up."],
  ["Works offline once downloaded", "Listening. Choose a reciter below, turn on Download, and leave Durus open on Wi-Fi until it finishes."],
  ["Needs a connection", "Search, and the translation and word meanings of a surah you have not opened before, and the translation spoken aloud."],
];

export default function OfflineSettings() {
  return (
    <SettingsPage title="Offline and recitation" fallback="/settings">
      <Group title="Using Durus offline">
        <View style={{ padding: space(2), gap: space(1.5) }}>
          {LINES.map(([head, body]) => (
            <View key={head} style={{ gap: 2 }}>
              <Text style={{ textAlign: "center" }}>{head}</Text>
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                {body}
              </Text>
            </View>
          ))}
        </View>
      </Group>
      <ReciterPicker />
      <SpokenPicker />
      <OfflineRecitation />
    </SettingsPage>
  );
}
