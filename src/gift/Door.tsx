import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Path, RadialGradient, Stop, SvgXml } from "react-native-svg";

import { GIFT_DOOR, GIFT_SKY, type PrivateKey } from "@/theme/tokens";

import { dhow, leafOf, plan, skyLantern, surround } from "./art/door";
import { ground, rnd } from "./art/sky";

/*
  The door her welcome opens with (owner, 27 Dec), and the evening behind it.
  Two leaves turn inward on their hinges with light coming round their
  edges; the tiled arch stays, so the view beyond is seen through her own
  doorway until she looks up and it falls away below.
*/

/* One leaf on its hinge. */
function Leaf({ side, w, h, looks, open }: { side: "left" | "right"; w: number; h: number; looks: readonly (PrivateKey | null)[]; open: SharedValue<number> }) {
  const left = side === "left";
  const half = w / 2;
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${half}" height="${h}" viewBox="${left ? 0 : half} 0 ${half} ${h}">${leafOf(w, h, side, looks)}</svg>`, [half, h, left, looks, side, w]);
  /* The hinge is at the arch's inner edge, not the screen's. */
  const hinge = plan(w, h).left * (w / 393);
  const st = useAnimatedStyle(() => ({ opacity: open.value >= 0.995 ? 0 : 1, transform: [{ perspective: 1000 }, { rotateY: `${(left ? 1 : -1) * 88 * open.value}deg` }] }));
  /* It darkens as it turns from the light. */
  const shade = useAnimatedStyle(() => ({ opacity: 0.55 * open.value }));
  return (
    <Animated.View style={[{ position: "absolute", left: left ? 0 : half, top: 0, width: half, height: h, transformOrigin: [left ? hinge : half - hinge, h * 0.5, 0], overflow: "hidden" }, st]}>
      <SvgXml xml={xml} width={half} height={h} />
      <Animated.View style={[{ position: "absolute", left: left ? hinge : 0, width: half - hinge, top: plan(w, h).spring * (w / 393), bottom: 60, backgroundColor: GIFT_DOOR.woodDeep }, shade]} />
    </Animated.View>
  );
}

/* Gold dust in the lamplight, rising slowly before the door. */
function Mote({ k, w, h }: { k: number; w: number; h: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withRepeat(withTiming(1, { duration: 9000 + rnd(k + 20) * 7000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(v);
  }, [k, v]);
  const x = w * (0.1 + rnd(k + 3) * 0.8);
  const from = h * (0.45 + rnd(k + 7) * 0.45);
  const size = 1.6 + rnd(k + 31) * 2.2;
  const begin = rnd(k + 50);
  const st = useAnimatedStyle(() => {
    const q = (v.value + begin) % 1;
    return { opacity: Math.sin(q * 3.1416) * 0.8, transform: [{ translateY: -q * h * 0.32 }, { translateX: Math.sin(q * 5 + begin * 6) * 12 }] };
  });
  return <Animated.View style={[{ position: "absolute", left: x, top: from, width: size, height: size, borderRadius: size / 2, backgroundColor: GIFT_DOOR.goldPale }, st]} />;
}

/* A star of light that catches on the gold for a moment, now here, now there. */
export function Glint({ k, of, x, y, size }: { k: number; of: number; x: number; y: number; size: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(600, withRepeat(withTiming(1, { duration: of * 900, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [of, v]);
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, 1 - Math.abs(v.value * of - k - 0.5) * 1.5);
    return { opacity: q, transform: [{ scale: 0.3 + 0.7 * q }] };
  });
  const c = size / 2;
  const t = size * 0.05;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: x - c, top: y - c, width: size, height: size }, st]}>
      <Svg width={size} height={size}>
        <Path d={`M${c} 0Q${c + t} ${c - t} ${size} ${c}Q${c + t} ${c + t} ${c} ${size}Q${c - t} ${c + t} 0 ${c}Q${c - t} ${c - t} ${c} 0z`} fill={GIFT_SKY.light.star} />
      </Svg>
    </Animated.View>
  );
}

/* The tiled arch by itself: round the door, and round the note at the end, so she finishes where she came in. */
export function Doorway({ w, h }: { w: number; h: number }) {
  const wall = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${surround(w, h)}</svg>`, [w, h]);
  return (
    <View testID="gift-doorway" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SvgXml xml={wall} width={w} height={h} />
    </View>
  );
}

export function Door({ w, h, looks, open, cam, shut, still }: { w: number; h: number; looks: readonly PrivateKey[]; open: SharedValue<number>; cam: SharedValue<number>; /* Not touched yet. */ shut: boolean; still: boolean }) {
  const p = plan(w, h);
  const sides = useMemo(() => ({ left: [looks[0] ?? null, looks[2] ?? null], right: [looks[1] ?? null, looks[3] ?? null] }), [looks]);
  const b = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    b.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(b);
  }, [b, still]);
  /* The camera goes through the arch and up: it grows and drops away. */
  const all = useAnimatedStyle(() => ({ opacity: cam.value > 0.6 ? 0 : 1, transform: [{ translateY: cam.value * h * 1.9 }, { scale: 1 + 0.02 * open.value + cam.value * 0.5 }] }));
  const lamp = useAnimatedStyle(() => ({ opacity: (0.1 + 0.4 * b.value) * (1 - open.value) }));
  const flood = useAnimatedStyle(() => ({ opacity: Math.min(1, open.value * 14) * (1 - open.value) * Math.max(0, 1 - open.value * 1.25), transform: [{ scaleX: 0.16 + open.value * 1.1 }] }));
  const S = w * 0.95;
  const F = h * 1.1;
  return (
    <Animated.View testID="gift-door" pointerEvents="none" style={[StyleSheet.absoluteFill, all]}>
      {/* The light behind it, let out as it opens. */}
      <Animated.View style={[{ position: "absolute", left: (w - S) / 2, top: p.mid * p.u - F / 2, width: S, height: F }, flood]}>
        <Svg width={S} height={F} viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="gift-flood" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={GIFT_DOOR.goldPale} stopOpacity={1} />
              <Stop offset="0.45" stopColor={GIFT_DOOR.lamp} stopOpacity={0.85} />
              <Stop offset="1" stopColor={GIFT_DOOR.ember} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill="url(#gift-flood)" />
        </Svg>
      </Animated.View>
      <Leaf side="left" w={w} h={h} looks={sides.left} open={open} />
      <Leaf side="right" w={w} h={h} looks={sides.right} open={open} />
      <Animated.View style={[{ position: "absolute", left: w * 0.1, top: p.apex * p.u, width: w * 0.8, height: (p.spring - p.apex) * p.u * 1.25 }, lamp]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="gift-lamp" cx="50%" cy="55%" r="50%">
              <Stop offset="0" stopColor={GIFT_DOOR.goldPale} stopOpacity={0.9} />
              <Stop offset="1" stopColor={GIFT_DOOR.lamp} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={55} r={50} fill="url(#gift-lamp)" />
        </Svg>
      </Animated.View>
      <Doorway w={w} h={h} />
      {shut && !still ? Array.from({ length: 14 }, (_, k) => <Mote key={k} k={k} w={w} h={h} />) : null}
    </Animated.View>
  );
}

/* ---------- The evening beyond ---------- */

function Lantern({ k, w, h, line, cam, lit, still }: { k: number; w: number; h: number; line: number; cam: SharedValue<number>; lit: SharedValue<number>; still: boolean }) {
  const near = rnd(k + 400);
  /* Every third goes up through the middle, and is gone before it reaches the words. */
  const low = k % 3 === 0;
  const s = 13 + near * near * 30;
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s * 1.35}" viewBox="0 0 ${s} ${s * 1.35}">${skyLantern(s, k)}</svg>`, [k, s]);
  const v = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    v.value = withRepeat(withTiming(1, { duration: (low ? 20_000 : 34_000) - near * (low ? 5_000 : 12_000), easing: Easing.linear }), -1, false);
    return () => cancelAnimation(v);
  }, [low, near, still, v]);
  const begin = (k * 0.618) % 1;
  /* To the sides more than the middle, where her name is written. */
  const lane = ((k * 0.381) % 1) * 0.32;
  const x = w * (low ? 0.24 + ((k * 0.273) % 1) * 0.52 : k % 2 ? 0.94 - lane : 0.06 + lane) - s / 2;
  const reach = low ? line - h * 0.435 - 148 : line - h * 0.06;
  const st = useAnimatedStyle(() => {
    const q = (v.value + begin) % 1;
    const rise = Math.min(1, Math.max(0, lit.value * 1.6 - begin * 0.6));
    return {
      opacity: rise * Math.min(1, q * 9) * Math.min(1, (1 - q) * 6) * Math.max(0, 1 - cam.value * 1.3),
      transform: [{ translateX: Math.sin(q * 6 + begin * 9) * 9 }, { translateY: line - q * reach + cam.value * h * (0.7 + near) }, { scale: 1.05 - q * 0.3 }],
    };
  });
  return (
    <Animated.View style={[{ position: "absolute", left: x, top: -s, width: s, height: s * 1.35 }, st]}>
      <SvgXml xml={xml} width={s} height={s * 1.35} />
    </Animated.View>
  );
}

function Boat({ w, line, k, cam, h, lit, still }: { w: number; line: number; k: number; cam: SharedValue<number>; h: number; lit: SharedValue<number>; still: boolean }) {
  const s = w * (k ? 0.09 : 0.16);
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${dhow(s)}</svg>`, [s]);
  const v = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    v.value = withTiming(1, { duration: 90_000, easing: Easing.out(Easing.quad) });
    return () => cancelAnimation(v);
  }, [still, v]);
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, lit.value * 1.5) * Math.max(0, 1 - cam.value * 2), transform: [{ translateX: (k ? -1 : 1) * v.value * w * 0.06 }, { translateY: cam.value * h * 0.8 }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: w * (k ? 0.72 : 0.09), top: line + w * (k ? 0.0 : 0.05) - s * (k ? 0.72 : 0.5), width: s, height: s }, st]}>
      <SvgXml xml={xml} width={s} height={s} />
    </Animated.View>
  );
}

/* Lanterns going up over the water, and two dhows on it, while she stands in the doorway. */
export function Evening({ w, h, cam, lit, still }: { w: number; h: number; cam: SharedValue<number>; lit: SharedValue<number>; still: boolean }) {
  const g = ground(w);
  const line = h - g.tall + g.line;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 27 }, (_, k) => (
        <Lantern key={k} k={k} w={w} h={h} line={line} cam={cam} lit={lit} still={still} />
      ))}
      <Boat k={1} w={w} h={h} line={line} cam={cam} lit={lit} still={still} />
      <Boat k={0} w={w} h={h} line={line} cam={cam} lit={lit} still={still} />
    </View>
  );
}
