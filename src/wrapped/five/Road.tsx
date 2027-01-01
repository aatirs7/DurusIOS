/* eslint-disable no-restricted-syntax -- painted illustration: the land's colours are artwork, not UI tokens. */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import { refOf } from "@/quran/text";
import { space } from "@/theme/layout";

import { DAYS } from "../figures";
import { Ayah, Big, Ending, Line, Pill, type Ink } from "../kit";
import { nameOf, type Mine } from "../mine";
import { Name } from "./bits";

/*
  "The road": the Quran as a land to walk through, from Al-Fatiha to An-Nas,
  in one piece and with no pages. A finger pulls it along: far hills slow,
  trees quick. The stops are the surahs the person was in, and the day goes
  from morning to gold as they walk. Someone with none yet walks past a few
  that are worth a visit.
*/
const INK: Ink = { ink: "#23303F", soft: "#3B4A5A" };
const SKIES: [string, string, string][] = [
  ["#BFE3F2", "#E6F3EC", "#FFF3D6"],
  ["#8CCBEA", "#CBE8EC", "#FDF3D2"],
  ["#A8D0DD", "#F6E3B8", "#FFD391"],
  ["#F3C1A5", "#FFDCA4", "#FFE9B8"],
];

export type Place = { surah: number; line: string; ayah?: [number, number]; kind: "start" | "stop" | "end" };
/* Worth a visit, and something true about each. */
const VISITS: [number, string][] = [
  [1, "Where every walk begins, and every prayer. Seven ayahs."],
  [2, "The longest stretch of the road: 286 ayahs."],
  [18, "The cave. Many people walk through this one every Friday."],
  [55, "One question comes back in it 31 times."],
  [67, "Thirty ayahs, and a good one to know by heart."],
  [108, "The shortest stop on the whole road. Three ayahs."],
];
const list = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

/* Six at the most: the ones with the most to say, in the order of the mushaf. */
export function placesOf(m: Mine): Place[] {
  const own = m.stops.length > 0;
  const weight = (s: Mine["stops"][number]) => s.days * 30 + s.heart * 12 + (s.saved !== null ? 50 : 0) + Math.min(60, s.ayahs);
  const top = [...m.stops].sort((a, b) => b.days - a.days)[0];
  const stops: Place[] = own
    ? [...m.stops]
        .sort((a, b) => weight(b) - weight(a))
        .slice(0, 6)
        .sort((a, b) => a.surah - b.surah)
        .map((s) => {
          const x = nameOf(s.surah);
          const r = s.saved !== null ? refOf(s.saved) : null;
          const line =
            s === top && s.days >= 2
              ? `You kept coming back here, on ${s.days} different days.`
              : r
                ? "You stopped here and saved this ayah."
                : s.heart > 0
                  ? s.heart >= x.ayahs
                    ? "You know all of it by heart."
                    : `You know ${list(s.heart, "ayah")} of it by heart.`
                  : s.ayahs >= x.ayahs
                    ? `You walked all the way through it, ${list(x.ayahs, "ayah")}.`
                    : `You read ${list(s.ayahs, "ayah")} here.`;
          return { surah: s.surah, line, ayah: r && !(s === top && s.days >= 2) ? [r.surah, r.ayah] : undefined, kind: "stop" };
        })
    : VISITS.map(([surah, line]) => ({ surah, line, kind: "stop" }));
  return [{ surah: 1, line: "", kind: "start" }, ...stops, { surah: 114, line: "", kind: "end" }];
}

/* ---------- The land, in strips that join up with themselves ---------- */

/* A line of hills over `w`, the same height at both ends. */
function hills(w: number, h: number, base: number, high: number, n: number, seed: number): string {
  const y = (x: number) => base - high * (0.5 + 0.32 * Math.sin((x / w) * Math.PI * 2 * n + seed) + 0.18 * Math.sin((x / w) * Math.PI * 2 * (n + 2) + seed * 2.3));
  let d = `M0 ${h}V${y(0).toFixed(1)}`;
  for (let i = 1; i <= 36; i++) d += `L${((i / 36) * w).toFixed(1)} ${y((i / 36) * w).toFixed(1)}`;
  return `${d}V${h}Z`;
}
/* A range of hills: darker at its crest, going pale in the haze at its foot, with the light along its edge. */
function Hill({ d, top, low, lit, w, h, from, id }: { d: string; top: string; low: string; lit: string; w: number; h: number; from: number; id: string }) {
  return (
    <>
      <Defs>
        <LinearGradient id={`rh${id}`} gradientUnits="userSpaceOnUse" x1="0" y1={h * from} x2="0" y2={h * (from + 0.2)}>
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={low} />
        </LinearGradient>
      </Defs>
      <Path d={d} fill={`url(#rh${id})`} />
      {/* Its crest only, without the sides it is closed by. */}
      <Path d={d.replace(/^M0 [\d.]+V/, "M0 ").replace(/V[\d.]+Z$/, "")} stroke={lit} strokeWidth={2.5} fill="none" />
    </>
  );
}
type Strip = { f: number; draw: (w: number, h: number) => React.ReactNode };
const tree = (x: number, y: number, s: number, kind: number, key: string) =>
  kind === 0 ? (
    <G key={key}>
      <Ellipse cx={x + s * 0.3} cy={y + s * 0.02} rx={s * 0.55} ry={s * 0.07} fill="#2C4A33" opacity={0.28} />
      <Rect x={x - s * 0.05} y={y - s * 0.3} width={s * 0.1} height={s * 0.34} fill="#6B4A33" />
      <Path d={`M${x} ${y - s * 1.9}C${x + s * 0.34} ${y - s * 1.2} ${x + s * 0.32} ${y - s * 0.4} ${x} ${y - s * 0.18}C${x - s * 0.32} ${y - s * 0.4} ${x - s * 0.34} ${y - s * 1.2} ${x} ${y - s * 1.9}Z`} fill="#2F6B4F" />
      <Path d={`M${x} ${y - s * 1.9}C${x + s * 0.34} ${y - s * 1.2} ${x + s * 0.32} ${y - s * 0.4} ${x} ${y - s * 0.18}Z`} fill="#245740" />
    </G>
  ) : kind === 1 ? (
    <G key={key}>
      <Ellipse cx={x + s * 0.3} cy={y} rx={s * 0.75} ry={s * 0.08} fill="#2C4A33" opacity={0.28} />
      <Path d={`M${x - s * 0.06} ${y}Q${x + s * 0.02} ${y - s * 0.6} ${x - s * 0.02} ${y - s * 0.8}H${x + s * 0.06}Q${x + s * 0.1} ${y - s * 0.5} ${x + s * 0.08} ${y}Z`} fill="#7A5638" />
      <Ellipse cx={x} cy={y - s * 1.05} rx={s * 0.62} ry={s * 0.42} fill="#6F9A58" />
      <Ellipse cx={x - s * 0.24} cy={y - s * 1.2} rx={s * 0.36} ry={s * 0.28} fill="#86B068" />
      {[0, 1, 2, 3, 4].map((k) => (
        <Circle key={k} cx={x - s * 0.4 + k * s * 0.2} cy={y - s * (0.95 + (k % 2) * 0.22)} r={s * 0.055} fill="#FFC65C" />
      ))}
    </G>
  ) : (
    <G key={key}>
      <Path d={`M${x - s * 0.07} ${y}Q${x + s * 0.16} ${y - s * 0.9} ${x + s * 0.02} ${y - s * 1.7}H${x + s * 0.1}Q${x + s * 0.3} ${y - s * 0.9} ${x + s * 0.09} ${y}Z`} fill="#8A6442" />
      {[-165, -130, -90, -50, -15, 18, 198].map((a) => (
        <Path key={a} d={`M0 0Q${s * 0.45} ${-s * 0.24} ${s * 0.82} ${s * 0.16}Q${s * 0.4} ${-s * 0.02} 0 ${s * 0.08}Z`} fill={a % 20 === 0 ? "#4F8F5B" : "#3C7A4C"} transform={`translate(${x + s * 0.06} ${y - s * 1.7}) rotate(${a})`} />
      ))}
    </G>
  );
const STRIPS: Strip[] = [
  {
    f: 0.06,
    draw: (w, h) => (
      <>
        {[[0.16, 0.17, 1], [0.52, 0.11, 0.8], [0.83, 0.2, 1.15]].map(([x, y, s], k) => (
          <G key={k} opacity={0.75}>
            {[[0, 0, 34, 12], [-22, 4, 20, 8], [24, 5, 24, 8], [-6, -8, 18, 10]].map(([dx, dy, rx, ry], j) => (
              <Ellipse key={j} cx={x * w + dx * s} cy={y * h + dy * s} rx={rx * s} ry={ry * s} fill="#FFFFFF" />
            ))}
          </G>
        ))}
      </>
    ),
  },
  { f: 0.12, draw: (w, h) => <Hill d={hills(w, h, h * 0.66, h * 0.17, 1, 0.4)} top="#9FBBD0" low="#DCE8E4" w={w} h={h} from={0.48} id="a" lit="#C9DCE6" /> },
  { f: 0.24, draw: (w, h) => <Hill d={hills(w, h, h * 0.7, h * 0.13, 2, 1.7)} top="#6FA8A0" low="#CFE0C9" w={w} h={h} from={0.55} id="b" lit="#A5CBBB" /> },
  {
    f: 0.45,
    draw: (w, h) => (
      <>
        <Hill d={hills(w, h, h * 0.76, h * 0.1, 2, 3.1)} top="#5E9C6B" low="#B9D79A" w={w} h={h} from={0.64} id="c" lit="#93C489" />
        {[0.07, 0.11, 0.3, 0.52, 0.56, 0.59, 0.84].map((x, k) => tree(x * w, h * (0.735 + (k % 3) * 0.012), h * 0.032, k % 2, `m${k}`))}
      </>
    ),
  },
  {
    f: 1,
    draw: (w, h) => (
      <>
        <Hill d={hills(w, h, h * 0.83, h * 0.05, 1, 0.9)} top="#86B25F" low="#B4D184" w={w} h={h} from={0.77} id="d" lit="#BFDC8C" />
        {[0.05, 0.19, 0.44, 0.62, 0.93].map((x, k) => tree(x * w, h * (0.806 + (k % 2) * 0.012), h * (0.05 + (k % 3) * 0.012), [2, 0, 1, 2, 0][k], `n${k}`))}
        <Defs>
          <LinearGradient id="rway" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E2C690" />
            <Stop offset="1" stopColor="#FBEBC6" />
          </LinearGradient>
          <LinearGradient id="rgrass" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#9CC66F" />
            <Stop offset="1" stopColor="#4F8A4E" />
          </LinearGradient>
        </Defs>
        <Path d={`M0 ${h * 0.855}H${w}V${h * 0.915}H0Z`} fill="url(#rway)" />
        <Path d={`M0 ${h * 0.855}H${w}`} stroke="#D9BC83" strokeWidth={2} />
        <Path d={`M0 ${h * 0.886}H${w}`} stroke="#E2C793" strokeWidth={3} strokeDasharray={`${w / 24} ${w / 24}`} />
        <Path d={`M0 ${h * 0.915}H${w}V${h}H0Z`} fill="url(#rgrass)" />
        {Array.from({ length: 22 }, (_, k) => {
          const x = ((k * 0.6180339) % 1) * w;
          const y = h * (0.93 + ((k * 37) % 50) / 800);
          return <Circle key={k} cx={x} cy={y} r={3 + (k % 3)} fill={["#FF9DB5", "#FFF6DC", "#FFC65C", "#C79BFF"][k % 4]} />;
        })}
      </>
    ),
  },
  {
    f: 1.5,
    draw: (w, h) => (
      <>
        {[0.1, 0.16, 0.48, 0.55, 0.9].map((x, k) => (
          <G key={k}>
            <Path d={`M${x * w} ${h}Q${x * w + 8} ${h * 0.97} ${x * w + 3} ${h * (0.93 - (k % 2) * 0.015)}`} stroke="#3C7A4C" strokeWidth={4} fill="none" />
            {[0, 72, 144, 216, 288].map((a) => (
              <Ellipse key={a} cx={0} cy={-9} rx={6.5} ry={9.5} fill={["#FF8CA8", "#FFF6DC", "#FFB84D"][k % 3]} transform={`translate(${x * w + 3} ${h * (0.93 - (k % 2) * 0.015)}) rotate(${a})`} />
            ))}
            <Circle cx={x * w + 3} cy={h * (0.93 - (k % 2) * 0.015)} r={5} fill="#F6CF74" />
          </G>
        ))}
      </>
    ),
  },
];
const Drawn = memo(function Drawn({ i, w, h }: { i: number; w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      {STRIPS[i].draw(w, h)}
    </Svg>
  );
});
/* Two of the same strip side by side, moved round and round. Only as high as what is on it. */
function Land({ i, x, w, h }: { i: number; x: SharedValue<number>; w: number; h: number }) {
  const W = Math.round(w * 1.5);
  const f = STRIPS[i].f;
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: -((((x.value * f) % W) + W) % W) }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: W * 2, height: h, flexDirection: "row" }, st]}>
      <Drawn i={i} w={W} h={h} />
      {/* A hair over the first, so no line shows where they meet. */}
      <View style={{ marginLeft: -1 }}>
        <Drawn i={i} w={W + 1} h={h} />
      </View>
    </Animated.View>
  );
}

/* The gate of a surah, standing over the road. */
const Gate = memo(function Gate({ size, n }: { size: number; n: number }) {
  const [a, b] = [["#1F7A86", "#FFC65C"], ["#B4412F", "#FFE0A3"], ["#2F5FA8", "#FFC65C"], ["#8C3F73", "#FFD9E4"], ["#C7772A", "#FFF1CC"]][n % 5];
  const s = size;
  return (
    <Svg width={s * 1.3} height={s * 1.24} viewBox="0 0 130 124">
      <Defs>
        <LinearGradient id={`rg${n}`} x1="0" y1="0" x2="1" y2="0.3">
          <Stop offset="0" stopColor="#FFFDF4" />
          <Stop offset="1" stopColor="#E9CFA0" />
        </LinearGradient>
      </Defs>
      <Path d="M10 120L40 124H128L92 119Z" fill="#8A6A3C" opacity={0.3} />
      <Path d="M92 40V120L100 117V44C100 30 78 14 58 6L50 2C70 10 92 24 92 40Z" fill="#CFAE78" />
      <Path d="M26 62C26 46 38 38 50 32C44 37 33 46 33 63V118L26 120Z" fill="#B9945C" />
      <Path d="M8 120V40C8 24 30 10 50 2C70 10 92 24 92 40V120H74V62C74 46 62 38 50 32C38 38 26 46 26 62V120Z" fill={`url(#rg${n})`} />
      <Path d="M8 120V40C8 24 30 10 50 2C70 10 92 24 92 40V120H74V62C74 46 62 38 50 32C38 38 26 46 26 62V120Z" stroke="#D9BC83" strokeWidth={1.4} fill="none" />
      <Path d="M14 120V43C14 29 34 17 50 10C66 17 86 29 86 43V120H80V58C80 42 64 33 50 26C36 33 20 42 20 58V120Z" fill={a} />
      {[46, 62, 78, 94, 110].map((y) => (
        <G key={y}>
          <Circle cx={17} cy={y} r={1.9} fill={b} />
          <Circle cx={83} cy={y} r={1.9} fill={b} />
        </G>
      ))}
      <Circle cx={50} cy={18} r={4} fill={b} />
    </Svg>
  );
});
function GateAt({ at, x, w, h, n }: { at: number; x: SharedValue<number>; w: number; h: number; n: number }) {
  const s = Math.min(w * 0.44, h * 0.21);
  const st = useAnimatedStyle(() => {
    const d = at - x.value;
    return { opacity: Math.abs(d) > w ? 0 : 1, transform: [{ translateX: d + w / 2 - s / 2 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: h * 0.885 - s * 1.2, width: s * 1.3, height: s * 1.24 }, st]}>
      <Gate size={s} n={n} />
    </Animated.View>
  );
}

/* A few birds out of the trees, where the land was touched. */
function Birds({ from, h, still }: { from: { x: number; y: number }; h: number; still: boolean }) {
  return still ? null : (
    <>
      {[0, 1, 2, 3, 4].map((k) => (
        <Bird key={k} k={k} from={from} h={h} />
      ))}
    </>
  );
}
function Bird({ k, from, h }: { k: number; from: { x: number; y: number }; h: number }) {
  const g = useSharedValue(0);
  useEffect(() => {
    g.value = withTiming(1, { duration: 2600 + k * 260, easing: Easing.out(Easing.quad) });
  }, [g, k]);
  const side = k % 2 ? 1 : -1;
  const st = useAnimatedStyle(() => ({
    opacity: Math.min(1, g.value * 8) * (1 - Math.max(0, (g.value - 0.6) / 0.4)),
    transform: [{ translateX: from.x + side * g.value * (70 + k * 34) }, { translateY: from.y - g.value * h * (0.26 + k * 0.04) }, { scaleY: 0.55 + 0.45 * Math.sin(g.value * 46 + k) }, { scale: 0.8 + 0.1 * k }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: -13, top: -8, width: 26, height: 16 }, st]}>
      <Svg width={26} height={16}>
        <Path d="M1 4Q8 0 13 9Q18 0 25 4Q18 5 13 14Q8 5 1 4Z" fill="#33475B" />
      </Svg>
    </Animated.View>
  );
}

function Sky({ k, x, span, w, h }: { k: number; x: SharedValue<number>; span: number; w: number; h: number }) {
  const st = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, x.value / span)) * (SKIES.length - 1);
    return { opacity: k === 0 ? 1 : Math.max(0, Math.min(1, p - k + 1)) };
  });
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`rs${k}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={SKIES[k][0]} />
            <Stop offset="0.45" stopColor={SKIES[k][1]} />
            <Stop offset="0.75" stopColor={SKIES[k][2]} />
          </LinearGradient>
          <RadialGradient id="rsun" cx="50%" cy="62%" r="55%">
            <Stop offset="0" stopColor="#FFFBE8" stopOpacity={1} />
            <Stop offset="1" stopColor="#FFE9B8" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#rs${k})`} />
        {k === SKIES.length - 1 ? <Rect width={w} height={h} fill="url(#rsun)" /> : null}
      </Svg>
    </Animated.View>
  );
}

/* Words that come as their place does and go as it passes. They stand still: only the land moves. */
function Words({ at, x, gap, children }: { at: number; x: SharedValue<number>; gap: number; children: React.ReactNode }) {
  const st = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.max(0, Math.abs(x.value - at) / gap - 0.12) * 3.4) }));
  return <Animated.View style={[{ alignSelf: "stretch", alignItems: "center", gap: space(1.25) }, st]}>{children}</Animated.View>;
}

/* All 114, the ones they were in standing tall, and where they are now. */
function Along({ places, mine, active, w }: { places: Place[]; mine: number[]; active: number; w: number }) {
  const now = places[active].surah;
  const on = new Set(mine);
  const step = w / 114;
  const bar = (n: number, t: number) => `M${((n - 0.5) * step).toFixed(1)} ${14 - t}V14`;
  return (
    <Svg width={w} height={16} accessible={false}>
      <Path d={Array.from({ length: 114 }, (_, k) => bar(k + 1, 4)).join("")} stroke={INK.ink} strokeOpacity={0.28} strokeWidth={1.3} />
      <Path d={[...on].map((n) => bar(n, 9)).join("")} stroke="#C2681C" strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx={Math.max(6, Math.min(w - 6, (now - 0.5) * step))} cy={9} r={5} fill={INK.ink} />
    </Svg>
  );
}

export function Road({ m, onDone, onRead }: { m: Mine; onDone: () => void; onRead: (surah: number, ayah: number) => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const small = h < 700;
  const places = useMemo(() => placesOf(m), [m]);
  const gap = Math.round(w * 1.25);
  const span = gap * (places.length - 1);
  const x = useSharedValue(0);
  const now = useRef(0);
  const [active, setActive] = useState(0);
  const [flock, setFlock] = useState<{ id: number; x: number; y: number } | null>(null);
  const own = m.stops.length > 0;
  const last = active === places.length - 1;

  const to = (i: number, ms: number) => {
    const k = Math.max(0, Math.min(places.length - 1, i));
    if (k !== active) haptics.select();
    now.current = k * gap;
    setActive(k);
    x.value = withTiming(k * gap, { duration: still ? 0 : ms, easing: Easing.inOut(Easing.cubic) });
  };
  const d = useRef({ x: 0, y: 0, from: 0, moved: false, at: 0, lastX: 0, v: 0 });
  const grab = (e: GestureResponderEvent) => {
    d.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, from: x.value, moved: false, at: Date.now(), lastX: e.nativeEvent.pageX, v: 0 };
    x.value = d.current.from;
  };
  const move = (e: GestureResponderEvent) => {
    const g = d.current;
    const dx = g.x - e.nativeEvent.pageX;
    if (Math.abs(dx) > 8) g.moved = true;
    const t = Date.now();
    if (t > g.at) g.v = 0.6 * g.v + 0.4 * ((g.lastX - e.nativeEvent.pageX) / (t - g.at));
    g.at = t;
    g.lastX = e.nativeEvent.pageX;
    /* Further than the finger, so a walk from place to place is one easy pull. */
    now.current = Math.max(-40, Math.min(span + 40, g.from + dx * 1.7));
    x.value = now.current;
  };
  const drop = () => {
    const g = d.current;
    if (!g.moved) {
      setFlock({ id: Date.now(), x: g.x, y: Math.max(h * 0.66, g.y) });
      haptics.select();
      return;
    }
    /* On to where it was thrown, and to rest at a place. */
    const aim = now.current / gap + Math.max(-0.9, Math.min(0.9, g.v * 0.6));
    const from = Math.round(g.from / gap);
    let k = Math.round(aim);
    if (k === from && Math.abs(now.current / gap - from) > 0.16) k = from + (now.current / gap > from ? 1 : -1);
    to(k, 900);
  };
  const walked = m.stops.length;
  const visited = new Set(m.stops.map((s) => s.surah));
  const nextUp = [36, 67, 18, 55, 12, 19, 1].filter((s) => !visited.has(s)).slice(0, 3);

  return (
    <View style={{ flex: 1, backgroundColor: SKIES[0][1], overflow: "hidden" }} accessibilityViewIsModal onStartShouldSetResponder={() => true} onResponderGrant={grab} onResponderMove={move} onResponderRelease={drop} onResponderTerminate={drop}>
      {SKIES.map((_, k) => (
        <Sky key={k} k={k} x={x} span={span} w={w} h={h} />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <Land key={i} i={i} x={x} w={w} h={h} />
      ))}
      {places.map((p, i) => (Math.abs(i - active) <= 2 ? <GateAt key={i} at={i * gap} x={x} w={w} h={h} n={i} /> : null))}
      <Land i={5} x={x} w={w} h={h} />
      {flock ? <Birds key={flock.id} from={flock} h={h} still={still} /> : null}

      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: insets.top + 84, height: h * 0.565 - insets.top - 84 }}>
        {places.map((p, i) =>
          Math.abs(i - active) > 2 ? null : (
            <View key={i} pointerEvents={i === active ? "box-none" : "none"} accessibilityElementsHidden={i !== active} importantForAccessibility={i === active ? "auto" : "no-hide-descendants"} style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingHorizontal: space(3.5) }]}>
              <Words at={i * gap} x={x} gap={gap}>
                {p.kind === "start" ? (
                  <>
                    <Line ink={INK}>Your 2026 in Durus</Line>
                    <Big ink={INK} size={small ? 36 : 44}>Your road through the Quran</Big>
                    <Line ink={INK}>{own ? "114 surahs, from Al-Fatiha to An-Nas. These are the places you’ve been. Pull the road to walk." : "114 surahs, from Al-Fatiha to An-Nas. Here are a few places to stop on the way. Pull the road to walk."}</Line>
                  </>
                ) : p.kind === "end" ? (
                  <>
                    <Big ink={INK} size={small ? 34 : 42}>The road goes on</Big>
                    <Line ink={INK}>{own ? `You’ve been in ${list(walked, "surah")}, and Durus had only been out for ${DAYS} days. Where to next?` : "It’s all still ahead, and 2027 is a whole year long. Where would you like to start?"}</Line>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1), paddingTop: space(1) }}>
                      {nextUp.map((s) => (
                        <Pill key={s} label={nameOf(s).en} bg="#FFFFFF" ink={INK.ink} onPress={() => onRead(s, 1)} />
                      ))}
                    </View>
                  </>
                ) : (
                  <>
                    <Name ar={nameOf(p.surah).ar} ink={INK.ink} size={small ? 54 : 68} />
                    <Big ink={INK} size={30}>{nameOf(p.surah).en}</Big>
                    {p.ayah ? <Ayah at={p.ayah} ink={INK.ink} size={25} /> : null}
                    <Line ink={INK}>{p.line}</Line>
                  </>
                )}
              </Words>
            </View>
          ),
        )}
      </View>

      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: insets.top + space(1), paddingHorizontal: space(2.5), gap: space(1) }}>
        <Along places={places} mine={[...visited]} active={active} w={w - space(5)} />
        <View pointerEvents="box-none" style={{ alignItems: "flex-end" }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onDone} hitSlop={12}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke={INK.ink} strokeWidth={1.9} strokeLinecap="round" />
            </Svg>
          </Pressable>
        </View>
      </View>
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + space(1.5), alignItems: "center", gap: space(1.25) }}>
        {last ? (
          <View style={{ alignItems: "center", gap: space(1.25), borderRadius: 28, paddingVertical: space(1.5), paddingHorizontal: space(2), backgroundColor: "rgba(255,248,230,0.9)" }}>
          <Ending f={m.f} ink={INK.ink} bg="#F2DDB0" on={{ bg: INK.ink, ink: "#FFF8E6" }} onDone={onDone} ground={SKIES[3][1]} words={INK.ink} name="durus-road" art={<RoadPicture />} />
          </View>
        ) : (
          <Pill label={active === 0 ? "Start walking" : "Walk on"} bg={INK.ink} ink="#FFF8E6" onPress={() => to(active + 1, 2100)} />
        )}
      </View>
    </View>
  );
}

export function RoadPicture() {
  const [w, h] = [360, 640];
  return (
    <>
      <Defs>
        <LinearGradient id="rpsky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={SKIES[3][0]} />
          <Stop offset="0.7" stopColor={SKIES[3][2]} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#rpsky)" />
      {STRIPS.slice(0, 5).map((s, k) => (
        <G key={k}>{s.draw(w, h)}</G>
      ))}
    </>
  );
}
