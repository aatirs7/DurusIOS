/* eslint-disable no-restricted-syntax -- painted illustration: flower, sparkle and mini demo colours are artwork drawn on the sky, not UI tokens. */
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { transliterateQuranWord } from "@/engine/quranTranslit";
import { AYAHS, SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, globalIndex } from "@/quran/text";
import { MARGIN, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS, arabicStyles } from "@/theme/typography";

import { BottomRow, GlassGrid, PAGES, TopRow, useTour, type Sky as SkyT } from "./Garden";
import { STORY } from "./heroes";
import { BITS, BLOOMS, PER_PAGE, STEMS, Sky, Stem } from "./Quiet";

/*
  The Bloom and Meadow looks and their hybrids (owner, 13 Dec), one layout
  driven by a small config (LOOKS): centred or left, a bloom on top or on a
  tall stem or none, a meadow or not, chips, the page counter and the caption.

  Each tab's flower opens its own way (PageBloom): Search twists open, Read
  sweeps petal by petal, Progress rises on a spring, Learn turns its two rings
  against each other, Barakah glows at night with sparkles.

  The mini demos are drawings, not the app's screens: soft translucent pills on
  the sky in the page's own ink. Quran text comes from ./tanzil verbatim.
  No glass anywhere in them, so they may fade.
*/

type Colors = { petal: string; inner: string; heart: string };
const CREAM = "#FBF7EE";

/* ---------- The five flowers ---------- */

function Outer({ size, c }: { size: number; c: Colors }) {
  const r = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`${-r} ${-r} ${size} ${size}`} style={StyleSheet.absoluteFill}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <Ellipse key={a} cx={0} cy={-r * 0.52} rx={r * 0.24} ry={r * 0.44} fill={c.petal} opacity={0.92} transform={`rotate(${a})`} />
      ))}
    </Svg>
  );
}
function Inner({ size, c }: { size: number; c: Colors }) {
  const r = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`${-r} ${-r} ${size} ${size}`} style={StyleSheet.absoluteFill}>
      {[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((a) => (
        <Ellipse key={a} cx={0} cy={-r * 0.32} rx={r * 0.16} ry={r * 0.3} fill={c.inner} transform={`rotate(${a})`} />
      ))}
      <Circle r={r * 0.15} fill={c.heart} opacity={0.85} />
    </Svg>
  );
}

/* Grows 0 to 1 once on mount. The easing is read once (a new Easing function each render must not restart it). */
function useGrow(still: boolean, ms: number, delay = 0, ease = Easing.out(Easing.cubic)) {
  const g = useSharedValue(still ? 1 : 0);
  const easing = useRef(ease).current;
  useEffect(() => {
    if (still) return;
    g.value = withDelay(delay, withTiming(1, { duration: ms, easing }));
  }, [still, g, ms, delay, easing]);
  return g;
}

/* Search: twists open. */
function Twist({ size, c, still }: { size: number; c: Colors; still: boolean }) {
  const g = useGrow(still, 1500);
  const st = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ scale: 0.25 + g.value * 0.75 }, { rotate: `${(1 - g.value) * -80}deg` }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, st]}>
      <Outer size={size} c={c} />
      <Inner size={size} c={c} />
    </Animated.View>
  );
}

/* Read: petal by petal around the clock, like turning pages; then the heart. */
function SweepPetal({ size, c, a, k, still }: { size: number; c: Colors; a: number; k: number; still: boolean }) {
  const g = useGrow(still, 500, k * 140, Easing.out(Easing.back(1.6)));
  const r = size / 2;
  const st = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ rotate: `${a}deg` }, { scale: g.value }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, st]}>
      <Svg width={size} height={size} viewBox={`${-r} ${-r} ${size} ${size}`}>
        <Ellipse cx={0} cy={-r * 0.52} rx={r * 0.24} ry={r * 0.44} fill={c.petal} opacity={0.92} />
      </Svg>
    </Animated.View>
  );
}
function Sweep({ size, c, still }: { size: number; c: Colors; still: boolean }) {
  const g = useGrow(still, 600, 8 * 140, Easing.out(Easing.back(1.4)));
  const st = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ scale: 0.4 + g.value * 0.6 }] }));
  return (
    <View style={{ width: size, height: size }}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, k) => (
        <SweepPetal key={a} size={size} c={c} a={a} k={k} still={still} />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, st]}>
        <Inner size={size} c={c} />
      </Animated.View>
    </View>
  );
}

/* Progress: rises up from below on a spring, then the centre fills in. */
function Rise({ size, c, still }: { size: number; c: Colors; still: boolean }) {
  const g = useGrow(still, 1300, 0, Easing.out(Easing.back(1.3)));
  const i = useGrow(still, 700, 900, Easing.out(Easing.back(2)));
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, g.value * 2), transform: [{ translateY: (1 - g.value) * 90 }, { scale: 0.55 + g.value * 0.45 }] }));
  const ist = useAnimatedStyle(() => ({ transform: [{ scale: i.value }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, st]}>
      <Outer size={size} c={c} />
      <Animated.View style={[StyleSheet.absoluteFill, ist]}>
        <Inner size={size} c={c} />
      </Animated.View>
    </Animated.View>
  );
}

/* Learn: the two rings turn against each other and lock into place. */
function Counter({ size, c, still }: { size: number; c: Colors; still: boolean }) {
  const g = useGrow(still, 1700, 0, Easing.out(Easing.exp));
  const o = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ rotate: `${(1 - g.value) * 140}deg` }, { scale: 0.6 + g.value * 0.4 }] }));
  const n = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ rotate: `${(1 - g.value) * -220}deg` }, { scale: 1.4 - g.value * 0.4 }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, o]}>
        <Outer size={size} c={c} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, n]}>
        <Inner size={size} c={c} />
      </Animated.View>
    </View>
  );
}

/* Barakah: a slow glow at night, a soft halo breathing and sparkles around it. */
function Spark({ x, y, d, still }: { x: number; y: number; d: number; still: boolean }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    v.value = withDelay(d, withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0.2, { duration: 1300 })), -1, false));
  }, [still, v, d]);
  const st = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.6 + v.value * 0.5 }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: x - 7, top: y - 7 }, st]}>
      <Svg width={14} height={14} viewBox="0 0 24 24">
        <Path d="M12 2.5l2.1 6.4 6.4 2.1-6.4 2.1L12 19.5l-2.1-6.4L3.5 11l6.4-2.1z" fill="#F6E7B8" />
      </Svg>
    </Animated.View>
  );
}
function Glow({ size, c, still }: { size: number; c: Colors; still: boolean }) {
  const g = useGrow(still, 2200, 0, Easing.inOut(Easing.cubic));
  const b = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    b.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, b]);
  const halo = useAnimatedStyle(() => ({ opacity: g.value * (0.35 + b.value * 0.3), transform: [{ scale: 1 + b.value * 0.12 }] }));
  const st = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ scale: 0.9 + g.value * 0.1 }] }));
  const r = size / 2;
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, halo]}>
        <Svg width={size} height={size}>
          <Circle cx={r} cy={r} r={r * 0.95} fill="#F6E7B8" opacity={0.18} />
          <Circle cx={r} cy={r} r={r * 0.7} fill="#F6E7B8" opacity={0.2} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, st]}>
        <Outer size={size} c={c} />
        <Inner size={size} c={c} />
      </Animated.View>
      {[
        [0.08, 0.2, 0],
        [0.92, 0.15, 500],
        [0.98, 0.7, 1000],
        [0.05, 0.8, 1500],
        [0.5, -0.02, 750],
      ].map(([x, y, d]) => (
        <Spark key={`${x}${y}`} x={x * size} y={y * size} d={d} still={still} />
      ))}
    </View>
  );
}

const OPENINGS = { search: Twist, read: Sweep, progress: Rise, learn: Counter, barakah: Glow } as const;

export function PageBloom({ pageKey, size, still }: { pageKey: string; size: number; still: boolean }) {
  const F = OPENINGS[pageKey as keyof typeof OPENINGS] ?? Twist;
  return <F size={size} c={BLOOMS[pageKey]} still={still} />;
}

/* ---------- The mini demos, drawn on the sky ---------- */

/* A counter that steps up every `ms` from `from` to `to`, after `delay`. Under Reduce Motion it is at `to`. */
function useCount(to: number, ms: number, delay: number, still: boolean) {
  const [n, setN] = useState(still ? to : 0);
  useEffect(() => {
    if (still) return;
    let id: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      id = setInterval(() => setN((x) => (x >= to ? x : x + 1)), ms);
    }, delay);
    return () => {
      clearTimeout(start);
      if (id) clearInterval(id);
    };
  }, [to, ms, delay, still]);
  return n;
}

const pill = (ink: string) => ({
  backgroundColor: withAlpha(CREAM, 0.42),
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: withAlpha(CREAM, 0.85),
  shadowColor: ink,
});

/* Fades and lifts its children in once, on mount: drawn here rather than as a layout
   animation, which could land without its fade when nested in another entering view. */
function Appear({ delay = 0, still, children, style }: { delay?: number; still: boolean; children: React.ReactNode; style?: object }) {
  const g = useGrow(still, 900, delay, Easing.inOut(Easing.cubic));
  const st = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ translateY: (1 - g.value) * 10 }] }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}

const QUESTION = "I'm anxious about my future and can't sleep";
/* Reasons in the app's own voice: a full sentence on why this ayah answers the question (the owner, 14 Dec: the demo's short tags undersold the real results). */
const INTRO = "Here are some places in the Quran that bring comfort and peace.";
const FOUND = [
  { ref: "13:28", reason: "Speaks of hearts finding rest in the remembrance of Allah, the cure for a restless mind." },
  { ref: "65:3", reason: "Promises that whoever relies on Allah, He is enough for them, providing from where they never expected." },
  { ref: "94:5", reason: "Reminds that with every hardship comes ease." },
]

/* Search, drawn like the app's results: the reason, the ayah in Arabic, where it is, a hairline between. */
function MiniSearch({ p, still }: { p: SkyT; still: boolean; compact?: boolean }) {
  const typed = useCount(QUESTION.length, 45, 500, still);
  /* One result at a time, slowly, after the question is typed. */
  const shown = useCount(FOUND.length + 1, 700, 500 + QUESTION.length * 45 + 600, still);
  /* Two results, each in full like the app: the reason as a sentence, the ayah, where it is. */
  const rows = 2;
  const intro = shown > 0;
  return (
    <View style={{ gap: space(0.5) }}>
      <View style={[pill(p.ink), { height: 40, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: space(1), paddingHorizontal: space(1.5), marginBottom: space(0.25) }]}>
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Circle cx={11} cy={11} r={6.5} stroke={p.soft} strokeWidth={2} fill="none" />
          <Path d="M16 16l4.5 4.5" stroke={p.soft} strokeWidth={2} strokeLinecap="round" />
        </Svg>
        <Text numberOfLines={1} ellipsizeMode="head" style={{ flexShrink: 1, fontFamily: FONTS.uiRegular, fontSize: 14, color: typed ? p.ink : p.soft }}>{typed ? QUESTION.slice(0, typed) : "Search the Quran"}</Text>
      </View>
      {/* The line the app opens its answer with. */}
      {intro ? (
        <Appear still={still} style={{ flexDirection: "row", justifyContent: "center", gap: space(0.75), paddingHorizontal: space(1) }}>
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink }}>{"\u2726"}</Text>
          <Text numberOfLines={2} style={{ flexShrink: 1, textAlign: "center", fontFamily: FONTS.uiRegular, fontSize: 13, lineHeight: 18, color: p.ink }}>
            {INTRO}
          </Text>
        </Appear>
      ) : null}
      {FOUND.slice(0, Math.min(Math.max(0, shown - 1), rows)).map((r, i) => {
        const [sn, an] = r.ref.split(":").map(Number);
        return (
          <Appear key={r.ref} still={still} style={{ paddingTop: space(0.75), paddingHorizontal: space(0.5), borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: withAlpha(p.ink as `#${string}`, 0.18) }}>
            <Text numberOfLines={2} style={{ fontFamily: FONTS.uiMedium, fontSize: 13, lineHeight: 17, color: p.ink }}>{r.reason}</Text>
            {/* The ayah on the right, where it is on the left, as the app sets them. */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: space(1) }}>
              <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft }}>{`${SURAHS[sn - 1].en} ${r.ref}`}</Text>
              <Text selectable={false} numberOfLines={1} style={[arabicStyles.title, { flex: 1, color: p.ink, fontSize: 20, lineHeight: 36, textAlign: "right" }]}>
                {ayahForDisplay(globalIndex(sn, an))}
              </Text>
            </View>
          </Appear>
        );
      })}
    </View>
  );
}

const FATIHA_2 = AYAHS["1:2"].split(" ");

function MiniRead({ p, still }: { p: SkyT; still: boolean }) {
  const step = useCount(FATIHA_2.length * 3, 650, 500, still);
  const at = still ? 2 : step % FATIHA_2.length;
  return (
    <View style={{ alignItems: "center", gap: space(0.5) }}>
      <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", gap: space(0.5) }}>
        {FATIHA_2.map((word, i) => (
          <View key={`${word}${i}`} style={[{ borderRadius: 12, paddingHorizontal: space(0.75) }, i === at ? pill(p.ink) : null]}>
            <Text selectable={false} style={[arabicStyles.title, { color: p.ink, fontSize: 26, lineHeight: 50 }]}>
              {word}
            </Text>
          </View>
        ))}
      </View>
      <Appear key={at} still={still}>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 15, color: p.ink }}>{transliterateQuranWord(FATIHA_2[at])}</Text>
      </Appear>
      <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft }}>Al-Fatiha 1:2, word by word</Text>
    </View>
  );
}

const ARing = Animated.createAnimatedComponent(Circle);

/* One day's bar in the week chart, rising after the one before it. */
function WeekBar({ k, to, still }: { k: number; to: number; still: boolean }) {
  const g = useGrow(still, 900, 400 + k * 110, Easing.out(Easing.cubic));
  const H = 64;
  const st = useAnimatedStyle(() => ({ height: 4 + g.value * to * H }));
  return (
    <View style={{ height: H + 4, justifyContent: "flex-end" }}>
      <Animated.View style={[{ width: 13, borderRadius: 6.5, backgroundColor: k === 6 ? "#B9771F" : withAlpha("#B9771F", 0.55) }, st]} />
    </View>
  );
}

const WEEK = [0.35, 0.6, 0.45, 0.8, 0.55, 0.7, 1];
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/* Progress: the ring of what is memorized beside this week's revision, as on the Progress tab. */
function MiniProgress({ p, still }: { p: SkyT; still: boolean }) {
  const g = useGrow(still, 1600, 300);
  const R = 42;
  const C = 2 * Math.PI * R;
  const ring = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - g.value * 0.37) }));
  return (
    <View style={{ alignItems: "center", gap: space(1.5) }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(4) }}>
        <View style={{ alignItems: "center", justifyContent: "center" }}>
          <Svg width={104} height={104} viewBox="0 0 104 104">
            <Circle cx={52} cy={52} r={R} stroke={withAlpha(CREAM, 0.55)} strokeWidth={9} fill="none" />
            <ARing cx={52} cy={52} r={R} stroke="#B9771F" strokeWidth={9} fill="none" strokeLinecap="round" strokeDasharray={`${C} ${C}`} animatedProps={ring} transform="rotate(-90 52 52)" />
          </Svg>
          <View style={{ position: "absolute", alignItems: "center" }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 22, color: p.ink }}>37%</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 11, color: p.soft }}>memorized</Text>
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 7 }}>
            {WEEK.map((to, k) => (
              <View key={k} style={{ alignItems: "center", gap: 4 }}>
                <WeekBar k={k} to={to} still={still} />
                <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 10, color: p.soft }}>{DAYS[k]}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft }}>This week</Text>
        </View>
      </View>
      <Appear delay={1400} still={still} style={[pill(p.ink), { height: 30, borderRadius: 15, paddingHorizontal: space(1.5), justifyContent: "center" }]}>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink }}>Juz Amma, 31 of 37 surahs</Text>
      </Appear>
    </View>
  );
}

const LEARN_WORD = AYAHS["1:2"].split(" ")[2];
const CHOICES = ["said", "Lord", "day", "earth"];

function MiniLearn({ p, still }: { p: SkyT; still: boolean }) {
  const step = useCount(3, 1100, 600, still);
  return (
    <View style={{ alignItems: "center", gap: space(1) }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: space(1.5) }}>
        <Text selectable={false} style={[arabicStyles.title, { color: p.ink, fontSize: 34, lineHeight: 60 }]}>
          {LEARN_WORD}
        </Text>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 15, color: p.soft }}>{transliterateQuranWord(LEARN_WORD)}</Text>
      </View>
      {step >= 1 ? (
        <Appear still={still} style={{ flexDirection: "row", gap: space(0.75) }}>
          {CHOICES.map((x) => {
            const right = step >= 2 && x === "Lord";
            return (
              <View key={x} style={[pill(p.ink), { height: 32, borderRadius: 16, paddingHorizontal: space(1.25), justifyContent: "center" }, right ? { backgroundColor: withAlpha("#6E9A58", 0.85), borderColor: "#6E9A58" } : null]}>
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: right ? CREAM : p.ink }}>{x}</Text>
              </View>
            );
          })}
        </Appear>
      ) : null}
      {step >= 3 ? (
        <Appear still={still}>
          <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft }}>It comes back just before you would forget it</Text>
        </Appear>
      ) : null}
    </View>
  );
}

const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

function MiniBarakah({ p, still }: { p: SkyT; still: boolean }) {
  const done = useCount(PRAYERS.length + 1, 420, 500, still);
  return (
    <View style={{ alignItems: "center", gap: space(1.25) }}>
      <View style={{ flexDirection: "row", gap: space(1.5) }}>
        {PRAYERS.map((x, i) => {
          const on = i < done;
          return (
            <View key={x} style={{ alignItems: "center", gap: 4 }}>
              <View style={[{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" }, on ? { backgroundColor: "#F1D27A" } : pill(p.ink)]}>
                {on ? (
                  <Svg width={14} height={14} viewBox="0 0 24 24">
                    <Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#2E3164" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                ) : null}
              </View>
              <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 11, color: p.soft }}>{x}</Text>
            </View>
          );
        })}
      </View>
      {done > PRAYERS.length ? (
        <Appear still={still} style={[pill(p.ink), { height: 30, borderRadius: 15, paddingHorizontal: space(1.5), justifyContent: "center" }]}>
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink }}>Morning adhkar, done</Text>
        </Appear>
      ) : null}
    </View>
  );
}

const MINIS = { search: MiniSearch, read: MiniRead, progress: MiniProgress, learn: MiniLearn, barakah: MiniBarakah } as const;

/* `compact`: the look has a flower above, so the demos keep small. */
export function MiniDemo({ pageKey, p, still, compact = false }: { pageKey: string; p: SkyT; still: boolean; compact?: boolean }) {
  const M = MINIS[pageKey as keyof typeof MINIS];
  return M ? <M p={p} still={still} compact={compact} /> : null;
}

/* ---------- The looks ---------- */

function Chips({ pageKey, still, center }: { pageKey: string; still: boolean; center: boolean }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: center ? "center" : "flex-start", gap: space(0.75) }}>
      {BITS[pageKey].map((b, i) => (
        <Animated.View
          key={`${pageKey}${b}`}
          entering={still ? undefined : FadeInDown.duration(500).delay(500 + i * 140).easing(Easing.out(Easing.cubic))}
          style={{ paddingHorizontal: space(1.5), height: 30, borderRadius: 15, justifyContent: "center", backgroundColor: withAlpha(CREAM, 0.6), borderWidth: StyleSheet.hairlineWidth, borderColor: withAlpha(CREAM, 0.95) }}
        >
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: "#16202E" }}>{b}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

/* The meadow behind a look: it grows as the pages turn, swaying a little. `short` keeps it low. */
export function Meadow({ page, short, still, count, snow = false }: { page: number; short: number; still: boolean; count?: number; snow?: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const sway = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    sway.value = withRepeat(withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, sway]);
  const swayStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (sway.value - 0.5) * 6 }, { rotate: `${(sway.value - 0.5) * 0.8}deg` }] }));
  const shown = Math.min(STEMS.length, count ?? (page + 1) * PER_PAGE);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, swayStyle]}>
      {STEMS.slice(0, shown).map((_, k) => (
        <Stem key={k} k={k} w={w} h={h} still={still} short={short} snow={snow} />
      ))}
    </Animated.View>
  );
}

/* The tab's own flower on a tall stem, growing up out of the meadow on the right. */
function StemBloom({ pageKey, still }: { pageKey: string; still: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const size = Math.min(w * 0.34, 140);
  const stemH = h * 0.26;
  const boxH = stemH + size;
  const g = useGrow(still, 1300, 0, Easing.out(Easing.cubic));
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - g.value) * boxH }] }));
  const cx = size / 2;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", right: w * 0.08, bottom: 0, width: size, height: boxH }, st]}>
      <Svg width={size} height={boxH} style={StyleSheet.absoluteFill}>
        <Path d={`M${cx} ${boxH} Q${cx - 14} ${boxH - stemH / 2} ${cx} ${size / 2}`} stroke="#5E8B4A" strokeWidth={3} fill="none" />
        <Path d={`M${cx - 2} ${boxH - stemH * 0.45} q-22 -6 -30 -24 q18 2 30 24`} fill="#6E9A58" />
      </Svg>
      <PageBloom pageKey={pageKey} size={size} still={still} />
    </Animated.View>
  );
}

/* The small line over the meadow, one per page. */
const CAPTIONS: Record<string, string> = {
  search: "Ask in your own words.",
  read: "Every word, explained.",
  progress: "A little more each day.",
  learn: "One word at a time.",
  barakah: "Small deeds, done daily.",
};

/* Room for the tallest mini demo (the search with two results), kept whether or not it is filled yet. */
const DEMO_H = 250;

type LookConfig = {
  center: boolean;
  bloom: "top" | "stem" | "none";
  meadow: number; // 0: no meadow, else how tall (fraction of the usual)
  chips: boolean;
  counter: boolean; // "01 / 05" top left and the small eyebrow over the title
  caption: boolean; // "Your garden grows as you go."
};

function HybridLook({ onDone, top = 0, c }: { onDone: () => void; top?: number; c: LookConfig }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const align = c.center ? ("center" as const) : ("left" as const);
  /*
    Under the flower the page is a set stack: the row on top 30, the words
    about 136, the demo 250 with its 24 above, the caption 42, Next 48, 530
    in all. A 667 high phone has 623 between its edges, so with the flower
    at 0.16 of the height (107) the stack ran 14 past the foot and Next sat
    against the edge of the screen. There the flower is smaller (80), and
    the demo below may give way before Next is ever pushed off (larger text).
  */
  const bloomSize = Math.min(w * 0.42, h * (c.meadow ? (h < 700 ? 0.12 : 0.16) : 0.19), 170);
  const big = !c.center;
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        {c.meadow ? <Meadow page={t.page} short={c.meadow} still={t.still} /> : null}
        {c.bloom === "stem" ? <StemBloom key={p.key} pageKey={p.key} still={t.still} /> : null}
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={c.counter ? `0${t.page + 1} / 0${PAGES.length}` : p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          {c.bloom === "top" ? (
            <>
              <View style={{ flex: 0.5 }} />
              <View style={{ alignItems: "center" }}>
                <PageBloom key={p.key} pageKey={p.key} size={bloomSize} still={t.still} />
              </View>
            </>
          ) : null}
          <Animated.View
            key={`t${t.page}`}
            entering={t.still ? undefined : FadeIn.duration(700).delay(c.bloom === "top" ? 250 : 0)}
            style={{ alignItems: c.center ? "center" : "flex-start", marginTop: space(c.bloom === "top" ? 2 : 3), gap: space(c.center ? 0.75 : 1) }}
          >
            {c.counter ? <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 11, letterSpacing: 2, color: p.soft }}>{p.label.toUpperCase()}</Text> : null}
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: big ? 40 : 32, lineHeight: big ? 44 : 36, letterSpacing: big ? -1.1 : -0.8, color: p.ink, textAlign: align }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, textAlign: align, maxWidth: c.center ? 300 : 310 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          {c.chips ? (
            <View style={{ marginTop: space(2) }}>
              <Chips key={p.key} pageKey={p.key} still={t.still} center={c.center} />
            </View>
          ) : null}
          {/* A fixed height, so results arriving never push the flower and the words around (owner: the screen shifted). */}
          <Animated.View key={`d${p.key}`} entering={t.still ? undefined : FadeIn.duration(900).delay(c.chips ? 900 : 600)} style={{ marginTop: space(c.chips ? 2.5 : 3), height: DEMO_H, flexShrink: 1, overflow: "hidden" }}>
            <MiniDemo pageKey={p.key} p={p} still={t.still} compact={c.bloom !== "none" || c.chips} />
          </Animated.View>
          <View style={{ flex: 1 }} />
          {c.caption ? (
            /* On a cream pill so it reads over the flowers; worded about memorizing, not a garden feature the app does not have. */
            <View style={{ alignSelf: c.center ? "center" : "flex-start", marginBottom: space(1.5), paddingHorizontal: space(1.5), height: 30, borderRadius: 15, justifyContent: "center", backgroundColor: withAlpha(CREAM, 0.85) }}>
              <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: "#16202E" }}>{CAPTIONS[p.key] ?? ""}</Text>
            </View>
          ) : null}
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}

/* Bloom garden is the one look (owner, 14 Dec: get rid of the other flower options). */
export const LOOKS = {
  /* Bloom over a low meadow: the flower on top, the garden growing underneath. */
  bloomGarden: { center: true, bloom: "top", meadow: 0.35, chips: false, counter: false, caption: true },
} satisfies Record<string, LookConfig>;

export function Look({ name, onDone, top }: { name: keyof typeof LOOKS; onDone: () => void; top?: number }) {
  return <HybridLook onDone={onDone} top={top} c={LOOKS[name]} />;
}
