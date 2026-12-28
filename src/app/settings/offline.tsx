
import { Field } from "@/components/Field";
import { Group } from "@/components/Group";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { OfflineRecitation } from "@/settings/OfflineRecitation";
import { ReciterPicker } from "@/settings/ReciterPicker";
import { canListen } from "@/quran/listen";
import { useSpokenVoices } from "@/quran/spoken";
import { SettingsPage, useSwitchColors } from "@/settings/kit";
import { usePrefs } from "@/state/prefs";

/*
  Settings, Reciter and offline (owner, 18 Dec: a friend asked how to use
  Durus offline). The one thing to turn on, whose voice, then what needs a
  connection, in three short lines (28 Dec: it opened on a wall of text).
*/
/* The player's voice button has Arabic and English; this adds Urdu to it (owner, 28 Dec: off unless turned on here). */
function UrduVoice() {
  const sw = useSwitchColors();
  const on = usePrefs((st) => st.urduVoice) === true;
  const setOn = usePrefs((st) => st.setUrduVoice);
  const offered = useSpokenVoices().some((v) => v.id === "ur");
  if (!canListen() || !offered) return null;
  return (
    <Group title="Translation aloud">
      <Field label="Urdu" hint="Adds Urdu beside English in the player">
        <Switch value={on} onValueChange={setOn} trackColor={sw} accessibilityLabel="Offer Urdu in the player" />
      </Field>
    </Group>
  );
}

export default function OfflineSettings() {
  return (
    <SettingsPage title="Reciter and offline" fallback="/settings">
      <OfflineRecitation />
      <ReciterPicker />
      <UrduVoice />
      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
        {"The Quran in Arabic, your marks and the Arabic course always work offline.\nSearch, the spoken translation, and the translation of a surah you have not opened before need a connection."}
      </Text>
    </SettingsPage>
  );
}
