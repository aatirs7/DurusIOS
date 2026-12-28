import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import { pauseRecitation, resumeRecitation, useRecitation } from "@/lib/recitation";
import { hearAyah } from "@/quran/listen";
import type { QfAyah } from "@/quran/qf";
import { useTranslationId } from "@/quran/written";
import { usePrefs } from "@/state/prefs";
import { useTheme } from "@/theme/useTheme";

const PLAY = "M8 5.5v13l10.5-6.5z";
const PAUSE = "M9 6.5v11M15 6.5v11";

/*
  Play under each ayah of the reader, beside its loop (owner, 18 Dec: "there's
  no way to listen to this ayah unless I zoom in"). It plays that one ayah in
  the chosen voice and stops, as the speaker in the long-press card does, on
  the same player; while it plays it is a pause. It listens to the recitation
  itself, so the row around it is not drawn again.
*/
export function AyahPlay({ surah, ayah, audio, soft, style }: { surah: number; ayah: number; audio?: QfAyah["audio"]; soft: string; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const rec = useRecitation();
  const translationId = useTranslationId();
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const onThis = !!rec && rec.mode === "ayah" && rec.surah === surah && rec.ayah === ayah;
  const sounding = onThis && rec.playing;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sounding ? `Pause ayah ${ayah}` : `Play ayah ${ayah}`}
      accessibilityState={{ selected: sounding }}
      onPress={() => {
        haptics.select();
        if (onThis) return rec.playing ? pauseRecitation() : resumeRecitation();
        hearAyah(surah, ayah, { translationId, reciterId, audio, page: true });
      }}
      hitSlop={{ top: 10, bottom: 10, left: 0, right: 10 }}
      style={[style, sounding && { backgroundColor: theme.colors.lapisWash }]}
    >
      <Svg width={15} height={15} viewBox="0 0 24 24">
        <Path d={sounding ? PAUSE : PLAY} stroke={onThis ? theme.colors.lapis : soft} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}
