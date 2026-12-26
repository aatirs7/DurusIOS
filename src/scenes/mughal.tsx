import { useEffect, useMemo } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Ellipse, Path, SvgXml } from "react-native-svg";

import { SCENE_ART } from "@/theme/tokens";

import { glints, glow, lamps, scenery } from "./art/mughal";
import type { Scene } from "./types";

/*
  Mughal garden (25 Dec). Dawn over a charbagh in India: a white marble
  mausoleum at the far end, its onion dome and minarets blushing pink and
  gold, a long water channel running toward it between cypresses and beds of
  marigold, the building held in the water, and pierced marble screens in the
  top corners. The drawing is art/mughal; this file lays it on the screen and
  gives it what moves:

  Scenery    the still drawing; the dawn light on the marble breathing slowly,
             and glints sliding and shimmering along the water.
  Drift      a dozen marigold petals carried across on a slow breeze.
  Celebrate  small clay diyas along both edges of the water kindle one by one,
             from the near end toward the building, the dawn light comes up
             full and petals settle on the water and the lawns; then it rests.
*/
const C = SCENE_ART.mughal;

const wrap = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/* The still drawing. */
function Still({ w, h }: { w: number; h: number }) {
  const xml = useMemo(() => wrap(w, h, scenery(w, h)), [w, h]);
  return <SvgXml testID="mughal-scenery" xml={xml} width={w} height={h} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}

/* The dawn light on the marble, laid over the drawing: `v` is how strong, 0 to 1. */
function Blush({ w, h, v }: { w: number; h: number; v: SharedValue<number> }) {
  const xml = useMemo(() => wrap(w, h, glow(w, h)), [w, h]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View testID="mughal-blush" pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <SvgXml xml={xml} width={w} height={h} />
    </Animated.View>
  );
}

/* ---------- Scenery: glints on the water ---------- */

const SHINE = [3400, 4300, 3800, 4900, 3600, 4500];

/* A glint on the water: a thin bright streak with a small spark in it. */
function Spark({ size }: { size: number }) {
  const bw = size * 4;
  const bh = size * 1.6;
  const c = bh / 2;
  const a = size * 0.12;
  return (
    <Svg width={bw} height={bh}>
      <Ellipse cx={bw / 2} cy={c} rx={bw / 2} ry={size * 0.16} fill={C.glint} opacity={0.75} />
      <Path d={`M${bw / 2} 0Q${bw / 2 + a} ${c - a} ${bw / 2 + c} ${c}Q${bw / 2 + a} ${c + a} ${bw / 2} ${bh}Q${bw / 2 - a} ${c + a} ${bw / 2 - c} ${c}Q${bw / 2 - a} ${c - a} ${bw / 2} 0Z`} fill={C.glint} />
    </Svg>
  );
}

/* One glint: it brightens as it slides a little along the water, then fades, over and over at its own pace. */
function Glint({ k, w, h, still }: { k: number; w: number; h: number; still: boolean }) {
  const g = useMemo(() => glints(w, h)[k], [w, h, k]);
  const ms = SHINE[k % SHINE.length];
  const v = useSharedValue(0.5);
  useEffect(() => {
    if (still) {
      v.value = 0.5;
      return;
    }
    v.value = 0;
    v.value = withDelay(k * 700, withRepeat(withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, false));
  }, [still, v, k, ms]);
  const reach = g.reach;
  const dir = k % 2 ? 1 : -1;
  const rest = still ? 0.45 : 0;
  const st = useAnimatedStyle(() => {
    const s = Math.sin(v.value * 3.1416);
    return { opacity: rest > 0 ? rest : s * s * 0.95, transform: [{ translateX: (v.value - 0.5) * reach * dir }, { scaleX: 0.7 + 0.3 * s }] };
  });
  const bw = g.size * 4;
  const bh = g.size * 1.6;
  return (
    <Animated.View testID="mughal-glint" pointerEvents="none" style={[{ position: "absolute", left: g.x - bw / 2, top: g.y - bh / 2, width: bw, height: bh }, st]}>
      <Spark size={g.size} />
    </Animated.View>
  );
}

function Scenery({ w, h, still }: { w: number; h: number; still: boolean }) {
  /* The dawn light: a slow breath on the marble. Held halfway under Reduce Motion. */
  const v = useSharedValue(still ? 0.5 : 0.25);
  useEffect(() => {
    if (still) {
      v.value = 0.5;
      return;
    }
    v.value = withRepeat(withTiming(0.75, { duration: 7000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, v]);
  return (
    <>
      <Still w={w} h={h} />
      <Blush w={w} h={h} v={v} />
      {SHINE.map((_, k) => (
        <Glint key={k} k={k} w={w} h={h} still={still} />
      ))}
    </>
  );
}

/* ---------- Drift: marigold petals on a breeze ---------- */

const PETALS = 12;

/* Fixed, scattered petals: each crosses the screen down and to the right in 18 to 28 s, turning as it goes. */
const PETAL = Array.from({ length: PETALS }, (_, k) => ({
  x: ((k * 0.618034 + 0.13) % 1) * 1.1 - 0.35,
  ms: 18000 + ((k * 3779) % 10000),
  delay: (k * 1913) % 16000,
  size: 4.2 + ((k * 31) % 5) * 0.7,
  drift: 0.32 + ((k * 7) % 4) * 0.06,
  swing: 10 + ((k * 17) % 4) * 4,
  spin: (k % 2 ? 1 : -1) * (200 + ((k * 53) % 4) * 60),
  deep: k % 3 === 0,
}));

/* A marigold petal: a soft oval, frilled at its outer end, deeper at the base. */
function Petal({ size, deep }: { size: number; deep: boolean }) {
  const bw = size * 2.2;
  const bh = size * 1.3;
  const c = bh / 2;
  return (
    <Svg width={bw} height={bh}>
      <Path
        d={`M${size * 0.15} ${c}C${size * 0.4} ${c - size * 0.6} ${size * 1.5} ${c - size * 0.62} ${size * 2.05} ${c - size * 0.2}Q${size * 1.95} ${c} ${size * 2.05} ${c + size * 0.2}C${size * 1.5} ${c + size * 0.62} ${size * 0.4} ${c + size * 0.6} ${size * 0.15} ${c}Z`}
        fill={deep ? C.petalDeep : C.petal}
      />
      <Ellipse cx={size * 0.55} cy={c} rx={size * 0.42} ry={size * 0.2} fill={C.marigoldDeep} opacity={0.6} />
    </Svg>
  );
}

function Drifting({ k, w, h }: { k: number; w: number; h: number }) {
  const d = PETAL[k];
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(d.delay, withRepeat(withTiming(1, { duration: d.ms, easing: Easing.linear }), -1, false));
  }, [v, d.delay, d.ms]);
  const x0 = d.x * w;
  const run = d.drift * w;
  const fall = h + 50;
  const { swing, spin } = d;
  const st = useAnimatedStyle(() => ({
    opacity: v.value > 0 ? 0.95 : 0,
    transform: [
      { translateX: x0 + v.value * run + Math.sin(v.value * 9.42 + x0) * swing },
      { translateY: -25 + v.value * fall },
      { rotate: `${v.value * spin}deg` },
    ],
  }));
  return (
    <Animated.View testID="mughal-petal" pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0 }, st]}>
      <Petal size={d.size} deep={d.deep} />
    </Animated.View>
  );
}

function Drift({ w, h }: { w: number; h: number }) {
  return (
    <>
      {PETAL.map((_, k) => (
        <Drifting key={k} k={k} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Celebrate ---------- */

const MOMENT = 4200;

/* A small clay diya: a shallow bowl drawn out to a spout, with a lip of lighter clay. */
function Diya({ s }: { s: number }) {
  const bw = s * 2.6;
  const bh = s * 1.1;
  return (
    <Svg width={bw} height={bh}>
      <Path d={`M${s * 0.1} ${s * 0.25}Q${s * 0.35} ${s * 1.05} ${s * 1.25} ${s * 1.05}Q${s * 2.05} ${s * 1.05} ${s * 2.5} ${s * 0.15}Q${s * 2.1} ${s * 0.35} ${s * 1.9} ${s * 0.3}Z`} fill={C.diya} />
      <Ellipse cx={s * 1.05} cy={s * 0.28} rx={s * 0.95} ry={s * 0.16} fill={C.diyaLip} />
    </Svg>
  );
}

/* A diya's flame and its light, which the celebration kindles. */
function Flame({ s }: { s: number }) {
  const box = s * 5;
  const c = box / 2;
  return (
    <Svg width={box} height={box}>
      <Circle cx={c} cy={c} r={s * 2.4} fill={C.flameGlow} opacity={0.14} />
      <Circle cx={c} cy={c} r={s * 1.4} fill={C.flameGlow} opacity={0.24} />
      <Path d={`M${c} ${c - s * 0.95}C${c + s * 0.12} ${c - s * 0.5} ${c + s * 0.4} ${c - s * 0.1} ${c + s * 0.36} ${c + s * 0.22}Q${c} ${c + s * 0.55} ${c - s * 0.36} ${c + s * 0.22}C${c - s * 0.4} ${c - s * 0.1} ${c - s * 0.12} ${c - s * 0.5} ${c} ${c - s * 0.95}Z`} fill={C.flame} />
      <Ellipse cx={c} cy={c + s * 0.12} rx={s * 0.14} ry={s * 0.26} fill={C.flameCore} />
    </Svg>
  );
}

/* One lamp: its bowl stands from the start; its flame, at the spout, kindles in its turn and stays lit. */
function Lamp({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = useMemo(() => lamps(w, h)[k], [w, h, k]);
  const s = Math.max(2.4, d.s);
  /* Near pairs first, toward the building. */
  const from = (d.i / 7) * 0.6;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / 0.18));
    const e = 1 - (1 - p) * (1 - p);
    return { opacity: e, transform: [{ scale: 0.4 + 0.6 * e }] };
  });
  const bw = s * 2.6;
  const box = s * 5;
  /* The spout sits on the side away from the water. */
  const flip = d.side < 0 ? [{ scaleX: -1 }] : [];
  return (
    <>
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: d.x - bw / 2, top: d.y - s * 0.9, transform: flip }}>
        <Diya s={s} />
      </Animated.View>
      <Animated.View testID="mughal-diya" pointerEvents="none" style={[{ position: "absolute", left: d.x - box / 2 + s * 0.85 * d.side, top: d.y - s * 0.98 - box / 2 }, st]}>
        <Flame s={s} />
      </Animated.View>
    </>
  );
}

/*
  Where the petals come to rest in the finished picture: on the water and the
  lawns low down, and a few high in the sky under the screens, never across the
  middle (40% to 60% of the height stays clear). Each falls only a short way.
*/
const SETTLE = Array.from({ length: 12 }, (_, k) => {
  const high = k % 3 === 0;
  const r = (k * 0.381966 + 0.07) % 1;
  return {
    x: 0.06 + ((k * 0.618034 + 0.21) % 1) * 0.88,
    y: high ? 0.08 + r * 0.24 : 0.78 + r * 0.11,
    fall: high ? 0.07 + ((k * 13) % 5) * 0.012 : 0.06 + ((k * 13) % 5) * 0.01,
    size: 4 + ((k * 31) % 5) * 0.6,
    swing: 6 + ((k * 17) % 4) * 3,
    turn: (k % 2 ? 1 : -1) * (90 + ((k * 41) % 5) * 30),
    from: ((k * 5) % 12) / 12 / 3,
    deep: k % 3 === 1,
  };
});

/* One petal of the celebration: it fades in, drifts down a short way and settles where it will stay. */
function Settling({ k, t, w, h }: { k: number; t: SharedValue<number>; w: number; h: number }) {
  const d = SETTLE[k];
  const x0 = d.x * w;
  const y0 = d.y * h;
  const fall = d.fall * h;
  const { swing, turn, from } = d;
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (t.value - from) / (1 - from)));
    /* Slowing to a stop; the sway dies away with it. */
    const e = 1 - (1 - p) * (1 - p);
    return {
      opacity: Math.min(1, p * 4) * 0.95,
      transform: [{ translateX: x0 + Math.sin(p * 4.7) * swing * (1 - e) }, { translateY: y0 - (1 - e) * fall }, { rotate: `${e * turn}deg` }],
    };
  });
  return (
    <Animated.View testID="mughal-settling" pointerEvents="none" style={[{ position: "absolute", top: -d.size * 0.65, left: -d.size * 1.1 }, st]}>
      <Petal size={d.size} deep={d.deep} />
    </Animated.View>
  );
}

const LAMPS = 14;

function Celebrate({ w, h, still }: { w: number; h: number; still: boolean }) {
  /* One clock for the lamps and the petals, and the dawn light coming up on its own ease. */
  const t = useSharedValue(still ? 1 : 0);
  const light = useSharedValue(still ? 1 : 0.3);
  useEffect(() => {
    if (still) {
      t.value = 1;
      light.value = 1;
      return;
    }
    t.value = withTiming(1, { duration: MOMENT, easing: Easing.linear });
    light.value = withDelay(400, withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.cubic) }));
  }, [still, t, light]);
  return (
    <>
      <Still w={w} h={h} />
      <Blush w={w} h={h} v={light} />
      {Array.from({ length: LAMPS }, (_, k) => (
        <Lamp key={k} k={k} t={t} w={w} h={h} />
      ))}
      {SETTLE.map((_, k) => (
        <Settling key={k} k={k} t={t} w={w} h={h} />
      ))}
    </>
  );
}

/* ---------- Icon: an onion dome on its drum ---------- */

function Icon({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 1.8V4.6M12 4.6C11.2 6.6 8.6 7.6 7.4 9.6C6.2 11.6 6.6 13.6 7.6 14.6H16.4C17.4 13.6 17.8 11.6 16.6 9.6C15.4 7.6 12.8 6.6 12 4.6ZM7.6 14.6V21.2M16.4 14.6V21.2M5 21.2H19M10.4 21.2V18.4C10.4 17.4 11.2 16.8 12 16.8C12.8 16.8 13.6 17.4 13.6 18.4V21.2"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const mughal: Scene = { Scenery, Drift, Celebrate, Icon };
