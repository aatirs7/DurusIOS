import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from "react-native-svg";

import { GIFT_SKY } from "@/theme/tokens";

import { ground, horizon, lamps, stars, type Time } from "./art/sky";

/*
  The shore beyond the door: all of her places on one skyline, at night when
  the door opens and at sunrise before the ayah (`dawn`). The phone's own
  tilt moves the layers a little, so it has depth in the hand.
*/
const G = GIFT_SKY;
const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

export type Tilt = { x: SharedValue<number>; y: SharedValue<number> };

/*
  How the phone is leaning, from gravity, smoothed, about -1 to 1 each way
  and always drifting back to rest at however it is being held.
*/
export function useTilt(): Tilt {
  const g = useAnimatedSensor(SensorType.GRAVITY, { interval: 33 });
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const rx = useSharedValue(9);
  const rz = useSharedValue(9);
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

/* One depth of stars. */
function Field({ w, h, depth, dawn, tilt }: { w: number; h: number; depth: 0 | 1 | 2; dawn: SharedValue<number>; tilt: Tilt }) {
  const lean = [5, 11, 20][depth];
  const tall = h + 40;
  const wide = w + 40;
  const xml = useMemo(() => wrap(wide, tall, stars(wide, tall, depth)), [wide, tall, depth]);
  const st = useAnimatedStyle(() => ({ opacity: 1 - dawn.value, transform: [{ translateX: -20 + tilt.x.value * lean }, { translateY: -20 + tilt.y.value * lean }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: wide, height: tall }, st]}>
      <SvgXml xml={xml} width={wide} height={tall} />
    </Animated.View>
  );
}

/* The skyline on the water. `lit` uncovers its lamps from the middle outward. */
function Ground({ w, h, dawn, lit, tilt, still, day }: { w: number; h: number; dawn: SharedValue<number>; lit: SharedValue<number>; tilt: Tilt; still: boolean; day: boolean }) {
  const { tall } = ground(w);
  const xml = useMemo(() => ({ night: wrap(w, tall, horizon(w, "night")), lamps: wrap(w, tall, lamps(w)) }), [w, tall]);
  const dawnXml = useMemo(() => (day ? wrap(w, tall, horizon(w, "dawn")) : null), [day, w, tall]);
  const b = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    b.value = withRepeat(withTiming(0.78, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(b);
  }, [b, still]);
  const all = useAnimatedStyle(() => ({ transform: [{ translateY: tilt.y.value * -6 }, { translateX: tilt.x.value * -5 }, { scale: 1.03 }] }));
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

export function World({ w, h, dawn, lit, tilt, still, day }: { w: number; h: number; dawn: SharedValue<number>; lit: SharedValue<number>; tilt: Tilt; still: boolean; /* Sunrise is coming or here. */ day: boolean }) {
  const light = useDerivedValue(() => dawn.value);
  const sky = useAnimatedStyle(() => ({ opacity: light.value }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden", backgroundColor: G.night.top }]}>
      <Sky w={w} h={h} time="night" />
      {([0, 1, 2] as const).map((d) => (
        <Field key={d} w={w} h={h} depth={d} dawn={dawn} tilt={tilt} />
      ))}
      {day ? (
        <Animated.View style={[StyleSheet.absoluteFill, sky]}>
          <Sky w={w} h={h} time="dawn" />
        </Animated.View>
      ) : null}
      <Ground w={w} h={h} dawn={dawn} lit={lit} tilt={tilt} still={still} day={day} />
    </View>
  );
}
