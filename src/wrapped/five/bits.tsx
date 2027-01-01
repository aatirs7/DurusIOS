import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";

import { Arabic } from "@/components/Arabic";
import { Text } from "@/components/Text";
import { arabicLine } from "@/lib/arabicLine";
import { haptics } from "@/lib/haptics";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import type { Ink } from "../kit";

/* What the newer versions share: a clock, a button to hold, and a surah's name. */

/* Seconds, for what flows; `stir` above 0 makes it run faster. */
export function useClock(still: boolean, stir?: SharedValue<number>): SharedValue<number> {
  const t = useSharedValue(0);
  useFrameCallback((f) => {
    t.value += Math.min(50, f.timeSincePreviousFrame ?? 16) * 0.001 * (1 + (stir ? stir.value : 0) * 4);
  }, !still);
  return t;
}

/* Fills while held and drains when let go; full, it goes off once. A screen reader's tap fills it at once. */
export function Hold({ label, ms = 1100, p, bg, fill, ink, onFull }: { label: string; ms?: number; p: SharedValue<number>; bg: string; fill: string; ink: string; onFull: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [w, setW] = useState(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const full = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    haptics.hold();
    onFull();
  };
  const down = () => {
    haptics.select();
    p.value = withTiming(1, { duration: ms, easing: Easing.linear });
    timer.current = setTimeout(full, ms);
  };
  const up = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    p.value = withTiming(0, { duration: 350 });
  };
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: (p.value - 1) * w }] }));
  const tap = () => {
    p.value = 1;
    full();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityActions={[{ name: "activate" }]}
      onAccessibilityAction={tap}
      onAccessibilityTap={tap}
      onPressIn={down}
      onPressOut={up}
      hitSlop={12}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ borderRadius: 30, height: 60, minWidth: 190, paddingHorizontal: space(4), overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: bg }}
    >
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, width: w, backgroundColor: fill }, bar]} />
      <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 18, color: ink, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}

/* A surah's name in Arabic, large, whatever its length. */
export function Name({ ar, ink, size = 64 }: { ar: string; ink: string; size?: number }) {
  const z = ar.length > 9 ? size * 0.76 : size;
  return (
    <Arabic variant="title" allowFontScaling={false} style={{ alignSelf: "stretch", color: ink, textAlign: "center", fontSize: z, lineHeight: Math.round(z * 1.8) }}>
      {arabicLine(ar)}
    </Arabic>
  );
}
export function Small({ children, ink }: { children: ReactNode; ink: Ink }) {
  return <Text style={{ fontSize: 14, lineHeight: 20, color: ink.soft, textAlign: "center" }}>{children}</Text>;
}
/* Words that change in place with a plain fade. */
export function Fade({ k, still, wait = 250, children }: { k: string | number; still: boolean; wait?: number; children: ReactNode }) {
  return (
    <Animated.View key={k} entering={still ? undefined : FadeIn.delay(wait).duration(500)} exiting={still ? undefined : FadeOut.duration(180)} style={{ alignItems: "center", alignSelf: "stretch", gap: space(1.5) }}>
      {children}
    </Animated.View>
  );
}
