import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState, Modal, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { create } from "zustand";

import { GlassButton } from "@/components/Glass";
import { PinGlyph } from "@/components/PinGlyph";
import { Text } from "@/components/Text";
import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { notePinIntroSeen, shouldShowPinIntro } from "@/lib/rating";
import { count } from "@/lib/usage";
import { surahForDisplay } from "@/quran/text";
import { useExtras } from "@/state/extras";
import { FONTS } from "@/theme/typography";
import { withAlpha } from "@/theme/tokens";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

/*
  A small announcement for pinning your place in a surah (owner, 25 Dec).
  Live for everyone: once, on a main tab, from the second day Durus is
  opened, never in the same sitting as the widgets announcement or the
  review ask, and never over a welcome still to be seen. The owner can
  still open it from Settings.
*/
/* After the widgets announcement's 2.5 seconds and before the review ask's four, so they claim the screen in that order. */
const WAIT_MS = 3200;

export const usePinIntro = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
/* The surah shown: Al-Ikhlas, short enough that each ayah fits one line. From the app's own Tanzil text, never typed in (owner, 25 Dec: "Make it the Quran show"). */
const SHOWN = 112;
const PINNED = 3;

/* The reader drawn small: its top bar, the surah's ayahs, and the pin going in above one of them. */
function MiniReader() {
  const theme = useTheme();
  const c = theme.colors;
  const still = useReducedMotion();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.value = withDelay(900, withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) }));
  }, [still, v]);
  const mark = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 6 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: v.value }));
  const ayahs = surahForDisplay(SHOWN).ayahs;
  const line = (k: number) => (
    <Text
      key={k}
      selectable={false}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
      style={{ fontFamily: FONTS.quran, fontSize: 17, lineHeight: 32, textAlign: "center", writingDirection: "rtl", color: k === PINNED ? c.ink : withAlpha(c.ink, 0.45) }}
    >
      {`${ayahs[k - 1]} ﴿${toArabicDigits(k)}﴾`}
    </Text>
  );
  return (
    <View style={{ width: 240, borderRadius: RADIUS.card, backgroundColor: c.surface, padding: space(1.5), gap: space(1.25) }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.surfaceSunk }} />
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.surfaceSunk, alignItems: "center", justifyContent: "center" }}>
          <PinGlyph color={c.ink} filled={false} size={15} />
          <Animated.View style={[{ position: "absolute" }, ring]}>
            <PinGlyph color={c.lapis} filled size={15} />
          </Animated.View>
        </View>
        <Text variant="label" color="inkSoft" numberOfLines={1} style={{ flex: 1, textAlign: "center", marginRight: 34 }}>
          Al-Ikhlas
        </Text>
      </View>
      <View>
        {line(1)}
        {line(2)}
      </View>
      <View style={{ gap: 2 }}>
        <Animated.View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }, mark]}>
          <PinGlyph color={c.lapis} filled size={13} />
          <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
            Your place
          </Text>
        </Animated.View>
        {line(PINNED)}
      </View>
      {line(4)}
    </View>
  );
}

function useComesOnce() {
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  const busy = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const clear = () => !done && !busyRef.current && MAIN_TABS.includes(at.current) && !usePinIntro.getState().open;
    const look = () => {
      clearTimeout(id);
      if (done) return;
      id = setTimeout(() => {
        if (!clear()) return;
        void shouldShowPinIntro().then((due) => {
          if (!due || !clear() || !claimFullScreen()) return;
          done = true;
          void notePinIntroSeen();
          count("pinIntro:shown");
          usePinIntro.getState().show();
        });
      }, WAIT_MS);
    };
    look();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
      else clearTimeout(id);
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, []);
}

export function PinIntro() {
  useComesOnce();
  const open = usePinIntro((s) => s.open);
  const hide = usePinIntro((s) => s.hide);
  const theme = useTheme();
  if (!open) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={hide} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: withAlpha(theme.colors.ink, 0.35), justifyContent: "center", paddingHorizontal: MARGIN }} accessibilityViewIsModal>
        <View style={{ borderRadius: RADIUS.card, backgroundColor: theme.colors.paper, padding: space(3), gap: space(2), alignItems: "center" }}>
          <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
            New in the reader
          </Text>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            Pin your place
          </Text>
          <MiniReader />
          <Text style={{ textAlign: "center" }}>Stopping in the middle of a surah? Tap the pin at the top. Next time you open that surah, it opens right where you left it.</Text>
          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            Tap it again to take the pin off.
          </Text>
          <View style={{ alignSelf: "stretch" }}>
            <GlassButton primary label="Got it" onPress={hide} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
