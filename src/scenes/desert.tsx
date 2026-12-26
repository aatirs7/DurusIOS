import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Stop, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { brightStars, glow, meteors, moonPhase, scenery, twinkles } from "./art/desert";
import type { Scene } from "./types";

/*
  Desert night (owner, 25 Dec): the open desert outside Dubai, deep in the
  night. The moon in its real phase, a faint Milky Way arching over a field of
  stars, and ranges of dunes with sharp moonlit crests, a Bedouin tent far off
  with a lamp at its door (all drawn once, as one still picture: ./art/desert).

  Scenery    the still drawing; the tent lamp breathing, a few stars
             twinkling in slow staggered breaths, and now and then a single
             shooting star across the top of the sky.
  Drift      a few glints of sand carried low across the dunes by the wind.
  Celebrate  a shower of shooting stars, the lamp warming to full, and then
             the sky rests brighter, its stars come out.
*/
const C = SCENE_ART.desert;

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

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

/* The still drawing, with tonight's moon. */
function Still({ w, h }: { w: number; h: number }) {
  const phase = useMemo(() => moonPhase(new Date()), []);
  const xml = useMemo(() => wrap(w, h, scenery(w, h, phase)), [w, h, phase]);
  return <SvgXml testID="desert-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The tent lamp's light, laid over the drawing: `v` is how bright, 0 to 1. */
function Lamp({ w, h, v }: { w: number; h: number; v: SharedValue<number> }) {
  const xml = useMemo(() => wrap(w, h, glow(w, h)), [w, h]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View testID="desert-lamp" pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <SvgXml xml={xml} width={w} height={h} />
    </Animated.View>
  );
}

/* ---------- Scenery ---------- */

/* How long the twinkles' clock takes to come round. Every pace is a whole number of turns, so the loop has no seam. */
const CLOCK = 30_000;

/* A four point glint over a bright star, coming and going in a slow breath. */
function Twinkle({ t, x, y, r, turns, phase }: { t: SharedValue<number>; x: number; y: number; r: number; turns: number; phase: number }) {
  const st = useAnimatedStyle(() => {
    const s = 0.5 + 0.5 * Math.sin(t.value * 6.2832 * turns + phase);
    return { opacity: s * s, transform: [{ scale: 0.7 + 0.3 * s }] };
  });
  const b = r * 5;
  const k = b * 0.2;
  return (
    <Animated.View testID="desert-twinkle" pointerEvents="none" style={[{ position: "absolute", left: x - b, top: y - b, width: b * 2, height: b * 2 }, st]}>
      <Svg width={b * 2} height={b * 2}>
        <Path d={`M${b} 0 Q${b + k} ${b - k} ${b * 2} ${b} Q${b + k} ${b + k} ${b} ${b * 2} Q${b - k} ${b + k} 0 ${b} Q${b - k} ${b - k} ${b} 0 Z`} fill={C.star} opacity={0.9} />
      </Svg>
    </Animated.View>
  );
}

/*
  One shooting star: a bright head with a fading tail, running `run` along
  angle `a` from (x, y). `p` is its own progress, 0 to 1: it brightens fast,
  fades out slowly, and is not seen at either end.
*/
function Meteor({ p, x, y, a, run, tail, k }: { p: SharedValue<number>; x: number; y: number; a: number; run: number; tail: number; k: number }) {
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, p.value));
    const o = q <= 0 || q >= 1 ? 0 : Math.min(1, q * 6) * (1 - q) * (1 - q * 0.3);
    return { opacity: o, transform: [{ translateX: q * run }] };
  });
  const id = `desert-meteor-${k}`;
  return (
    /* The run is laid along the angle by a still rotation; only the slide along it moves. */
    <View pointerEvents="none" style={{ position: "absolute", left: x, top: y, width: 0, height: 0, transform: [{ rotate: `${a}rad` }] }}>
      <Animated.View testID="desert-meteor" pointerEvents="none" style={[{ position: "absolute", left: -tail, top: -2, width: tail, height: 4 }, st]}>
        <Svg width={tail} height={4}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={C.meteor} stopOpacity={0} />
              <Stop offset="0.85" stopColor={C.meteor} stopOpacity={0.55} />
              <Stop offset="1" stopColor={C.meteor} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Path d={`M0 2 L${tail - 2} 0.9 Q${tail} 2 ${tail - 2} 3.1 Z`} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/* The rare shooting star of the still screen: one run of 1.4 s every 23 s, after a first wait. */
const METEOR_RUN = 1400;
const METEOR_GAP = 21_600;

function Living({ w, h, lamp }: { w: number; h: number; lamp: SharedValue<number> }) {
  const t = useSharedValue(0);
  const shot = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: CLOCK, easing: Easing.linear }), -1, false);
    lamp.value = withRepeat(withTiming(0.95, { duration: 4200, easing: Easing.inOut(Easing.sin) }), -1, true);
    shot.value = withDelay(
      7000,
      withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: METEOR_RUN, easing: Easing.out(Easing.quad) }), withDelay(METEOR_GAP, withTiming(1, { duration: 0 }))), -1, false),
    );
    return () => {
      cancelAnimation(t);
      cancelAnimation(lamp);
      cancelAnimation(shot);
    };
  }, [t, lamp, shot]);
  const ts = useMemo(() => twinkles(w, h), [w, h]);
  const m = useMemo(() => meteors(w, h)[0], [w, h]);
  return (
    <>
      {ts.map((s, k) => (
        <Twinkle key={k} t={t} x={s.x} y={s.y} r={s.r} turns={3 + (k % 4)} phase={k * 2.3} />
      ))}
      <Meteor p={shot} k={0} {...m} />
    </>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const focused = useFocused();
  /* The lamp breathes between half and nearly full; held steady under Reduce Motion or off screen. */
  const lamp = useSharedValue(0.6);
  const moving = !still && focused;
  useEffect(() => {
    if (!moving) lamp.value = 0.6;
  }, [moving, lamp]);
  return (
    <View testID="desert-scenery-root" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Still w={w} h={h} />
      <Lamp w={w} h={h} v={lamp} />
      {moving ? <Living w={w} h={h} lamp={lamp} /> : null}
    </View>
  );
}

/* ---------- Drift: sand on the wind ---------- */

const GRAINS = 10;

/* Fixed, scattered glints of sand: each blown left to right low over the dunes, lifting and settling a little as it goes. */
const GRAIN = Array.from({ length: GRAINS }, (_, k) => ({
  x: -0.1 + ((k * 0.618034 + 0.13) % 1) * 0.5,
  y: 0.66 + ((k * 0.381966 + 0.2) % 1) * 0.22,
  run: 0.55 + ((k * 7) % 5) * 0.1,
  ms: 7000 + ((k * 2711) % 5000),
  delay: (k * 1913) % 9000,
  size: 1.4 + ((k * 31) % 5) * 0.25,
  lift: 6 + ((k * 17) % 4) * 4,
  phase: (k * 2.399) % 6.2832,
}));

function Grain({ k, w, h }: { k: number; w: number; h: number }) {
  const d = GRAIN[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const y0 = d.y * h;
  const run = d.run * w;
  const { lift, phase } = d;
  const st = useAnimatedStyle(() => {
    const p = v.value;
    /* Out at both ends of the loop, glinting as it tumbles. */
    const o = Math.sin(p * 3.1416) * (0.55 + 0.45 * Math.sin(p * 31.4 + phase));
    return {
      opacity: Math.max(0, o),
      transform: [{ translateX: x0 + p * run }, { translateY: y0 - Math.sin(p * 3.1416) * lift + Math.sin(p * 9.42 + phase) * 2 }],
    };
  });
  const box = d.size * 5;
  return (
    <Animated.View testID="desert-grain" pointerEvents="none" style={[{ position: "absolute", top: -box / 2, left: -box / 2, width: box, height: box, alignItems: "center", justifyContent: "center" }, st]}>
      <View style={{ position: "absolute", width: box, height: box, borderRadius: box / 2, backgroundColor: C.glint, opacity: 0.12 }} />
      <View style={{ width: d.size, height: d.size, borderRadius: d.size / 2, backgroundColor: C.glint }} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {GRAIN.map((_, k) => (
        <Grain key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate: a shower of shooting stars, then the sky rests bright ---------- */

const MOMENT = 4200;

/* When in the moment each shooting star sets off, and how much of it its run takes. */
const SHOWER = [0.02, 0.12, 0.2, 0.3, 0.38, 0.47, 0.56].map((from, k) => ({ from, span: 0.26 + (k % 3) * 0.04 }));

function Shower({ w, h }: { w: number; h: number }) {
  const ms = useMemo(() => meteors(w, h), [w, h]);
  return (
    <>
      {ms.map((m, k) => (
        <ShowerStar key={k} k={k} m={m} />
      ))}
    </>
  );
}

function ShowerStar({ k, m }: { k: number; m: ReturnType<typeof meteors>[number] }) {
  const { from, span } = SHOWER[k];
  /* Its own progress: an eased run over its own stretch of the moment. */
  const own = useSharedValue(0);
  useEffect(() => {
    own.value = withDelay(from * MOMENT, withTiming(1, { duration: span * MOMENT, easing: Easing.out(Easing.quad) }));
    return () => cancelAnimation(own);
  }, [own, from, span]);
  return <Meteor p={own} k={k + 1} {...m} />;
}

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  const t = useSharedValue(still ? 1 : 0);
  const lamp = useSharedValue(still ? 1 : 0.6);
  useEffect(() => {
    if (still) {
      t.value = 1;
      lamp.value = 1;
      return;
    }
    t.value = withTiming(1, { duration: MOMENT, easing: Easing.linear });
    lamp.value = withDelay(600, withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.cubic) }));
    return () => {
      cancelAnimation(t);
      cancelAnimation(lamp);
    };
  }, [still, t, lamp]);
  const out = useMemo(() => wrap(w, h, brightStars(w, h)), [w, h]);
  /* The stars come out over the second half, as the shower passes. */
  const shine = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (t.value - 0.35) / 0.65));
    return { opacity: 1 - Math.pow(1 - q, 2) };
  });
  return (
    <View testID="desert-celebrate" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Still w={w} h={h} />
      <Lamp w={w} h={h} v={lamp} />
      <Animated.View testID="desert-shine" pointerEvents="none" style={[StyleSheet.absoluteFill, shine]}>
        <SvgXml xml={out} width={w} height={h} />
      </Animated.View>
      {still ? null : <Shower w={w} h={h} />}
    </View>
  );
}

/* ---------- Icon: a crescent over a dune line ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M15.6 3.2a5.6 5.6 0 1 0 4.6 8.4 4.4 4.4 0 0 1-4.6-8.4z" stroke={color} strokeWidth={1.5} fill="none" strokeLinejoin="round" />
      <Path d="M2.5 19.5c3.2-3.4 6.2-4.6 9.2-2.6 1.4.9 2.6.9 3.8-.2 1.6-1.4 3.6-1.6 6-.4" stroke={color} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export const desert: Scene = { Scenery, Drift, Celebrate, Icon };
