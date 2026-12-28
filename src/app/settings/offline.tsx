import { Text } from "@/components/Text";
import { OfflineRecitation } from "@/settings/OfflineRecitation";
import { ReciterPicker } from "@/settings/ReciterPicker";
import { SettingsPage } from "@/settings/kit";

/*
  Settings, Reciter and offline (owner, 18 Dec: a friend asked how to use
  Durus offline). The one thing to turn on, whose voice, then what needs a
  connection, in three short lines (28 Dec: it opened on a wall of text).
*/
export default function OfflineSettings() {
  return (
    <SettingsPage title="Reciter and offline" fallback="/settings">
      <OfflineRecitation />
      <ReciterPicker />
      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
        {"The Quran in Arabic, your marks and the Arabic course always work offline.\nSearch, the spoken translation, and the translation of a surah you have not opened before need a connection."}
      </Text>
    </SettingsPage>
  );
}
