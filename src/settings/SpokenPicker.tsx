import { BlockRow, Group } from "@/components/Group";
import { Segmented } from "@/components/Field";
import { haptics } from "@/lib/haptics";
import { canListen } from "@/quran/listen";
import { useSpokenVoices } from "@/quran/spoken";
import { usePrefs } from "@/state/prefs";

/*
  Whether the translation is spoken after each ayah, and in which language
  (owner, 28 Dec). Not there at all while the server offers no voice.
*/
export function SpokenPicker() {
  const voices = useSpokenVoices();
  const chosen = usePrefs((st) => st.spoken);
  const setSpoken = usePrefs((st) => st.setSpoken);
  if (!canListen() || voices.length === 0) return null;
  const on = voices.some((v) => v.id === chosen) ? (chosen as string) : "off";
  return (
    <Group title="Translation after each ayah" footer={`Spoken after the Arabic. Needs a connection. ${voices.map((v) => v.credit).join(" ")}`}>
      <BlockRow>
        <Segmented
          fill
          options={[{ value: "off", label: "Off" }, ...voices.map((v) => ({ value: v.id, label: v.language }))]}
          value={on}
          onChange={(k) => {
            haptics.select();
            setSpoken(k === "off" ? undefined : k);
          }}
        />
      </BlockRow>
    </Group>
  );
}
