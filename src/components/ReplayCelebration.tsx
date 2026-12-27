import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PassMoment } from "@/components/PassMoment";
import { Text } from "@/components/Text";
import { countRange } from "@/quran/status";
import { SURAHS } from "@/quran/tanzil";
import { useStatusMaps } from "@/state/quranStatus";
import { space } from "@/theme/layout";

/*
  Seeing the celebration again (owner, 18 Dec: "if I've already memorized
  the surah, if I click that surah on Mark a Surah, there should be a button
  to replay celebration").

  The same full screen as passing the test (PassMoment), for a surah that is
  memorized whole, with today's count of memorized surahs. It only shows:
  nothing is marked, counted or dated, and nothing is asked afterwards.
*/

/* Whether every ayah of the surah is memorized now, and how many surahs are. */
function useMemorized(surah: number | null): { whole: boolean; surahs: number } {
  const { memorized } = useStatusMaps();
  const all = (x: { start: number; ayahs: number }) => countRange(memorized, x.start, x.start + x.ayahs) === x.ayahs;
  if (surah === null) return { whole: false, surahs: 0 };
  return { whole: all(SURAHS[surah - 1]), surahs: SURAHS.filter(all).length };
}

/*
  The celebration over the whole screen, above any sheet it is shown from
  (mount it inside that sheet). It fades in by itself over what is behind,
  so the layer that carries it is clear and does not animate.
*/
export function CelebrationReplay({ surah, onClose }: { surah: number | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { whole, surahs } = useMemorized(surah);
  if (surah === null || !whole) return null;
  const x = SURAHS[surah - 1];
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {/* PassMoment reaches space(6) above its place, to cover the test sheet's grabber. Set down by as much, it is the window exactly, so its flowers stand on the true bottom edge. */}
      <View style={{ position: "absolute", top: space(6), left: 0, right: 0, bottom: 0 }}>
        <PassMoment
          eyebrow="You memorized"
          arabic={x.ar}
          name={`Surah ${x.en}`}
          line={`${surahs} of 114 surahs memorized`}
          action="Done"
          onAction={onClose}
          bottom={insets.bottom + space(1)}
        />
      </View>
    </Modal>
  );
}

/* The quiet way to it, for a sheet about one surah. Not there unless the whole surah is memorized. */
export function ReplayCelebration({ surah }: { surah: number }) {
  const [open, setOpen] = useState(false);
  const { whole } = useMemorized(surah);
  if (!whole) return null;
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={{ alignSelf: "center", paddingVertical: space(1.5) }}>
        <Text color="lapis">Replay celebration</Text>
      </Pressable>
      {open ? <CelebrationReplay surah={surah} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
