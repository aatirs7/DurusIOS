import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Path, RadialGradient, Stop, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { brightStars, lanterns, risers, scenery, skyLantern, twinkles } from "./art/moonlit";
import type { Scene } from "./types";

/*
  Moonlit garden, the one dark look: a crescent moon and its halo, stars, a
  night garden in misty layers along the foot and a cord of lanterns strung
  between two cypresses (all drawn once, as one still picture: ./art/moonlit).

  What moves is little and slow. Three stars twinkle and the four lanterns
  breathe, off one clock, and only on the screen in front. Fireflies drift
  through the garden. When a passage is memorized, paper lanterns rise from
  the foot of the screen into the sky and the stars come out brighter; then
  it rests.
*/
const A = SCENE_ART.moonlit;

function wrap(w: number, h: number, inner: string): string {
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
}

/* The context, not useIsFocused, which throws outside a navigator (tests, the root). */
function useFocused(): boolean {
  const nav = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => nav?.isFocused() ?? true);
  useEffect(() => {
    if (!nav) return;
    setFocused(nav.isFocused());
    const on = nav.addListener("focus", () => setFocused(true));
    const off = nav.addListener("blur", () => setFocused(false));
    return () => {
      on();
      off();
    };
  }, [nav]);
  return focused;
}

/* ---------- Scenery ---------- */

/* How long the one clock takes to come round. Every pace below is a whole number of turns, so the loop has no seam. */
const CLOCK = 24_000;

/* A lantern's light swelling and settling over the drawn lantern. */
function Pulse({ t, x, y, r, turns, phase }: { t: SharedValue<number>; x: number; y: number; r: number; turns: number; phase: number }) {
  const st = useAnimatedStyle(() => ({ opacity: 0.5 + 0.5 * Math.sin(t.value * 6.2832 * turns + phase) }));
  const id = `moonlit-pulse-${turns}`;
  return (
    <Animated.View testID="moonlit-pulse" pointerEvents="none" style={[{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2 }, st]}>
      <Svg width={r * 2} height={r * 2}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={A.glow} stopOpacity={0.4} />
            <Stop offset="0.4" stopColor={A.lantern} stopOpacity={0.13} />
            <Stop offset="1" stopColor={A.lantern} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/* A four point glint over a bright star, coming and going. */
function Twinkle({ t, x, y, r, turns, phase }: { t: SharedValue<number>; x: number; y: number; r: number; turns: number; phase: number }) {
  const st = useAnimatedStyle(() => {
    const s = 0.5 + 0.5 * Math.sin(t.value * 6.2832 * turns + phase);
    return { opacity: s * s };
  });
  const b = r * 5;
  const k = b * 0.2;
  return (
    <Animated.View testID="moonlit-twinkle" pointerEvents="none" style={[{ position: "absolute", left: x - b, top: y - b, width: b * 2, height: b * 2 }, st]}>
      <Svg width={b * 2} height={b * 2}>
        <Path d={`M${b} 0 Q${b + k} ${b - k} ${b * 2} ${b} Q${b + k} ${b + k} ${b} ${b * 2} Q${b - k} ${b + k} 0 ${b} Q${b - k} ${b - k} ${b} 0 Z`} fill={A.star} opacity={0.9} />
      </Svg>
    </Animated.View>
  );
}

function Breathing({ w, h }: { w: number; h: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: CLOCK, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(t);
  }, [t]);
  const ls = useMemo(() => lanterns(w, h), [w, h]);
  const ts = useMemo(() => twinkles(w, h), [w, h]);
  return (
    <>
      {ts.map((s, k) => (
        <Twinkle key={`s${k}`} t={t} x={s.x} y={s.y} r={s.r} turns={4 + k} phase={k * 2.1} />
      ))}
      {ls.map((l, k) => (
        <Pulse key={`l${k}`} t={t} x={l.x} y={l.cy} r={l.s * 6.2} turns={3 + (k % 2)} phase={k * 1.7} />
      ))}
    </>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const focused = useFocused();
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return (
    <View testID="moonlit-scenery" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SvgXml xml={xml} width={w} height={h} />
      {still || !focused ? null : <Breathing w={w} h={h} />}
    </View>
  );
}

/* ---------- Drift: fireflies ---------- */

const FLIES = 11;

/* Fixed, scattered fireflies in the garden: each wanders a short way upward, glowing up and dying away as it goes. */
const FLY = Array.from({ length: FLIES }, (_, k) => ({
  x: 0.06 + ((k * 0.618034 + 0.21) % 1) * 0.88,
  y: ((k * 0.381966 + 0.4) % 1),
  ms: 8000 + ((k * 3779) % 6000),
  delay: (k * 1373) % 7000,
  size: 2 + ((k * 31) % 5) * 0.3,
  roam: 12 + ((k * 17) % 4) * 5,
  blink: 2 + (k % 2),
  phase: (k * 2.399) % 6.2832,
}));

function Firefly({ k, w, h }: { k: number; w: number; h: number }) {
  const d = FLY[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v, d.delay, d.ms]);
  /* The garden's own strip: from a little over the middle down to just above the tab bar. */
  const top = h * 0.56;
  const x0 = d.x * w;
  const y0 = top + d.y * (h - 100 - top);
  const rise = h * 0.07;
  const { roam, blink, phase } = d;
  const st = useAnimatedStyle(() => {
    const p = v.value;
    /* Out at both ends of the loop, so the step back to the start is never seen. */
    const glow = Math.sin(p * 3.1416) * (0.62 + 0.38 * Math.sin(p * 6.2832 * blink + phase));
    return {
      opacity: glow,
      transform: [{ translateX: x0 + Math.sin(p * 6.2832 + phase) * roam }, { translateY: y0 - p * rise + Math.cos(p * 12.5664 + phase) * 6 }],
    };
  });
  const box = d.size * 5;
  return (
    <Animated.View testID="moonlit-firefly" pointerEvents="none" style={[{ position: "absolute", top: -box / 2, left: -box / 2, width: box, height: box, alignItems: "center", justifyContent: "center" }, st]}>
      <View style={{ position: "absolute", width: box, height: box, borderRadius: box / 2, backgroundColor: A.firefly, opacity: 0.16 }} />
      <View style={{ width: d.size, height: d.size, borderRadius: d.size / 2, backgroundColor: A.firefly }} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {FLY.map((_, k) => (
        <Firefly key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate: lanterns rise, the stars come out ---------- */

const RISE_MS = 4200;

/* One paper lantern climbing from under the foot of the screen to its place in the sky, smaller and fainter as it goes. */
function Riser({ p, x, y, s, rest, from, sway, h }: { p: SharedValue<number>; x: number; y: number; s: number; rest: number; from: number; sway: number; h: number }) {
  const xml = useMemo(() => wrap(s * 6, s * 6, skyLantern(s)), [s]);
  const climb = h + s * 6 - y;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - from) * 2));
    const e = 1 - Math.pow(1 - q, 3);
    return {
      opacity: 1 - (1 - rest) * e,
      transform: [{ translateX: sway * Math.sin(e * 3.1416) }, { translateY: (1 - e) * climb }, { scale: 1.45 - 0.45 * e }],
    };
  });
  return (
    <Animated.View testID="moonlit-riser" pointerEvents="none" style={[{ position: "absolute", left: x - s * 3, top: y - s * 3, width: s * 6, height: s * 6 }, st]}>
      <SvgXml xml={xml} width={s * 6} height={s * 6} />
    </Animated.View>
  );
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      p.value = 1;
      return;
    }
    p.value = withDelay(250, withTiming(1, { duration: RISE_MS, easing: Easing.linear }));
    return () => cancelAnimation(p);
  }, [still, p]);
  const garden = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  const out = useMemo(() => wrap(w, h, brightStars(w, h)), [w, h]);
  const rs = useMemo(() => risers(w, h), [w, h]);
  /* The stars come out over the second half of the climb. */
  const shine = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - 0.3) / 0.7));
    return { opacity: 1 - Math.pow(1 - q, 2) };
  });
  return (
    <View testID="moonlit-celebrate" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SvgXml xml={garden} width={w} height={h} />
      <Animated.View testID="moonlit-shine" pointerEvents="none" style={[StyleSheet.absoluteFill, shine]}>
        <SvgXml xml={out} width={w} height={h} />
      </Animated.View>
      {rs.map((r, k) => (
        <Riser key={k} p={p} x={r.x} y={r.y} s={r.s} rest={r.rest} from={r.from} sway={r.sway} h={h} />
      ))}
    </View>
  );
}

/* ---------- Icon: a crescent moon and a small star ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M18.2 15.6A7.6 7.6 0 1 1 8.4 5.8a6.2 6.2 0 0 0 9.8 9.8z" stroke={color} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
      <Path d="M17.6 3.4l.85 2.15 2.15.85-2.15.85-.85 2.15-.85-2.15-2.15-.85 2.15-.85z" fill={color} />
    </Svg>
  );
}

export const moonlit: Scene = { Scenery, Drift, Celebrate, Icon };
