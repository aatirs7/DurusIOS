/* eslint-disable no-restricted-syntax -- painted illustration: petal colours are artwork, not UI tokens. */
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from "react-native-svg";

import type { FlowerKey } from "./store";

/*
  The four flowers to take into 2027, each a different one (owner, 31 Dec:
  "make them look more unique, and remove that shaded square"): a lily, a
  camellia, a dahlia and a lotus. Each is two pictures, the outer petals and
  the heart, so it can open.
*/
const around = (n: number, d: string, from = 0) => Array.from({ length: n }, (_, k) => ({ d, a: from + (k * 360) / n }));
function Ring({ list, fill, edge }: { list: { d: string; a: number }[]; fill: string; edge?: string }) {
  return (
    <>
      {list.map((x, k) => (
        <Path key={k} d={x.d} transform={`rotate(${x.a})`} fill={fill} stroke={edge} strokeWidth={edge ? 0.7 : 0} />
      ))}
    </>
  );
}
function Shade({ id, r, stops }: { id: string; r: number; stops: [number, string][] }) {
  return (
    <RadialGradient id={id} cx={0} cy={0} r={r} gradientUnits="userSpaceOnUse">
      {stops.map(([o, c]) => (
        <Stop key={o} offset={String(o)} stopColor={c} />
      ))}
    </RadialGradient>
  );
}

/* All in a box 100 across, the middle at 0. Petals point up. */
const LILY = "M0 0C-15 -12 -14 -32 0 -48C14 -32 15 -12 0 0Z";
const WIDE = (r: number, w: number) => `M0 0C${-w} ${-r * 0.3} ${-w * 1.05} ${-r} 0 ${-r}C${w * 1.05} ${-r} ${w} ${-r * 0.3} 0 0Z`;
const SPEAR = (r: number, w: number) => `M0 0C${-w} ${-r * 0.35} ${-w} ${-r * 0.72} 0 ${-r}C${w} ${-r * 0.72} ${w} ${-r * 0.35} 0 0Z`;

export function Outer({ k, id }: { k: FlowerKey; id: string }) {
  if (k === "hope")
    return (
      <>
        <Defs>
          <Shade id={`${id}a`} r={48} stops={[[0, "#F2D68A"], [0.3, "#FFF6DC"], [1, "#FFFFFF"]]} />
          <Shade id={`${id}b`} r={48} stops={[[0, "#E5C877"], [0.35, "#F6EAD0"], [1, "#F3EDE6"]]} />
        </Defs>
        <Ring list={around(3, LILY, 60)} fill={`url(#${id}b)`} edge="#E4D6BC" />
        <Ring list={around(3, LILY)} fill={`url(#${id}a)`} edge="#EADFC8" />
        <Ring list={around(6, "M0 -8L0 -38")} fill="none" edge="#E3CF9C" />
      </>
    );
  if (k === "patience")
    return (
      <>
        <Defs>
          <Shade id={`${id}a`} r={48} stops={[[0, "#C24E72"], [0.6, "#EC95AC"], [1, "#FBD0DA"]]} />
          <Shade id={`${id}b`} r={38} stops={[[0, "#B8446A"], [0.6, "#E98AA4"], [1, "#F8BFCD"]]} />
        </Defs>
        <Ring list={around(8, WIDE(48, 24))} fill={`url(#${id}a)`} edge="#EFA6B8" />
        <Ring list={around(7, WIDE(38, 20), 22)} fill={`url(#${id}b)`} edge="#E993AA" />
      </>
    );
  if (k === "gratitude")
    return (
      <>
        <Defs>
          <Shade id={`${id}a`} r={48} stops={[[0, "#C4641C"], [0.55, "#EE9E34"], [1, "#FCD068"]]} />
          <Shade id={`${id}b`} r={39} stops={[[0, "#C05C18"], [0.55, "#F2AC42"], [1, "#FFDD86"]]} />
        </Defs>
        <Ring list={around(18, SPEAR(48, 9))} fill={`url(#${id}a)`} edge="#E4932F" />
        <Ring list={around(16, SPEAR(39, 8), 10)} fill={`url(#${id}b)`} edge="#EBA13C" />
      </>
    );
  /* Peace: a lotus from the side, on its own still water. */
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}a`} cx={0} cy={24} r={62} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#F4EEFF" />
          <Stop offset="0.5" stopColor="#BBA6F2" />
          <Stop offset="1" stopColor="#8D74DC" />
        </RadialGradient>
      </Defs>
      <Ellipse cx={0} cy={31} rx={46} ry={7} fill="#8FA4E8" opacity={0.28} />
      <Ellipse cx={0} cy={31} rx={30} ry={4} fill="#C9D4FA" opacity={0.35} />
      <G transform="translate(0 26)">
        {[-78, 78, -56, 56, -33, 33].map((a) => (
          <Path key={a} d={SPEAR(48 - Math.abs(a) * 0.04, 13)} transform={`rotate(${a})`} fill={`url(#${id}a)`} stroke="#A790EA" strokeWidth={0.7} />
        ))}
      </G>
    </>
  );
}
export function Inner({ k, id }: { k: FlowerKey; id: string }) {
  if (k === "hope")
    return (
      <>
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <G key={a} transform={`rotate(${a + 30})`}>
            <Path d="M0 0Q3 -10 1 -19" stroke="#C9D48C" strokeWidth={1.3} fill="none" />
            <Ellipse cx={1} cy={-20.5} rx={3.1} ry={1.7} fill="#C9742B" />
          </G>
        ))}
        <Circle r={3.4} fill="#A9BF62" />
      </>
    );
  if (k === "patience")
    return (
      <>
        <Defs>
          <Shade id={`${id}c`} r={28} stops={[[0, "#A93860"], [0.7, "#E07C99"], [1, "#F2A9BB"]]} />
        </Defs>
        <Ring list={around(6, WIDE(28, 16), 8)} fill={`url(#${id}c)`} edge="#DD7F9A" />
        <Ring list={around(5, WIDE(19, 12), 40)} fill={`url(#${id}c)`} edge="#D06C8A" />
        <Ring list={around(4, WIDE(11, 8), 15)} fill="#C4547A" edge="#B2456A" />
        <Circle r={2.6} fill="#F7D27C" />
      </>
    );
  if (k === "gratitude")
    return (
      <>
        <Ring list={around(13, SPEAR(29, 7), 4)} fill="#F9C455" edge="#E89A35" />
        <Ring list={around(10, SPEAR(20, 6), 16)} fill="#FDDB84" edge="#EFAE48" />
        <Ring list={around(7, SPEAR(12, 4.5))} fill="#F0A33A" edge="#CF7C22" />
        <Circle r={3.6} fill="#9A4A14" />
      </>
    );
  return (
    <G transform="translate(0 26)">
      <Path d={SPEAR(50, 14)} fill={`url(#${id}a)`} stroke="#B7A3F0" strokeWidth={0.7} />
      {[-44, 44, -21, 21].map((a) => (
        <Path key={a} d={SPEAR(37, 12)} transform={`rotate(${a})`} fill={`url(#${id}a)`} stroke="#C9B9F6" strokeWidth={0.7} />
      ))}
      <Path d={SPEAR(30, 11)} fill="#F1EAFF" stroke="#CDBFF7" strokeWidth={0.7} />
      <Defs>
        <RadialGradient id={`${id}a`} cx={0} cy={0} r={52} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FBF8FF" />
          <Stop offset="0.55" stopColor="#D0C0F9" />
          <Stop offset="1" stopColor="#A78FEA" />
        </RadialGradient>
      </Defs>
    </G>
  );
}
const LIGHT: Record<FlowerKey, string> = { hope: "#FFF0C0", patience: "#F7A3B8", gratitude: "#FFC45E", peace: "#AFA0FF" };

/* Opens from a bud after `wait`, then lives: it sways on the page's own wind, and its heart turns against its petals. */
export function GardenFlower({ k, size, wait = 0, still, t }: { k: FlowerKey; size: number; wait?: number; still: boolean; t: SharedValue<number> }) {
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) g.value = withDelay(wait, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
  }, [g, wait, still]);
  const lotus = k === "peace";
  const seed = k.length * 1.3;
  const whole = useAnimatedStyle(() => {
    const now = still ? 0 : t.value + seed;
    return { opacity: Math.min(1, g.value * 2.5), transform: [{ translateY: Math.sin(now * 0.8) * 3 }, { rotate: `${Math.sin(now * 0.62) * (lotus ? 1.5 : 5) - (1 - g.value) * (lotus ? 0 : 70)}deg` }] };
  });
  const outer = useAnimatedStyle(() => ({ transform: [{ scale: 0.2 + 0.8 * g.value + (still ? 0 : 0.02 * Math.sin(t.value * 0.9 + seed)) }] }));
  const inner = useAnimatedStyle(() => ({ transform: [{ scale: 0.45 + 0.55 * g.value + (still ? 0 : 0.03 * Math.sin(t.value * 0.9 + seed + 1.4)) }, { rotate: `${lotus ? 0 : (1 - g.value) * 120 + (still ? 0 : Math.sin(t.value * 0.5 + seed) * 7)}deg` }] }));
  const light = useAnimatedStyle(() => ({ opacity: g.value * (still ? 0.5 : 0.45 + 0.15 * Math.sin(t.value * 1.1 + seed)) }));
  const box = [StyleSheet.absoluteFill, { transformOrigin: lotus ? "50% 76%" : "50% 50%" }] as const;
  const glow = size * 1.5;
  return (
    <Animated.View pointerEvents="none" style={[{ width: size, height: size }, whole]}>
      <Animated.View style={[{ position: "absolute", left: (size - glow) / 2, top: (size - glow) / 2 }, light]}>
        <Svg width={glow} height={glow} viewBox="-50 -50 100 100">
          <Defs>
            <RadialGradient id={`gf${k}l`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={LIGHT[k]} stopOpacity={0.75} />
              <Stop offset="1" stopColor={LIGHT[k]} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle r={50} fill={`url(#gf${k}l)`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[...box, outer]}>
        <Svg width={size} height={size} viewBox="-50 -50 100 100">
          <Outer k={k} id={`gf${k}o`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[...box, inner]}>
        <Svg width={size} height={size} viewBox="-50 -50 100 100">
          <Inner k={k} id={`gf${k}i`} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
