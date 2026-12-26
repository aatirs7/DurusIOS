import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Path, Rect, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { flare, light, lightBox, lights, lamps, layout, scenery, type Lamp } from "./art/lanterns";
import type { Scene } from "./types";

/*
  Lantern night (25 Dec): an evening street in an old souk. Strings of pierced
  brass fanous lanterns swag in from the top corners, and more hang in the
  striped arches of a stone arcade along the foot, with a minaret and domes
  dark against the night beyond (all drawn once: ./art/lanterns).

  Scenery    the still drawing, its lanterns on a low ember. When the look
             first appears the lanterns are kindled one by one, the arcade
             first and then the strings from the corners inward; after that
             each one's glow breathes on its own slow rhythm. They never
             swing. Under Reduce Motion, or off the front screen, the
             lanterns simply stand lit.
  Drift      a dozen warm motes rising from the shops into the night.
  Celebrate  every lantern flares to full in a wave across the strings,
             left to right, then rests lit.
*/
const A = SCENE_ART.lanterns;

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

/* How bright the lanterns stand when nothing moves. */
const REST = 0.86;

/* Every lantern's light at once, held still. */
function AllLit({ w, h, level, testID }: { w: number; h: number; level: number; testID: string }) {
  const xml = useMemo(() => wrap(w, h, lights(w, h)), [w, h]);
  return (
    <View testID={testID} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: level }]}>
      <SvgXml xml={xml} width={w} height={h} />
    </View>
  );
}

/* ---------- Scenery ---------- */

/* One clock for the breathing; every pace is a whole number of turns, so the loop has no seam. */
const CLOCK = 36_000;
/* The gap between one lantern catching and the next. */
const STEP = 240;
/* Kindled once a session: coming back to the screen, the lanterns are already lit. */
let kindled = false;

/* One lantern's light: dark until its turn comes, then caught, then breathing. */
function Glow({ l, t, on, k }: { l: Lamp; t: SharedValue<number>; on: SharedValue<number>; k: number }) {
  const box = useMemo(() => lightBox(l), [l]);
  const xml = useMemo(() => wrap(box.w, box.h, light(l)), [l, box]);
  const order = l.order;
  const turns = 3 + (k % 4);
  const phase = (k * 2.399) % 6.2832;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, on.value - order));
    const caught = q * q * (3 - 2 * q);
    return { opacity: caught * (0.8 + 0.2 * Math.sin(t.value * 6.2832 * turns + phase)) };
  });
  return (
    <Animated.View testID="lanterns-glow" pointerEvents="none" style={[{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h }, st]}>
      <SvgXml xml={xml} width={box.w} height={box.h} />
    </Animated.View>
  );
}

function Kindling({ w, h }: { w: number; h: number }) {
  const ls = useMemo(() => lamps(w, h), [w, h]);
  const count = ls.length;
  const t = useSharedValue(0);
  const on = useSharedValue(kindled ? count + 1 : 0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: CLOCK, easing: Easing.linear }), -1, false);
    if (!kindled) {
      kindled = true;
      on.value = withDelay(500, withTiming(count + 1, { duration: (count + 1) * STEP, easing: Easing.linear }));
    }
    return () => {
      cancelAnimation(t);
      cancelAnimation(on);
      on.value = count + 1;
    };
  }, [t, on, count]);
  return (
    <>
      {ls.map((l, k) => (
        <Glow key={k} l={l} t={t} on={on} k={k} />
      ))}
    </>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const focused = useFocused();
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return (
    <View testID="lanterns-scenery" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SvgXml xml={xml} width={w} height={h} />
      {still || !focused ? <AllLit w={w} h={h} level={REST} testID="lanterns-lit" /> : <Kindling w={w} h={h} />}
    </View>
  );
}

/* ---------- Drift: warm motes rising ---------- */

const MOTES = 12;

/* Fixed, scattered motes: each rises a short way from the shop fronts, warming up and dying away as it goes. */
const MOTE = Array.from({ length: MOTES }, (_, k) => ({
  x: 0.05 + ((k * 0.618034 + 0.17) % 1) * 0.9,
  y: (k * 0.381966 + 0.3) % 1,
  ms: 9000 + ((k * 3779) % 7000),
  delay: (k * 1373) % 8000,
  size: 1.6 + ((k * 31) % 5) * 0.32,
  roam: 6 + ((k * 17) % 4) * 3,
  phase: (k * 2.399) % 6.2832,
}));

function Mote({ k, w, h }: { k: number; w: number; h: number }) {
  const d = MOTE[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v, d.delay, d.ms]);
  /* From the shop floors up to about the parapet, never into the words above it. */
  const L = layout(w, h);
  const x0 = d.x * w;
  const y0 = L.G - 6 - d.y * (L.G - L.spring) * 0.8;
  const rise = Math.max(30, (y0 - L.P) * 0.9);
  const { roam, phase } = d;
  const st = useAnimatedStyle(() => {
    const p = v.value;
    /* Out at both ends of the loop, so the step back to the start is never seen. */
    const glow = Math.sin(p * 3.1416);
    return {
      opacity: glow * 0.9,
      transform: [{ translateX: x0 + Math.sin(p * 3.1416 + phase) * roam }, { translateY: y0 - p * rise }],
    };
  });
  const box = d.size * 5;
  return (
    <Animated.View testID="lanterns-mote" pointerEvents="none" style={[{ position: "absolute", top: -box / 2, left: -box / 2, width: box, height: box, alignItems: "center", justifyContent: "center" }, st]}>
      <View style={{ position: "absolute", width: box, height: box, borderRadius: box / 2, backgroundColor: A.mote, opacity: 0.18 }} />
      <View style={{ width: d.size, height: d.size, borderRadius: d.size / 2, backgroundColor: A.mote }} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {MOTE.map((_, k) => (
        <Mote key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate: a wave of light across the strings ---------- */

const MOMENT = 4200;

/* One lantern's flare: a bloom that swells as the wave reaches it and settles back. */
function Flare({ l, p }: { l: Lamp; p: SharedValue<number> }) {
  const f = useMemo(() => flare(l), [l]);
  const xml = useMemo(() => wrap(f.size, f.size, f.xml), [f]);
  /* The wave crosses left to right through the first two thirds of the moment. */
  const from = 0.05 + l.along * 0.5;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - from) / 0.36));
    const b = Math.sin(q * 3.1416);
    return { opacity: b, transform: [{ scale: 0.7 + 0.4 * b }] };
  });
  return (
    <Animated.View testID="lanterns-flare" pointerEvents="none" style={[{ position: "absolute", left: f.x, top: f.y, width: f.size, height: f.size }, st]}>
      <SvgXml xml={xml} width={f.size} height={f.size} />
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
    p.value = withDelay(200, withTiming(1, { duration: MOMENT, easing: Easing.linear }));
    return () => cancelAnimation(p);
  }, [still, p]);
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  const ls = useMemo(() => lamps(w, h), [w, h]);
  return (
    <View testID="lanterns-celebrate" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SvgXml xml={xml} width={w} height={h} />
      <AllLit w={w} h={h} level={1} testID="lanterns-full" />
      {still ? null : ls.map((l, k) => <Flare key={k} l={l} p={p} />)}
    </View>
  );
}

/* ---------- Icon: a fanous lantern ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={2.6} r={1.3} stroke={color} strokeWidth={1.4} fill="none" />
      <Path d="M8.6 7.6Q8.8 4.6 12 4.2Q15.2 4.6 15.4 7.6Z" stroke={color} strokeWidth={1.4} strokeLinejoin="round" fill="none" />
      <Rect x={7.8} y={7.6} width={8.4} height={1.2} rx={0.4} fill={color} />
      <Path d="M8.4 8.8L7.4 14.2L9.6 18.4H14.4L16.6 14.2L15.6 8.8M7.4 14.2H16.6M10.6 8.8L10.2 14.2L11 18.4M13.4 8.8L13.8 14.2L13 18.4" stroke={color} strokeWidth={1.4} strokeLinejoin="round" fill="none" />
      <Path d="M10.6 18.4L12 21.6L13.4 18.4" stroke={color} strokeWidth={1.4} strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export const lanterns: Scene = { Scenery, Drift, Celebrate, Icon };
