import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Path, RadialGradient, Stop, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { back, beacons, BOAT, boat, BOAT_REST, BOAT_SIZE, front, GLEAM_GROUPS, gleams, glints, layout, LIGHT_GROUPS, lights, wave, WAVE_BANDS, wheel } from "./art/chicago";
import { Fireworks, type Shell } from "./Fireworks";
import type { Scene } from "./types";

/*
  Chicago lakefront (owner, 25 Dec), a dark look: blue hour over the lake,
  the skyline across the water, a pier with a great lit wheel, and prairie
  grasses on the near shore. The drawing is art/chicago; this file lays it
  on the screen and gives it what moves:

  Scenery    windows come on and go across the towers, group by group; their
             long reflections shimmer on the lake; the wheel turns, once in
             two minutes; a sailboat crosses; the red beacons on the four
             antennas breathe. All of it runs off one clock, which stops
             where it is when the screen is left and goes on from there.
  Drift      a few seeds of light carried on the lake breeze, glints that
             catch on the water, and now and then fireworks, two or three
             and then a long quiet (owner, 26 Dec; Fireworks.tsx).
  Celebrate  the skyline lights up in a wave from left to right, with its
             reflection, while the wheel turns a little and a full show of
             fireworks goes up; then it rests.
*/
const C = SCENE_ART.chicago;
const TAU = 6.28319;

/* A piece of the drawing, cropped to the box at x, y, in the whole drawing's coordinates. */
const crop = (x: number, y: number, wd: number, ht: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${wd}" height="${ht}" viewBox="${x} ${y} ${wd} ${ht}">${body}</svg>`;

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

/* Seconds, counting on while `run`. A day is longer than any one screen is looked at. */
const DAY = 86_400;
function useClock(run: boolean): SharedValue<number> {
  const t = useSharedValue(0);
  useEffect(() => {
    if (!run) return;
    t.value = withTiming(t.value + DAY, { duration: DAY * 1000, easing: Easing.linear });
    return () => cancelAnimation(t);
  }, [run, t]);
  return t;
}

/* ---------- The still layers ---------- */

function Back({ w, h }: { w: number; h: number }) {
  const xml = useMemo(() => crop(0, 0, w, h, back(w, h)), [w, h]);
  return <SvgXml testID="chicago-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The wheel's legs and the near shore: only the lower part of the window, where they stand. */
function Front({ w, h }: { w: number; h: number }) {
  const top = Math.floor(h * 0.6);
  const xml = useMemo(() => crop(0, top, w, h - top, front(w, h)), [w, h, top]);
  return <SvgXml testID="chicago-front" xml={xml} width={w} height={h - top} pointerEvents="none" style={{ position: "absolute", left: 0, top, width: w, height: h - top }} />;
}

/* ---------- The living parts ---------- */

/* One group of windows, coming on and going on its own slow beat. Held half lit under Reduce Motion. */
function Windows({ t, w, h, g, still }: { t: SharedValue<number>; w: number; h: number; g: number; still: boolean }) {
  const L = layout(w, h);
  const top = Math.floor(L.top);
  const tall = Math.ceil(L.horizon) - top;
  const xml = useMemo(() => crop(0, top, w, tall, lights(w, h, g)), [w, h, g, top, tall]);
  const beat = TAU / (26 + g * 5);
  const phase = g * 1.9;
  const st = useAnimatedStyle(() => {
    if (still) return { opacity: 0.6 };
    /* Eased, so a window rests lit and rests dark, and passes slowly between. */
    const v = 0.5 + 0.5 * Math.sin(t.value * beat + phase);
    return { opacity: 0.06 + 0.94 * v * v * (3 - 2 * v) };
  });
  return (
    <Animated.View testID="chicago-windows" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: tall }, st]}>
      <SvgXml xml={xml} width={w} height={tall} />
    </Animated.View>
  );
}

/* One third of the strokes in the lights' reflections. The thirds brighten in turn, so the columns shimmer down the lake. */
function Shimmer({ t, w, h, g }: { t: SharedValue<number>; w: number; h: number; g: number }) {
  const L = layout(w, h);
  const top = Math.floor(L.horizon);
  const tall = Math.ceil(L.span * 1.06);
  const xml = useMemo(() => crop(0, top, w, tall, gleams(w, h, g)), [w, h, g, top, tall]);
  const beat = TAU / (5.6 + g * 1.3);
  const phase = g * 2.1;
  const st = useAnimatedStyle(() => {
    const v = 0.5 + 0.5 * Math.sin(t.value * beat + phase);
    return { opacity: v * v * 0.9 };
  });
  return (
    <Animated.View testID="chicago-shimmer" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: tall }, st]}>
      <SvgXml xml={xml} width={w} height={tall} />
    </Animated.View>
  );
}

/* A pair of red beacons at the tips of one tower's antennas, slowly breathing. */
function Beacons({ t, w, h, pair }: { t: SharedValue<number>; w: number; h: number; pair: number }) {
  const { u } = layout(w, h);
  const [a, b] = beacons(w, h).slice(pair * 2, pair * 2 + 2);
  const r = 5 * u;
  const left = Math.min(a.x, b.x) - r;
  const top = Math.min(a.y, b.y) - r;
  const wd = Math.abs(a.x - b.x) + r * 2;
  const ht = Math.abs(a.y - b.y) + r * 2;
  const phase = pair * 2.4;
  const st = useAnimatedStyle(() => {
    const v = 0.5 + 0.5 * Math.sin(t.value * 1.15 + phase);
    return { opacity: v * v };
  });
  const id = `chicago-beacon-${pair}`;
  return (
    <Animated.View testID="chicago-beacons" pointerEvents="none" style={[{ position: "absolute", left, top, width: wd, height: ht }, st]}>
      <Svg width={wd} height={ht}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={C.beacon} stopOpacity={0.75} />
            <Stop offset="0.35" stopColor={C.beacon} stopOpacity={0.25} />
            <Stop offset="1" stopColor={C.beacon} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {[a, b].map((q, k) => (
          <Circle key={`g${k}`} cx={q.x - left} cy={q.y - top} r={r} fill={`url(#${id})`} />
        ))}
        {[a, b].map((q, k) => (
          <Circle key={`d${k}`} cx={q.x - left} cy={q.y - top} r={u * 0.85} fill={C.beacon} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/* The wheel at its place on the pier, turned by `deg` degrees. */
function Wheel({ w, h, deg }: { w: number; h: number; deg: SharedValue<number> }) {
  const { x, y, r } = layout(w, h).wheel;
  const xml = useMemo(() => crop(0, 0, r * 2, r * 2, wheel(r)), [r]);
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${deg.value}deg` }] }));
  return (
    <Animated.View testID="chicago-wheel" pointerEvents="none" style={[{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2 }, st]}>
      <SvgXml xml={xml} width={r * 2} height={r * 2} />
    </Animated.View>
  );
}

/* The sailboat, `at` of the way along its crossing: 0 is out of sight on the left, 1 out of sight on the right. */
function Boat({ w, h, at }: { w: number; h: number; at: SharedValue<number> }) {
  const { s, lane } = layout(w, h);
  const bs = s * BOAT_SIZE;
  const bw = BOAT.wd * bs;
  const bh = BOAT.ht * bs;
  const xml = useMemo(() => crop(0, 0, bw, bh, boat(bs)), [bw, bh, bs]);
  const span = w + bw;
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * span - bw }] }));
  return (
    <Animated.View testID="chicago-boat" pointerEvents="none" style={[{ position: "absolute", left: 0, top: lane - BOAT.line * bs, width: bw, height: bh }, st]}>
      <SvgXml xml={xml} width={bw} height={bh} />
    </Animated.View>
  );
}

/* How far along its crossing the boat is when it rests at its place in the still picture. */
function restAt(w: number, h: number): number {
  const bw = BOAT.wd * layout(w, h).s * BOAT_SIZE;
  return (BOAT_REST * w + bw / 2) / (w + bw);
}

const TURN = 120;
const CROSS = 110;

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const focused = useFocused();
  const t = useClock(!still && focused);
  const rest = restAt(w, h);
  /* The clock stands at zero under Reduce Motion: the wheel upright, the boat at its resting place. */
  const deg = useDerivedValue(() => ((t.value / TURN) % 1) * 360);
  const at = useDerivedValue(() => (rest + t.value / CROSS) % 1);
  return (
    <>
      <Back w={w} h={h} />
      {Array.from({ length: LIGHT_GROUPS }, (_, g) => (
        <Windows key={g} t={t} w={w} h={h} g={g} still={still} />
      ))}
      {still ? null : (
        <>
          {Array.from({ length: GLEAM_GROUPS }, (_, g) => (
            <Shimmer key={g} t={t} w={w} h={h} g={g} />
          ))}
          <Beacons t={t} w={w} h={h} pair={0} />
          <Beacons t={t} w={w} h={h} pair={1} />
        </>
      )}
      <Wheel w={w} h={h} deg={deg} />
      <Boat w={w} h={h} at={at} />
      <Front w={w} h={h} />
    </>
  );
}

/* ---------- Drift: seeds of light on the lake breeze, and glints on the water ---------- */

const SEEDS = Array.from({ length: 7 }, (_, k) => ({
  x: ((k * 0.618034 + 0.08) % 1) * 0.8 - 0.06,
  y: 0.77 + ((k * 0.381966) % 1) * 0.11,
  ms: 15000 + ((k * 3779) % 8000),
  delay: (k * 2311) % 13000,
  size: 1.2 + ((k * 31) % 5) * 0.25,
  run: 0.26 + ((k * 7) % 4) * 0.05,
  rise: 0.05 + ((k * 5) % 4) * 0.022,
}));

/* One seed of light, carried in from the left: a long shallow arc that rises, levels and lets go. */
function Seed({ k, w, h }: { k: number; w: number; h: number }) {
  const d = SEEDS[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v, d.delay, d.ms]);
  const size = d.size * 6;
  const x0 = d.x * w - size / 2;
  const y0 = d.y * h - size / 2;
  const run = d.run * w;
  const rise = d.rise * h;
  const st = useAnimatedStyle(() => {
    const p = v.value;
    /* Out at both ends of the loop, so the step back to the start is never seen. */
    return { opacity: Math.sin(p * 3.1416) * 0.85, transform: [{ translateX: x0 + p * run }, { translateY: y0 - Math.sin(p * 1.9) * rise }] };
  });
  return (
    <Animated.View testID="chicago-seed" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, width: size, height: size }, st]}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={C.gold} opacity={0.14} />
        <Circle cx={size / 2} cy={size / 2} r={size * 0.28} fill={C.gold} opacity={0.22} />
        <Circle cx={size / 2} cy={size / 2} r={d.size} fill={C.mote} />
      </Svg>
    </Animated.View>
  );
}

/* A four pointed glint on the water, wider than it is tall, coming and going. */
function Glint({ k, w, h }: { k: number; w: number; h: number }) {
  const { x, y, size } = glints(w, h)[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(900 + k * 1700, withRepeat(withTiming(1, { duration: 5200 + k * 900, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v, k]);
  const st = useAnimatedStyle(() => {
    /* Lit for the middle part of its beat only, and dark between. */
    const s = Math.max(0, Math.sin(v.value * 3.1416) - 0.35) / 0.65;
    return { opacity: s * s * 0.9, transform: [{ scaleX: 0.6 + 0.4 * s }, { scaleY: 0.4 + 0.2 * s }] };
  });
  const c = size / 2;
  const a = size * 0.08;
  return (
    <Animated.View testID="chicago-glint" pointerEvents="none" style={[{ position: "absolute", left: x - c, top: y - c, width: size, height: size }, st]}>
      <Svg width={size} height={size}>
        <Path d={`M${c} 0Q${c + a} ${c - a} ${size} ${c}Q${c + a} ${c + a} ${c} ${size}Q${c - a} ${c + a} 0 ${c}Q${c - a} ${c - a} ${c} 0Z`} fill={C.mote} />
      </Svg>
    </Animated.View>
  );
}

/* A few shells, then quiet for the rest of the round, so it stays a surprise behind what is being read. */
const ROUND = 19_000;
const SOME: readonly Shell[] = [
  { x: 0.5, y: 0.45, r: 0.2, tint: 0, at: 2600 },
  { x: 0.8, y: 0.5, r: 0.14, tint: 1, at: 3900 },
  { x: 0.3, y: 0.49, r: 0.16, tint: 2, at: 11_800 },
];

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: 0.75 }]}>
        <Fireworks w={w} h={h} line={layout(w, h).horizon} shells={SOME} every={ROUND} />
      </View>
      {SEEDS.map((_, k) => (
        <Seed key={`s${k}`} k={k} w={w} h={h} />
      ))}
      {glints(w, h).map((_, k) => (
        <Glint key={`g${k}`} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate: the skyline lights up in a wave ---------- */

const MOMENT = 4200;
/* The full show, building to three at once. */
const SHOW: readonly Shell[] = [
  { x: 0.34, y: 0.44, r: 0.2, tint: 0, at: 300 },
  { x: 0.7, y: 0.4, r: 0.24, tint: 1, at: 900 },
  { x: 0.18, y: 0.5, r: 0.14, tint: 2, at: 1400 },
  { x: 0.52, y: 0.36, r: 0.27, tint: 3, at: 2000 },
  { x: 0.84, y: 0.49, r: 0.15, tint: 4, at: 2350 },
  { x: 0.28, y: 0.4, r: 0.22, tint: 1, at: 2800 },
  { x: 0.54, y: 0.42, r: 0.3, tint: 0, at: 3100 },
  { x: 0.8, y: 0.41, r: 0.2, tint: 2, at: 3250 },
];
/* Under Reduce Motion: three, open and unmoving. */
const HELD: readonly Shell[] = [SHOW[0], SHOW[1], SHOW[4]];

/* One band of the skyline and its reflection. The wave reaches it in its turn, shines at its fullest as it passes, and leaves it lit. */
function Band({ p, w, h, k }: { p: SharedValue<number>; w: number; h: number; k: number }) {
  const L = layout(w, h);
  const wide = w / WAVE_BANDS;
  /* Room at the sides for the glow of a tower that stands near the band's edge. */
  const pad = Math.max(wide * 0.55, 15 * L.u);
  const left = Math.floor(k * wide - pad);
  const wd = Math.ceil(wide + pad * 2);
  const top = Math.floor(L.top);
  const tall = Math.ceil(L.foot + 4 * L.s) - top;
  const xml = useMemo(() => crop(left, top, wd, tall, wave(w, h, k)), [w, h, k, left, top, wd, tall]);
  const from = 0.04 + (k / WAVE_BANDS) * 0.56;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - from) / 0.2));
    const up = q * q * (3 - 2 * q);
    const z = Math.max(0, Math.min(1, (p.value - from - 0.2) / 0.2));
    return { opacity: up * (1 - 0.18 * z * z * (3 - 2 * z)) };
  });
  return (
    <Animated.View testID="chicago-wave" pointerEvents="none" style={[{ position: "absolute", left, top, width: wd, height: tall }, st]}>
      <SvgXml xml={xml} width={wd} height={tall} />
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
    p.value = withDelay(250, withTiming(1, { duration: MOMENT, easing: Easing.linear }));
    return () => cancelAnimation(p);
  }, [still, p]);
  /* The wheel turns a fifth of the way round, slowing to rest with the last lights. */
  const deg = useDerivedValue(() => 72 * (1 - Math.pow(1 - p.value, 2)));
  const at = useSharedValue(restAt(w, h));
  return (
    <>
      <Back w={w} h={h} />
      {Array.from({ length: WAVE_BANDS }, (_, k) => (
        <Band key={k} p={p} w={w} h={h} k={k} />
      ))}
      <Fireworks w={w} h={h} line={layout(w, h).horizon} shells={still ? HELD : SHOW} still={still} />
      <Wheel w={w} h={h} deg={deg} />
      <Boat w={w} h={h} at={at} />
      <Front w={w} h={h} />
    </>
  );
}

/* ---------- Icon: a small skyline, its tallest tower with an antenna ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M3.4 17.4v-5.6h4.4M7.8 17.4V8.6l1.4-1.8h4.2l1.4 1.8v8.8M11.3 6.8V2.4M14.8 13.8l5.8-3.4v7M2.6 17.4h18.8M6 20.6h5.4M14 20.6h4"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const chicago: Scene = { Scenery, Drift, Celebrate, Icon };
