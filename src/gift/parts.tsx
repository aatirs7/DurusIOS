import { useEffect, type ReactNode } from "react";
import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { haptics } from "@/lib/haptics";
import { space } from "@/theme/layout";
import { GIFT_SKY, withAlpha, type Palette } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

/* Something that comes into the light where it is, after `at` ms; it does not slide (owner, 26 Dec). Under `still` it is simply there. */
export function Arrive({ at = 0, ms = 900, still, style, children }: { at?: number; ms?: number; still: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      v.value = 1;
      return;
    }
    v.value = withDelay(at, withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) }));
  }, [at, ms, still, v]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}

/* The welcome's own button: a hairline of gold round dark glass, or round pale light at sunrise. */
export function Gilt({ label, onPress, dawn = false, solid = false }: { label: string; onPress: () => void; dawn?: boolean; /* Nothing shows through it. */ solid?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => ({ alignSelf: "center", minWidth: 176, height: 54, borderRadius: 27, paddingHorizontal: space(4), alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: dawn ? GIFT_SKY.ink.dawnSoft : GIFT_SKY.light.gold, backgroundColor: withAlpha(dawn ? GIFT_SKY.dawn.ember : GIFT_SKY.night.top, solid ? 1 : dawn ? 0.55 : 0.6), opacity: pressed ? 0.7 : 1 })}
    >
      <Text maxFontSizeMultiplier={1.15} style={{ fontFamily: FONTS.uiMedium, fontSize: 18, lineHeight: 26, color: dawn ? GIFT_SKY.ink.dawn : GIFT_SKY.light.goldPale, textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}

/* The gift's one button: a soft pill in the look's own surface and ink. */
export function Pill({ label, c, onPress }: { label: string; c: Palette; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptics.select();
        onPress();
      }}
      style={({ pressed }) => ({ alignSelf: "center", minWidth: 200, height: 52, borderRadius: 26, paddingHorizontal: space(4), alignItems: "center", justifyContent: "center", backgroundColor: c.surface, opacity: pressed ? 0.8 : 1 })}
    >
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: c.ink, textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}
