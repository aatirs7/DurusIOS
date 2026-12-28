import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Group, LinkRow } from "@/components/Group";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { playRecitation, stopRecitation, useRecitation } from "@/lib/recitation";
import { RECITERS, reciterName } from "@/quran/reciters";
import { ayahAudioUrl } from "@/quran/remote";
import { SpokenPicker } from "@/settings/SpokenPicker";
import { usePrefs } from "@/state/prefs";
import { MARGIN, space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

import { canListen, listenToAyah } from "@/quran/listen";

/*
  Whose recitation plays (owner, 17 Dec). Choosing one streams it from then on;
  nothing is downloaded unless "Keep it on this phone" below is turned on for
  that voice. The small button plays Al-Faatiha 1:2 in it.
*/
/* The same choice in the reader's own sheet (owner, 17 Dec: "I don't see where I can switch the reciter"): one row with the name, the list under it when tapped. */
export function ReciterRow() {
  const [open, setOpen] = useState(false);
  const id = usePrefs((st) => st.reciterId) ?? 7;
  if (!canListen()) return null;
  if (open) return <ReciterPicker />;
  return (
    <Group title="Reciter">
      <LinkRow label={reciterName(id)} tone="ink" onPress={() => setOpen(true)} />
    </Group>
  );
}

/* The same list as a small sheet, from the line under a surah's title (owner, 17 Dec). Choosing puts it away. */
export function ReciterSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} maxHeight={0.7} accessibilityLabel="Choose a reciter">
      <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: MARGIN, paddingTop: space(1), paddingBottom: space(2), gap: space(2.5) }}>
        <SpokenPicker />
        <ReciterPicker onPick={onClose} />
      </ScrollView>
    </Sheet>
  );
}

export function ReciterPicker({ onPick }: { onPick?: () => void }) {
  const theme = useTheme();
  const chosen = usePrefs((st) => st.reciterId) ?? 7;
  const setReciter = usePrefs((st) => st.setReciter);
  const rec = useRecitation();
  const [sample, setSample] = useState<number | null>(null);
  const playing = rec?.mode === "ayah" ? sample : null;
  /* Closing the list ends its own sample, never the surah being listened to. */
  const sampling = useRef(false);
  sampling.current = playing !== null;
  useEffect(() => () => void (sampling.current && stopRecitation()), []);
  if (!canListen()) return null;
  return (
    <Group title="Reciter" footer="Tap a name to choose it, or the arrow to hear a sample. Audio from Quran Foundation and mp3quran.net.">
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
                onPick?.();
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
                if (r.cut) listenToAyah(1, 2, r.id);
                else playRecitation("ayah", 1, 2, 2, () => ayahAudioUrl("1:2", r.id));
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
