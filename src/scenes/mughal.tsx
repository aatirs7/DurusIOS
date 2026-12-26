import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useMemo, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { above, back, bloom, BOAT, boat, boatAt, BOATS, flock, GLEAM_GROUPS, gleams, glints, glow, GLOW_REST, layout, near, swimmerAt, swimmers, wave, WAVE_STEPS, WING } from "./art/mughal";
import type { Scene } from "./types";

/*
  Bhopal lake (owner, 26 Dec; the look keeps its first key, `mughal`): the
  Taj-ul-Masajid of Bhopal seen across the Upper Lake at golden hour, under a
  gulmohar in flower. The drawing is art/mughal; this file lays it on the
  screen and gives it what moves:

  Scenery    the lamps and the sun's warmth breathe slowly; the light on the
             lake shimmers; two boats cross, a shikara near and a bare one
             far off going the other way. All of it runs off one clock, which
             stops where it is when the screen is left.
  Drift      gulmohar petals on the breeze, a small skein of birds gliding
             over, and glints that catch on the water.
  Celebrate  the lamps light in a wave, from the great arch out along the
             arcades and then up the minarets, balcony by balcony, while the
             birds rise off the water into the sky; then it rests.
*/
const C = SCENE_ART.mughal;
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
  return <SvgXml testID="mughal-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The lotus in the near corner and the gulmohar over the top, each only as big as it needs to be. They lie over the boats. */
function Front({ w, h }: { w: number; h: number }) {
  const top = Math.floor(layout(w, h).by);
  const deep = Math.ceil(h * 0.24);
  const low = useMemo(() => crop(0, top, w, h - top, near(w, h)), [w, h, top]);
  const high = useMemo(() => crop(0, 0, w, deep, above(w, h)), [w, h, deep]);
  return (
    <>
      <SvgXml testID="mughal-lotus" xml={low} width={w} height={h - top} pointerEvents="none" style={{ position: "absolute", left: 0, top }} />
      <SvgXml testID="mughal-bough" xml={high} width={w} height={deep} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0 }} />
    </>
  );
}

/* The birds resting on the lake. */
function Resting({ w, h }: { w: number; h: number }) {
  const { by, span } = layout(w, h);
  const top = Math.floor(by);
  const tall = Math.ceil(span * 0.7);
  const xml = useMemo(() => crop(0, top, w, tall, swimmers(w, h)), [w, h, top, tall]);
  return <SvgXml testID="mughal-resting" xml={xml} width={w} height={tall} pointerEvents="none" style={{ position: "absolute", left: 0, top }} />;
}

/* ---------- The living parts ---------- */

/* The lamps and the last of the sun, breathing. */
function Glow({ t, w, h, still }: { t: SharedValue<number>; w: number; h: number; still: boolean }) {
  const top = Math.floor(layout(w, h).top - h * 0.06);
  const xml = useMemo(() => crop(0, top, w, h - top, glow(w, h)), [w, h, top]);
  const st = useAnimatedStyle(() => ({ opacity: still ? GLOW_REST : GLOW_REST + 0.25 * Math.sin(t.value * 0.7) }));
  return (
    <Animated.View testID="mughal-glow" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: h - top }, st]}>
      <SvgXml xml={xml} width={w} height={h - top} />
    </Animated.View>
  );
}

/* One third of the strokes of light on the lake. The thirds brighten in turn, sliding a little, so the water shimmers. */
function Shimmer({ t, w, h, g }: { t: SharedValue<number>; w: number; h: number; g: number }) {
  const top = Math.floor(layout(w, h).by);
  const xml = useMemo(() => crop(0, top, w, h - top, gleams(w, h, g)), [w, h, g, top]);
  const beat = TAU / (5.2 + g * 1.3);
  const phase = g * 2.1;
  const st = useAnimatedStyle(() => {
    const a = t.value * beat + phase;
    const v = 0.5 + 0.5 * Math.sin(a);
    return { opacity: v * v, transform: [{ translateX: Math.cos(a) * 3 }] };
  });
  return (
    <Animated.View testID="mughal-shimmer" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: h - top }, st]}>
      <SvgXml xml={xml} width={w} height={h - top} />
    </Animated.View>
  );
}

/* A boat, crossing the lake at an even, slow pace from the place where it rests in the still picture. */
function Boat({ t, w, h, k }: { t: SharedValue<number>; w: number; h: number; k: number }) {
  const { bs, left, top } = boatAt(w, h, k);
  const { canopy, dir, cross } = BOATS[k];
  const bw = BOAT.wd * bs;
  const bh = BOAT.ht * bs;
  const xml = useMemo(() => crop(0, 0, bw, bh, boat(bs, canopy)), [bw, bh, bs, canopy]);
  const span = w + bw;
  const from = (left + bw) / span;
  const st = useAnimatedStyle(() => {
    const p = from + (dir * t.value) / cross;
    return { transform: [{ translateX: (p - Math.floor(p)) * span - bw }, { scaleX: dir }] };
  });
  return (
    <Animated.View testID="mughal-boat" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: bw, height: bh }, st]}>
      <SvgXml xml={xml} width={bw} height={bh} />
    </Animated.View>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  const focused = useFocused();
  /* The clock stands at zero under Reduce Motion: the boats at their resting places, the lamps low. */
  const t = useClock(!still && focused);
  return (
    <>
      <Back w={w} h={h} />
      <Glow t={t} w={w} h={h} still={still} />
      {still ? null : Array.from({ length: GLEAM_GROUPS }, (_, g) => <Shimmer key={g} t={t} w={w} h={h} g={g} />)}
      <Boat t={t} w={w} h={h} k={1} />
      <Resting w={w} h={h} />
      <Boat t={t} w={w} h={h} k={0} />
      <Front w={w} h={h} />
    </>
  );
}

/* ---------- Drift: gulmohar petals, a skein of birds, glints on the water ---------- */

const PETALS = Array.from({ length: 7 }, (_, k) => ({
  /* Most let go from the bough on the right, a few from the left. */
  x: k % 3 === 2 ? 0.02 + k * 0.02 : 0.5 + ((k * 0.618034) % 1) * 0.5,
  ms: 17000 + ((k * 3779) % 8000),
  delay: (k * 2713) % 15000,
  size: 5 + ((k * 31) % 4) * 0.8,
  run: (k % 3 === 2 ? 1 : -1) * (0.16 + ((k * 7) % 4) * 0.05),
  swing: 10 + ((k * 17) % 4) * 4,
  spin: (k % 2 ? 1 : -1) * (160 + ((k * 53) % 4) * 50),
  tone: k % 3,
}));

/* A gulmohar petal: round and ruffled at the end, narrow at the stalk. */
function Petal({ size, tone }: { size: number; tone: number }) {
  return (
    <Svg width={size * 1.5} height={size} viewBox="0 0 15 10">
      <Path d="M0.4 5.2C4 4.6 5 0.6 10.4 0.8Q13 1 13.4 3Q14.8 4 14.2 5.6Q14.6 8 12 8.8Q6 9.8 4.2 6.8Q2.6 5.6 0.4 5.2Z" fill={tone === 0 ? C.flame : tone === 1 ? C.flameLit : C.flameDeep} />
      <Path d="M3 5.3Q8 4.6 11.6 5" stroke={C.flamePale} strokeWidth={0.7} strokeLinecap="round" opacity={0.6} fill="none" />
    </Svg>
  );
}

/* One petal, carried from the bough down to the lake, turning as it goes. */
function Falling({ k, w, h }: { k: number; w: number; h: number }) {
  const d = PETALS[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const y0 = h * 0.06;
  const run = d.run * w;
  const fall = h * 0.82;
  const { swing, spin } = d;
  const st = useAnimatedStyle(() => {
    const p = v.value;
    return {
      /* Out at both ends of the loop, so the step back to the bough is never seen. */
      opacity: Math.min(1, p * 14, (1 - p) * 10) * 0.95,
      transform: [{ translateX: x0 + p * run + Math.sin(p * 9.42) * swing }, { translateY: y0 + p * fall }, { rotate: `${p * spin}deg` }],
    };
  });
  return (
    <Animated.View testID="mughal-petal" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Petal size={d.size} tone={d.tone} />
    </Animated.View>
  );
}

/* Five birds in a bent line, far off, gliding across and a little upward. Then the sky is empty for a while. */
const SKEIN: readonly [number, number, number][] = [
  [46, 2, 1],
  [35, 6, 0.92],
  [55, 8, 0.9],
  [23, 11, 0.86],
  [10, 17, 0.8],
];
function Skein({ w, h }: { w: number; h: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(2500, withRepeat(withTiming(1, { duration: 46000, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v]);
  const wd = w * 0.3;
  const ht = wd * 0.4;
  const y0 = h * 0.375;
  const rise = h * 0.09;
  const st = useAnimatedStyle(() => {
    const p = Math.min(1, v.value / 0.72);
    return { transform: [{ translateX: -wd + p * (w + wd * 1.1) }, { translateY: y0 - p * rise }] };
  });
  return (
    <Animated.View testID="mughal-skein" pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: wd, height: ht }, st]}>
      <Svg width={wd} height={ht} viewBox="0 0 65 26">
        {SKEIN.map(([x, y, s], k) => (
          <Path key={k} d={WING} transform={`translate(${x} ${y}) scale(${s * 0.42})`} fill={C.birdFar} opacity={0.75} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/* A four pointed glint on the water, wider than it is tall, coming and going. */
function Glint({ k, w, h }: { k: number; w: number; h: number }) {
  const { x, y, size } = glints(w, h)[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(700 + k * 1500, withRepeat(withTiming(1, { duration: 4800 + k * 900, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(v);
  }, [v, k]);
  const st = useAnimatedStyle(() => {
    /* Lit for the middle part of its beat only, and dark between. */
    const s = Math.max(0, Math.sin(v.value * 3.1416) - 0.35) / 0.65;
    return { opacity: s * s * 0.95, transform: [{ scaleX: 0.6 + 0.4 * s }, { scaleY: 0.4 + 0.2 * s }] };
  });
  const c = size / 2;
  const a = size * 0.08;
  return (
    <Animated.View testID="mughal-glint" pointerEvents="none" style={[{ position: "absolute", left: x - c, top: y - c, width: size, height: size }, st]}>
      <Svg width={size} height={size}>
        <Path d={`M${c} 0Q${c + a} ${c - a} ${size} ${c}Q${c + a} ${c + a} ${c} ${size}Q${c - a} ${c + a} 0 ${c}Q${c - a} ${c - a} ${c} 0Z`} fill={C.glint} />
      </Svg>
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      <Skein w={w} h={h} />
      {glints(w, h).map((_, k) => (
        <Glint key={`g${k}`} k={k} w={w} h={h} />
      ))}
      {PETALS.map((_, k) => (
        <Falling key={`p${k}`} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate: the lamps light in a wave and the birds rise ---------- */

const MOMENT = 4200;

/* The sun's warmth, coming up full behind the wave. */
function Warmth({ p, w, h }: { p: SharedValue<number>; w: number; h: number }) {
  const top = Math.floor(layout(w, h).top - h * 0.06);
  const xml = useMemo(() => crop(0, top, w, h - top, bloom(w, h)), [w, h, top]);
  const st = useAnimatedStyle(() => ({ opacity: 0.3 + 0.7 * p.value * (2 - p.value) }));
  return (
    <Animated.View testID="mughal-warmth" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: h - top }, st]}>
      <SvgXml xml={xml} width={w} height={h - top} />
    </Animated.View>
  );
}

/* One step of the wave: its lamps, the light in the arches and on the water. It shines at its fullest as it comes on, and stays lit. */
function Lamps({ p, w, h, k }: { p: SharedValue<number>; w: number; h: number; k: number }) {
  const L = layout(w, h);
  const top = Math.floor(L.top);
  const tall = Math.ceil(L.by + 62 * L.u) - top;
  const xml = useMemo(() => crop(0, top, w, tall, wave(w, h, k)), [w, h, k, top, tall]);
  const from = 0.05 + (k / WAVE_STEPS) * 0.62;
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - from) / 0.14));
    const z = Math.max(0, Math.min(1, (p.value - from - 0.14) / 0.18));
    return { opacity: q * q * (3 - 2 * q) * (1 - 0.1 * z) };
  });
  return (
    <Animated.View testID="mughal-lamps" pointerEvents="none" style={[{ position: "absolute", left: 0, top, width: w, height: tall }, st]}>
      <SvgXml xml={xml} width={w} height={tall} />
    </Animated.View>
  );
}

/*
  One bird: it lifts off the water where it rested, climbs in a long curve,
  its wingbeats slowing, and holds a still glide at its place in the line. It
  is white near the lake and a soft silhouette against the sky.
*/
function Rising({ p, w, h, k }: { p: SharedValue<number>; w: number; h: number; k: number }) {
  const b = useMemo(() => flock(w, h)[k], [w, h, k]);
  const wd = b.size * 2;
  const ht = b.size;
  const pad = b.size * 1.6;
  const rest = useMemo(() => crop(b.x - pad, b.y - pad, pad * 2, pad * 2, swimmerAt(b, k)), [b, k, pad]);
  const from = 0.1 + k * 0.035;
  const long = 1 - 0.1 - 7 * 0.035;
  const { x, y, tx, ty } = b;
  const fly = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - from) / long));
    const e = 1 - (1 - q) * (1 - q);
    return {
      opacity: Math.min(1, q * 12),
      transform: [
        { translateX: x + (tx - x) * e * e },
        { translateY: y + (ty - y) * e },
        { scale: 0.75 + 0.25 * e },
        /* The beat dies away with the climb, and is quite gone at the top. */
        { scaleY: 1 - (1 - q) * (0.75 - 0.75 * Math.cos(q * 44)) },
      ],
    };
  });
  const white = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (p.value - from) / long));
    return { opacity: 1 - Math.min(1, q * 2.6) };
  });
  const sit = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, ((p.value - from) / long) * 12)) }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: b.x - pad, top: b.y - pad, width: pad * 2, height: pad * 2 }, sit]}>
        <SvgXml xml={rest} width={pad * 2} height={pad * 2} />
      </Animated.View>
      <Animated.View testID="mughal-rising" pointerEvents="none" style={[{ position: "absolute", left: -wd / 2, top: -ht / 2, width: wd, height: ht }, fly]}>
        <Svg width={wd} height={ht} viewBox="0 0 20 10">
          <Path d={WING} fill={C.birdFar} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, white]}>
          <Svg width={wd} height={ht} viewBox="0 0 20 10">
            <Path d={WING} fill={C.bird} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </>
  );
}

const FLOCK = 8;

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
  /* The boats lie where they rest: this moment belongs to the lamps and the birds. */
  const t = useSharedValue(0);
  return (
    <>
      <Back w={w} h={h} />
      <Warmth p={p} w={w} h={h} />
      {Array.from({ length: WAVE_STEPS }, (_, k) => (
        <Lamps key={k} p={p} w={w} h={h} k={k} />
      ))}
      <Boat t={t} w={w} h={h} k={1} />
      <Boat t={t} w={w} h={h} k={0} />
      <Front w={w} h={h} />
      {Array.from({ length: FLOCK }, (_, k) => (
        <Rising key={k} p={p} w={w} h={h} k={k} />
      ))}
    </>
  );
}

/* ---------- Icon: two tall minarets, a dome and an arch between them, and the water ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M4 17.4V5.2L5 3.4L6 5.2V17.4M18 17.4V5.2L19 3.4L20 5.2V17.4M3.2 9.2H6.8M17.2 9.2H20.8M9.6 11.4C8.4 9.6 10.6 8.2 12 6.2C13.4 8.2 15.6 9.6 14.4 11.4M6 12.4H18M10.2 17.4V15.8C10.2 14.8 11.2 14.4 12 13.8C12.8 14.4 13.8 14.8 13.8 15.8V17.4M2.4 17.4H21.6M6 20.6H11.4M14 20.6H18"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const mughal: Scene = { Scenery, Drift, Celebrate, Icon };
