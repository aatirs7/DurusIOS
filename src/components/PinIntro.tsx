import { useEffect } from "react";
import { Modal, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { create } from "zustand";

import { GlassButton } from "@/components/Glass";
import { PinGlyph } from "@/components/PinGlyph";
import { Text } from "@/components/Text";
import { withAlpha } from "@/theme/tokens";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

/*
  A small announcement for pinning your place in a surah (owner, 25 Dec).
  Preview only for now: opened from the owner's Settings, never by itself.
*/
export const usePinIntro = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

/* The reader drawn small: its top bar, a few lines, and the pin going in on one of them. */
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
  const bar = (w: number, strong = false) => <View style={{ alignSelf: "center", width: `${w}%`, height: 8, borderRadius: 4, backgroundColor: withAlpha(c.ink, strong ? 0.28 : 0.12) }} />;
  return (
    <View style={{ width: 220, borderRadius: RADIUS.card, backgroundColor: c.surface, padding: space(1.5), gap: space(1.25) }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.surfaceSunk }} />
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.surfaceSunk, alignItems: "center", justifyContent: "center" }}>
          <PinGlyph color={c.ink} filled={false} size={15} />
          <Animated.View style={[{ position: "absolute" }, ring]}>
            <PinGlyph color={c.lapis} filled size={15} />
          </Animated.View>
        </View>
        <View style={{ flex: 1, height: 10, marginHorizontal: space(1.5), borderRadius: 5, backgroundColor: c.surfaceSunk }} />
      </View>
      {bar(80)}
      {bar(64)}
      <View style={{ gap: 6 }}>
        <Animated.View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }, mark]}>
          <PinGlyph color={c.lapis} filled size={13} />
          <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
            Your place
          </Text>
        </Animated.View>
        {bar(86, true)}
        {bar(58, true)}
      </View>
      {bar(72)}
    </View>
  );
}

export function PinIntro() {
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
