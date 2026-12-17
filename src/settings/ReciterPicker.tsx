import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Group } from "@/components/Group";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { playRecitation, stopRecitation, useRecitation } from "@/lib/recitation";
import { RECITERS } from "@/quran/reciters";
import { ayahAudioUrl } from "@/quran/remote";
import { usePrefs } from "@/state/prefs";
import { space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

import { offlineRecitationAvailable } from "./OfflineRecitation";

/*
  Whose recitation plays (owner, 17 Dec). Choosing one streams it from then on;
  nothing is downloaded unless "Keep it on this phone" below is turned on for
  that voice. The small button plays Al-Faatiha 1:2 in it.
*/
export function ReciterPicker() {
  const theme = useTheme();
  const chosen = usePrefs((st) => st.reciterId) ?? 7;
  const setReciter = usePrefs((st) => st.setReciter);
  const rec = useRecitation();
  const [sample, setSample] = useState<number | null>(null);
  const playing = rec?.mode === "ayah" ? sample : null;
  useEffect(() => () => stopRecitation(), []);
  if (!offlineRecitationAvailable()) return null;
  return (
    <Group title="Reciter" footer="Recitations provided by Quran Foundation">
      {RECITERS.map((r) => {
        const on = r.id === chosen;
        return (
          <View key={r.id} style={{ flexDirection: "row", alignItems: "center" }}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (on) return;
                haptics.select();
                setReciter(r.id);
              }}
              style={{ flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", gap: space(1), paddingVertical: space(1) }}
            >
              <Text color={on ? "lapis" : "ink"}>{r.name}</Text>
              {on ? (
                <Svg width={16} height={16} viewBox="0 0 24 24">
                  <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={theme.colors.lapis} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </Svg>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={playing === r.id ? `Stop ${r.name}` : `Hear ${r.name}`}
              onPress={() => {
                haptics.select();
                if (playing === r.id) return stopRecitation();
                setSample(r.id);
                playRecitation("ayah", 1, 2, 2, () => ayahAudioUrl("1:2", r.id));
              }}
              style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path d={playing === r.id ? "M7.5 7.5h9v9h-9z" : "M8.5 5.5v13l10-6.5z"} stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
              </Svg>
            </Pressable>
          </View>
        );
      })}
    </Group>
  );
}
