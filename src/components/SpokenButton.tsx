import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { canListen } from "@/quran/listen";
import { useSpokenVoices } from "@/quran/spoken";
import { usePrefs } from "@/state/prefs";
import { RADIUS, space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

/*
  "Translation", filled when it is said after each ayah and dim when it is not
  (owner, 29 Dec: "Arabic" and "+ English" did not say what they were). The
  speaker tells it from the reader's own Translation button, which is the
  written one. `short` is for the mushaf, whose bar has two more buttons
  beside it: the word small, under the speaker.
*/
export function SpokenLabel({ on, voice, short }: { on: boolean; voice?: string; short?: boolean }) {
  const { colors: c } = useTheme();
  const color = on ? c.paper : c.inkFaint;
  const speaker = (
    <Svg width={14} height={14} viewBox="0 0 24 24">
      <Path d={`M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z${on ? "M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4" : ""}`} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
  if (short)
    return (
      <View style={{ width: 50, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.lapis : undefined }}>
        {speaker}
        <Text variant="label" numberOfLines={1} maxFontSizeMultiplier={1} style={{ color, fontSize: 9, lineHeight: 12, letterSpacing: 0, textAlign: "center" }}>
          {voice ? `Transl. ${voice}` : "Translation"}
        </Text>
      </View>
    );
  return (
    <View style={{ height: 36, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: RADIUS.pill, paddingHorizontal: space(1.25), backgroundColor: on ? c.lapis : undefined }}>
      {speaker}
      <Text variant="label" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ color, textAlign: "center" }}>
        {voice ? `Translation ${voice}` : "Translation"}
      </Text>
    </View>
  );
}

/*
  Turns the spoken translation on and off, also while listening, which goes on
  from where it is. With Urdu turned on in Settings a tap goes round: English,
  Urdu, off; only then does it say which. Not there while the server offers no
  voice.
*/
export function SpokenButton({ short }: { short?: boolean }) {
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
      accessibilityLabel={`Spoken translation: ${voice ? voice.language : "off"}. ${next ? `Turn on ${next.language}` : "Turn off"}`}
      accessibilityState={{ selected: !!voice }}
      hitSlop={4}
      onPress={() => {
        haptics.select();
        setSpoken(next?.id);
      }}
    >
      <SpokenLabel on={!!voice} short={short} voice={voice && voices.length > 1 ? voice.id.toUpperCase() : undefined} />
    </Pressable>
  );
}
