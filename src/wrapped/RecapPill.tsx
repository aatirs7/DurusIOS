/* eslint-disable no-restricted-syntax -- painted illustration: the evening garden's colours are artwork, not UI tokens. */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { ChipGlitter } from "@/components/ChipGlitter";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { useBarakah } from "@/state/barakah";
import { usePrefs } from "@/state/prefs";
import { useSession } from "@/state/session";
import { useTimeSpent } from "@/state/timeSpent";
import { FONTS } from "@/theme/typography";

import { inSeason, YEAR } from "./figures";
import { petals } from "./scenes";
import { useWrapped, useWrappedOpen, wrappedGate } from "./store";

/*
  The way back into the recap (owner, 1 Jan: "a little watch your 2026 recap
  pill under today's ayat, make it look special"). A strip of the garden at
  dusk, with its flowers at both ends and a light that passes over it. In
  January, for those who began in 2026: the phone keeps reading days for 60
  days, so later the recap would be missing some.
*/
export const RECAP_H = 46;
const W = 274;

/* Began in 2026, and it is January 2027. `now` comes from the page, so it goes away by itself. */
export function useRecap(now: Date): boolean {
  const first = `${YEAR + 1}-01-01`;
  const start = new Date(YEAR + 1, 0, 1).getTime();
  const old = (x: unknown) => (typeof x === "number" ? x < start : typeof x === "string" && x < first);
  const session = useSession((s) => s._hydrated && old(s.onboardedAt));
  const read = usePrefs((s) => s._hydrated && Object.keys(s.readLog ?? {}).some(old));
  const spent = useTimeSpent((s) => s._hydrated && (old(s.since) || Object.keys(s.days).some(old)));
  const barakah = useBarakah((s) => s._hydrated && old(s.since));
  return wrappedGate.live && inSeason(now) && (session || read || spent || barakah);
}

/* Opened by hand, so it need not come by itself after. */
export function openRecap() {
  useWrapped.setState({ seen: true });
  useWrappedOpen.setState({ open: true, style: undefined, whose: "mine" });
}

const FLOWERS: { x: number; y: number; r: number; petal: string; heart: string; turn: number }[] = [
  { x: 17, y: 37, r: 13, petal: "#F4B3C2", heart: "#FBE3A2", turn: 10 },
  { x: 37, y: 45, r: 9, petal: "#FFF3DF", heart: "#F0B94A", turn: 40 },
  { x: 4, y: 20, r: 8, petal: "#C3B1F1", heart: "#FFF3DF", turn: 0 },
  { x: 258, y: 38, r: 13, petal: "#F8CB55", heart: "#8A5526", turn: 20 },
  { x: 238, y: 46, r: 9, petal: "#F4B3C2", heart: "#FFF3DF", turn: 0 },
  { x: 271, y: 19, r: 8, petal: "#FFF3DF", heart: "#F0B94A", turn: 30 },
];

function Garden() {
  return (
    <Svg width={W} height={RECAP_H} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="recapSky" x1="0" y1="0" x2="1" y2="0.35">
          <Stop offset="0" stopColor="#2F2A66" />
          <Stop offset="0.5" stopColor="#6A4488" />
          <Stop offset="1" stopColor="#A24F78" />
        </LinearGradient>
        <RadialGradient id="recapGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFD58A" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFD58A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={W} height={RECAP_H} fill="url(#recapSky)" />
      <Circle cx={250} cy={46} r={62} fill="url(#recapGlow)" />
      <Path d={[[62, 9], [98, 38], [131, 7], [168, 40], [203, 9], [222, 30], [47, 25]].map(([x, y]) => `M${x - 0.9} ${y}a.9 .9 0 1 0 1.8 0a.9 .9 0 1 0 -1.8 0`).join("")} fill="#FFF3DF" opacity={0.6} />
      <Path d="M14 46Q16 30 2 10M34 46Q40 40 50 37M262 46Q262 30 273 12M240 46Q232 40 225 39" stroke="#6FA27A" strokeWidth={1.8} strokeLinecap="round" fill="none" />
      {FLOWERS.map((f) => (
        <G key={`${f.x}`}>
          <Path d={petals(f.x, f.y, f.r, 7, 0.22, f.turn)} fill={f.petal} />
          <Circle cx={f.x} cy={f.y} r={f.r * 0.27} fill={f.heart} />
        </G>
      ))}
    </Svg>
  );
}

/* `on`: the screen is in sight. It glitters until it has been watched from here or come by itself. */
export function RecapPill({ on }: { on: boolean }) {
  const still = useReducedMotion();
  const seen = useWrapped((s) => s.seen);
  const [down, setDown] = useState(false);
  const clock = useSharedValue(0);
  useEffect(() => {
    if (still || !on) return;
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [still, on, clock]);
  /* The light crosses in the first part of each round, then the pill rests. */
  const light = useAnimatedStyle(() => ({ transform: [{ translateX: -90 + Math.min(1, clock.value / 0.42) * 400 }, { skewX: "-18deg" }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Watch your ${YEAR} recap`}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={() => {
        haptics.select();
        openRecap();
      }}
      style={{ width: W, height: RECAP_H, transform: [{ scale: down ? 0.97 : 1 }] }}
    >
      {seen ? null : <ChipGlitter on={on} radius={RECAP_H} />}
      <View style={{ flex: 1, borderRadius: RECAP_H / 2, overflow: "hidden", borderWidth: 1, borderColor: "#F4C7D0" }}>
        <View style={{ position: "absolute", top: -1, left: -1 }}>
          <Garden />
        </View>
        {still ? null : (
          <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: 64 }, light]}>
            <Svg width={64} height={RECAP_H}>
              <Defs>
                <LinearGradient id="recapLight" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFF3DF" stopOpacity={0} />
                  <Stop offset="0.5" stopColor="#FFF3DF" stopOpacity={0.34} />
                  <Stop offset="1" stopColor="#FFF3DF" stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width={64} height={RECAP_H} fill="url(#recapLight)" />
            </Svg>
          </Animated.View>
        )}
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 }}>
          <Svg width={11} height={12} viewBox="0 0 11 12">
            <Path d="M1.5 1.2v9.6L10 6Z" fill="#FFF3DF" stroke="#FFF3DF" strokeWidth={1.6} strokeLinejoin="round" />
          </Svg>
          <Text maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontFamily: FONTS.uiMedium, fontSize: 15, lineHeight: 20, color: "#FFF9EE" }}>
            {`Watch your ${YEAR} recap`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
