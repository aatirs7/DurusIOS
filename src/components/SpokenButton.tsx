import { Pressable, type StyleProp, type ViewStyle } from "react-native";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { canListen } from "@/quran/listen";
import { useSpokenVoices } from "@/quran/spoken";
import { usePrefs } from "@/state/prefs";

/*
  Whether the translation is said after each ayah: one small label in the
  player that goes round at a tap, like the speed beside it (owner, 28 Dec:
  Arabic alone unless chosen, and chosen on the page being read). Not there
  while the server offers no voice. `short` is for the mushaf, whose bar has
  two more buttons beside it: AR, +EN, +UR.
*/
export function SpokenButton({ soft, on, short, style }: { soft: string; on: string; short?: boolean; style?: StyleProp<ViewStyle> }) {
  const chosen = usePrefs((st) => st.spoken);
  /* Urdu only when turned on in Settings, or already the one chosen. */
  const urdu = usePrefs((st) => st.urduVoice) === true || chosen === "ur";
  const voices = useSpokenVoices().filter((v) => v.id !== "ur" || urdu);
  const setSpoken = usePrefs((st) => st.setSpoken);
  if (!canListen() || voices.length === 0) return null;
  const i = voices.findIndex((v) => v.id === chosen);
  const voice = voices[i];
  /* Past the last voice, and from one no longer offered, on to the next in line. */
  const next = voices[i + 1];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${voice ? `Arabic, then ${voice.language}` : "Arabic only"}. Change to ${next ? `Arabic, then ${next.language}` : "Arabic only"}`}
      hitSlop={4}
      onPress={() => {
        haptics.select();
        setSpoken(next?.id);
      }}
      style={style}
    >
      <Text variant="label" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color: voice ? on : soft, textAlign: "center" }}>
        {short ? (voice ? `+${voice.id.toUpperCase()}` : "AR") : voice ? `+ ${voice.language}` : "Arabic"}
      </Text>
    </Pressable>
  );
}
