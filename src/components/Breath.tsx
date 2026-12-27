import { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { FlowerGround } from "@/components/FlowerGround";
import { SceneGround, type Words } from "@/scenes/SceneGround";
import { isPrivateKey } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  A slow breathing light behind the search page: soft washes, lapis above,
  a soft blue-grey below (no yellow, per the owner) and teal at the side, swelling and settling every five to
  eight seconds, out of step with each other, clearly visible but calm. Calm, never busy. It sits behind everything and
  never wraps glass, so its fading is safe. Under Reduce Motion it holds still.
*/

function Wash({ id, color, size, top, left, period, delay, peak }: { id: string; color: string; size: number; top: number; left: number; period: number; delay: number; peak: number }) {
  const still = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    const id = setTimeout(() => {
      t.value = withRepeat(withTiming(1, { duration: period, easing: Easing.inOut(Easing.sin) }), -1, true);
    }, delay);
    return () => {
      clearTimeout(id);
      cancelAnimation(t);
    };
  }, [still, t, period, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.3 + 0.7 * t.value,
    transform: [{ scale: 0.82 + 0.3 * t.value }],
  }));
  const r = size / 2;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top, left, width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={peak} />
            <Stop offset="0.6" stopColor={color} stopOpacity={peak * 0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/* In the Flower theme the washes give way to the garden: sky, tiles, meadow and petals (./FlowerGround). */
/* `frost`: Flower only, veils the meadow while text runs over it (Search results). */
/* `words`: private looks only, softens the picture where words sit straight on it (scenes/SceneGround). */
export function Breath({ calm = false, frost = false, words }: { calm?: boolean; frost?: boolean; words?: Words }) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  if (isPrivateKey(theme.key)) return <SceneGround look={theme.key} dark={theme.dark} calm={calm} frost={frost} words={words} />;
  if (theme.key === "flower") return <FlowerGround calm={calm} frost={frost} />;
  const big = Math.round(Math.max(width, height) * 0.9);
  /* Light paper washes a soft tint out, so day gets the stronger one; night
     was already easy to see at 0.34. */
  const peak = theme.dark ? 0.34 : 0.62;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Wash id="breathLapis" color={theme.colors.lapis} size={big} top={-big * 0.38} left={-big * 0.25} period={5200} delay={0} peak={peak} />
      <Wash id="breathMist" color={theme.colors.inkSoft} size={big * 0.85} top={height - big * 0.62} left={width - big * 0.6} period={6400} delay={1400} peak={peak * 0.8} />
      <Wash id="breathTeal" color={theme.colors.verdigris} size={big * 0.55} top={height * 0.38} left={-big * 0.3} period={7800} delay={2800} peak={peak * 0.6} />
    </View>
  );
}
