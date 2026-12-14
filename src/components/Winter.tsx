import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { FLOWER_SKY, WINTER } from "@/theme/tokens";

/*
  Winter over the Flower theme (owner, 14 Dec: "the same flower background,
  just add some winterness to it, like snow on the flowers", to look at and
  keep or drop). With it on, FlowerGround draws a cooler, paler dawn, slow
  sparse snow in place of the petals, a cap of snow on each flower head, a
  low drift along the foot of the meadow and a little frost at the top of
  the glass.

  To turn it off, set WINTER_ON to false. Nothing else changes.
*/
export const WINTER_ON = false;

/* The sky the Flower ground paints: winter's when on, the usual dawn when off. */
export const GROUND_SKY = WINTER_ON ? WINTER.sky : FLOWER_SKY;

export const FLAKES = 14;

/* Fixed, scattered flakes: slow (16 to 26 s down the screen), small, each with its own sway. */
const FLAKE = Array.from({ length: FLAKES }, (_, k) => ({
  x: ((k * 0.618034 + 0.13) % 1) * 1.04 - 0.02,
  ms: 16000 + ((k * 3779) % 10000),
  delay: (k * 1931) % 14000,
  size: 2.2 + ((k * 31) % 7) * 0.45,
  swing: 10 + ((k * 17) % 4) * 5,
  pace: 6.283 * (1 + (k % 3)),
}));

/* One snowflake: a soft white dot with a faint halo, drifting down and swaying as it goes. */
export function Snowflake({ k, w, h }: { k: number; w: number; h: number }) {
  const d = FLAKE[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const fall = h + 40;
  const swing = d.swing;
  const pace = d.pace;
  const style = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.92 : 0,
    transform: [{ translateX: x0 + Math.sin(v.value * pace + x0) * swing }, { translateY: -20 + v.value * fall }],
  }));
  const box = d.size * 4;
  return (
    <Animated.View testID="winter-flake" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, style]}>
      <Svg width={box} height={box}>
        <Circle cx={box / 2} cy={box / 2} r={d.size * 1.8} fill={WINTER.snow} opacity={0.28} />
        <Circle cx={box / 2} cy={box / 2} r={d.size} fill={WINTER.snow} />
      </Svg>
    </Animated.View>
  );
}

/*
  A thin drift of snow along the very foot of the screen, over the bottoms of
  the stems: low rounded hummocks, a cold shade along the crest. Static.
*/
export function SnowDrift({ w, h }: { w: number; h: number }) {
  const dh = Math.round(h * 0.06);
  const hump = (x: number) => dh * (0.42 + 0.16 * Math.sin(x * 0.021) + 0.1 * Math.sin(x * 0.053 + 1.3));
  const steps = 24;
  const pts = Array.from({ length: steps + 1 }, (_, i) => {
    const x = (w * i) / steps;
    return `${x.toFixed(1)} ${hump(x).toFixed(1)}`;
  });
  const crest = `M${pts.join(" L")}`;
  const body = `${crest} L${w} ${dh} L0 ${dh} Z`;
  return (
    <View testID="winter-drift" pointerEvents="none" style={{ position: "absolute", left: 0, bottom: 0, width: w, height: dh }}>
      <Svg width={w} height={dh}>
        <Path d={body} fill={WINTER.shade} transform="translate(0 -2)" />
        <Path d={body} fill={WINTER.snow} />
      </Svg>
    </View>
  );
}

/* A breath of frost along the top of the glass, fading out a fifth of the way down. Static. */
export function TopFrost({ w, h }: { w: number; h: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="winterFrost" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={WINTER.frost} stopOpacity={0.32} />
            <Stop offset="0.2" stopColor={WINTER.frost} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#winterFrost)" />
      </Svg>
    </View>
  );
}
