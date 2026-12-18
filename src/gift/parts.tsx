import { useEffect, type ReactNode } from "react";
import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { haptics } from "@/lib/haptics";
import { space } from "@/theme/layout";
import type { Palette } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

/* Something that arrives: it fades in and rises a little, after `at` ms. Under `still` it is simply there. */
export function Arrive({ at = 0, ms = 900, still, style, children }: { at?: number; ms?: number; still: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      v.value = 1;
      return;
    }
    v.value = withDelay(at, withTiming(1, { duration: ms, easing: Easing.out(Easing.cubic) }));
  }, [at, ms, still, v]);
  const st = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 10 }] }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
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
