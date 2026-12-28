import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { SceneGround } from "@/scenes/SceneGround";
import { THEMES, type PrivateKey } from "@/theme/tokens";

export const CROSS = 1100;

/* One look, fading in over whatever was there. */
export function Layer({ look, still }: { look: PrivateKey; still: boolean }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(1, { duration: still ? 0 : CROSS, easing: Easing.inOut(Easing.sin) });
  }, [still, v]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <SceneGround look={look} dark={THEMES[look].dark} />
    </Animated.View>
  );
}
