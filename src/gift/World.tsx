import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, interpolate, runOnJS, SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from "react-native-svg";

import { GIFT_SKY } from "@/theme/tokens";

import { deep, ground, horizon, lamps, moon, stars, veil, wisp, type Time } from "./art/sky";

/*
  The one world the welcome happens in (owner, 26 Dec: looking up should feel
  like looking up). A single camera, `cam`, runs from the horizon (0) to the
  high sky (1). Every layer answers it at its own depth: the skyline drops
  away, cloud rushes down past, three depths of stars slide at three speeds,
  and a great crescent moon comes down into view. `dawn` turns the night
  to sunrise for the way back down. The phone's own tilt moves the layers a
  little too, so the sky has depth in the hand.
*/
const G = GIFT_SKY;
const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

export type Tilt = { x: SharedValue<number>; y: SharedValue<number> };

/*
  How the phone is leaning, from gravity, smoothed, about -1 to 1 each way
  and always drifting back to rest at however it is being held. `onLift` is
  called once when it is raised towards the sky while `armed`.
*/
export function useTilt(armed: boolean, onLift: () => void): Tilt {
  const g = useAnimatedSensor(SensorType.GRAVITY, { interval: 33 });
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const rx = useSharedValue(9);
  const rz = useSharedValue(9);
  const lifted = useSharedValue(false);
  const on = useSharedValue(armed);
  useEffect(() => {
    on.value = armed;
  }, [armed, on]);
  useAnimatedReaction(
    () => g.sensor.value,
    (s) => {
      const size = Math.sqrt(s.x * s.x + s.y * s.y + s.z * s.z);
      if (!(size > 0)) return;
      const gx = s.x / size;
      const gz = s.z / size;
      /* 9 is no reading yet: start from however it is held. */
      if (rx.value === 9) {
        rx.value = gx;
        rz.value = gz;
      }
      const tx = Math.max(-1, Math.min(1, (gx - rx.value) * 2.2));
      const ty = Math.max(-1, Math.min(1, (gz - rz.value) * 2.2));
      x.value += (tx - x.value) * 0.16;
      y.value += (ty - y.value) * 0.16;
      if (on.value && !lifted.value && gz - rz.value > 0.42) {
        lifted.value = true;
        runOnJS(onLift)();
      }
      rx.value += (gx - rx.value) * 0.006;
      rz.value += (gz - rz.value) * 0.006;
    },
  );
  return { x, y };
}

/* ---------- Layers ---------- */

function Sky({ w, h, time }: { w: number; h: number; time: Time }) {
  const c = G[time];
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`gift-s-${time}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.top} />
          <Stop offset="0.5" stopColor={c.mid} />
          <Stop offset="0.8" stopColor={c.low} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#gift-s-${time})`} />
    </Svg>
  );
}

/* One depth of stars: a tall strip, further away the shorter its travel. */
function Field({ w, h, depth, cam, dawn, tilt }: { w: number; h: number; depth: 0 | 1 | 2; cam: SharedValue<number>; dawn: SharedValue<number>; tilt: Tilt }) {
  const travel = [0.3, 0.6, 1.05][depth] * h;
  const lean = [5, 11, 20][depth];
  const tall = h + travel;
  const wide = w + 40;
  const xml = useMemo(() => wrap(wide, tall, stars(wide, tall, depth)), [wide, tall, depth]);
  const st = useAnimatedStyle(() => ({ opacity: 1 - dawn.value, transform: [{ translateX: -20 + tilt.x.value * lean }, { translateY: -travel * (1 - cam.value) + tilt.y.value * lean }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: wide, height: tall }, st]}>
      <SvgXml xml={xml} width={wide} height={tall} />
    </Animated.View>
  );
}

function Deep({ w, h, cam, dawn, tilt, still }: { w: number; h: number; cam: SharedValue<number>; dawn: SharedValue<number>; tilt: Tilt; still: boolean }) {
  const wide = w + 40;
  /* Taller than the screen by its travel, so its lower edge is never seen. */
  const travel = h * 0.24;
  const tall = h + travel + 60;
  const xml = useMemo(() => wrap(wide, tall, deep(wide, tall)), [wide, tall]);
  /* The clouds of light brighten and dim, very slowly. */
  const b = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    b.value = withRepeat(withTiming(0.72, { duration: 7000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(b);
  }, [b, still]);
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, cam.value * 1.4) * (1 - dawn.value) * b.value, transform: [{ translateX: -20 + tilt.x.value * 3 }, { translateY: -30 - (1 - cam.value) * travel + tilt.y.value * 3 }, { scale: 1.12 - 0.12 * cam.value }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: wide, height: tall }, st]}>
      <SvgXml xml={xml} width={wide} height={tall} />
    </Animated.View>
  );
}

function Veil({ w, h, k, cam }: { w: number; h: number; k: number; cam: SharedValue<number> }) {
  const tall = Math.round(h * 0.7);
  const xml = useMemo(() => wrap(w, tall, veil(w, tall, 5 + k * 40)), [w, tall, k]);
  const st = useAnimatedStyle(() => ({
    opacity: Math.sin(Math.min(1, Math.max(0, cam.value)) * 3.1416),
    transform: [{ translateY: interpolate(cam.value, [0, 1], [-tall * (1.1 + k * 0.7), h * (1.25 + k * 0.5)]) }, { scaleY: 1 + 0.6 * Math.sin(cam.value * 3.1416) }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: w, height: tall }, st]}>
      <SvgXml xml={xml} width={w} height={tall} />
    </Animated.View>
  );
}

export const MOON_AT = 0.56;

/* One wisp of cloud crossing the moon, slowly, and away. */
function Wisp({ k, w, h }: { k: number; w: number; h: number }) {
  const wide = Math.round(w * [1.1, 0.8, 0.95][k]);
  const tall = Math.round(wide * 0.2);
  const xml = useMemo(() => wrap(wide, tall, wisp(wide, tall, 11 + k * 50)), [wide, tall, k]);
  const start = [0.35, 0.75, 0.08][k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: 52_000 + k * 14_000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(v);
  }, [k, v]);
  const st = useAnimatedStyle(() => {
    const q = (v.value + start) % 1;
    /* Out of sight at both ends, so the step back is never seen. */
    return { opacity: Math.min(1, Math.sin(q * 3.1416) * 1.6), transform: [{ translateX: -wide + q * (w + wide) }] };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: h * MOON_AT + w * [-0.1, 0.07, 0.17][k] - tall / 2, width: wide, height: tall }, st]}>
      <SvgXml xml={xml} width={wide} height={tall} />
    </Animated.View>
  );
}

/* The crescent, large, coming down into view as the camera climbs, with cloud drifting over it. No rings or charts round it (owner, 26 Dec: it looked like astrology). */
function Moon({ w, h, cam, dawn, tilt, still }: { w: number; h: number; cam: SharedValue<number>; dawn: SharedValue<number>; tilt: Tilt; still: boolean }) {
  /* Smaller on a short screen, so it does not crowd the places round it. */
  const m = Math.min(w * 1.12, h * 0.5);
  const xml = useMemo(() => wrap(m, m, moon(m)), [m]);
  const all = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (cam.value - 0.3) / 0.35)) * (1 - dawn.value), transform: [{ translateX: tilt.x.value * 14 }, { translateY: -(1 - cam.value) * h * 0.95 + tilt.y.value * 14 }] }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, all]}>
      <View style={{ position: "absolute", left: (w - m) / 2, top: h * MOON_AT - m / 2, width: m, height: m }}>
        <SvgXml xml={xml} width={m} height={m} />
      </View>
      {still ? null : [0, 1, 2].map((k) => <Wisp key={k} k={k} w={w} h={h} />)}
    </Animated.View>
  );
}

/* A shooting star now and then, once the camera is up. */
function Meteor({ w, h, k }: { w: number; h: number; k: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(2600 + k * 5200, withRepeat(withSequence(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), withDelay(9000 + k * 2500, withTiming(0, { duration: 0 }))), -1, false));
    return () => cancelAnimation(v);
  }, [k, v]);
  const x0 = w * [0.95, 0.5][k % 2];
  const y0 = h * [0.1, 0.2][k % 2];
  const st = useAnimatedStyle(() => ({
    opacity: v.value <= 0 || v.value >= 1 ? 0 : Math.sin(v.value * 3.1416),
    transform: [{ translateX: x0 - v.value * w * 0.75 }, { translateY: y0 + v.value * w * 0.42 }, { rotate: "-29.2deg" }, { scaleX: 0.3 + v.value }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: 110, height: 2 }, st]}>
      <Svg width={110} height={2}>
        <Defs>
          <LinearGradient id={`gift-met-${k}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={G.light.star} stopOpacity={1} />
            <Stop offset="1" stopColor={G.light.cool} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={110} height={2} rx={1} fill={`url(#gift-met-${k})`} />
      </Svg>
    </Animated.View>
  );
}

/* The skyline on the water. `lit` uncovers its lamps from the middle outward. */
function Ground({ w, h, cam, dawn, lit, tilt, still, day }: { w: number; h: number; cam: SharedValue<number>; dawn: SharedValue<number>; lit: SharedValue<number>; tilt: Tilt; still: boolean; day: boolean }) {
  const { tall } = ground(w);
  const xml = useMemo(() => ({ night: wrap(w, tall, horizon(w, "night")), lamps: wrap(w, tall, lamps(w)) }), [w, tall]);
  const dawnXml = useMemo(() => (day ? wrap(w, tall, horizon(w, "dawn")) : null), [day, w, tall]);
  const b = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    b.value = withRepeat(withTiming(0.78, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(b);
  }, [b, still]);
  const all = useAnimatedStyle(() => ({ transform: [{ translateY: cam.value * tall * 1.6 + tilt.y.value * -6 }, { translateX: tilt.x.value * -5 }, { scale: 1.03 + cam.value * 0.25 }] }));
  const open = useAnimatedStyle(() => ({ left: (w / 2) * (1 - lit.value), width: w * lit.value, opacity: b.value * (1 - dawn.value) }));
  const hold = useAnimatedStyle(() => ({ left: -(w / 2) * (1 - lit.value) }));
  /* The night drawing goes once the day covers it, or its violet glow muddies the sunrise. */
  const night = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, dawn.value - 0.6) / 0.4 }));
  const sun = useAnimatedStyle(() => ({ opacity: Math.min(1, dawn.value * 1.4) }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: h - tall, width: w, height: tall }, all]}>
      <Animated.View style={night}>
        <SvgXml xml={xml.night} width={w} height={tall} />
      </Animated.View>
      <Animated.View style={[{ position: "absolute", top: 0, height: tall, overflow: "hidden" }, open]}>
        <Animated.View style={[{ position: "absolute", top: 0, width: w, height: tall }, hold]}>
          <SvgXml xml={xml.lamps} width={w} height={tall} />
        </Animated.View>
      </Animated.View>
      {dawnXml ? (
        <Animated.View style={[StyleSheet.absoluteFill, sun]}>
          <SvgXml xml={dawnXml} width={w} height={tall} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export function World({ w, h, cam, dawn, lit, tilt, still, up, day }: { w: number; h: number; cam: SharedValue<number>; dawn: SharedValue<number>; lit: SharedValue<number>; tilt: Tilt; still: boolean; /* The camera is up, and stays. */ up: boolean; /* Sunrise is coming or here. */ day: boolean }) {
  const light = useDerivedValue(() => dawn.value);
  const sky = useAnimatedStyle(() => ({ opacity: light.value }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: G.night.top }]}>
      <Sky w={w} h={h} time="night" />
      <Deep w={w} h={h} cam={cam} dawn={dawn} tilt={tilt} still={still} />
      {([0, 1, 2] as const).map((d) => (
        <Field key={d} w={w} h={h} depth={d} cam={cam} dawn={dawn} tilt={tilt} />
      ))}
      {up && !still && !day ? [0, 1].map((k) => <Meteor key={k} k={k} w={w} h={h} />) : null}
      {day ? (
        <Animated.View style={[StyleSheet.absoluteFill, sky]}>
          <Sky w={w} h={h} time="dawn" />
        </Animated.View>
      ) : null}
      <Moon w={w} h={h} cam={cam} dawn={dawn} tilt={tilt} still={still} />
      <Veil w={w} h={h} k={0} cam={cam} />
      <Veil w={w} h={h} k={1} cam={cam} />
      <Ground w={w} h={h} cam={cam} dawn={dawn} lit={lit} tilt={tilt} still={still} day={day} />
    </View>
  );
}
