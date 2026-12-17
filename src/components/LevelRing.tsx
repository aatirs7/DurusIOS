import type { StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

/*
  A shape that swells with the microphone level. The level lives in a shared
  value and is read only here, on the UI thread, so the screen around it is
  not redrawn ten times a second while listening (performance review, 16 Dec).
  opacity = base + level * gain, scale = from + level * grow.
*/
export function LevelRing({
  level,
  style,
  base,
  gain,
  from = 1,
  grow = 0,
}: {
  level: SharedValue<number>;
  style: StyleProp<ViewStyle>;
  base: number;
  gain: number;
  from?: number;
  grow?: number;
}) {
  const live = useAnimatedStyle(() => ({ opacity: base + level.value * gain, transform: [{ scale: from + level.value * grow }] }));
  return <Animated.View pointerEvents="none" style={[style, live]} />;
}
