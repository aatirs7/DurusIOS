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
import { MARGIN, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS, arabicStyles } from "@/theme/typography";

import { BottomRow, GlassGrid, PAGES, TopRow, useTour, type Sky as SkyT } from "./Garden";
import { STORY } from "./heroes";
import { BITS, BLOOMS, PER_PAGE, STEMS, Sky, Stem } from "./Quiet";

/*
  The hybrids the owner asked for (13 Dec):

  - Five blooms: Bloom, but every tab's flower opens its own way: Search twists
    open, Read sweeps petal by petal, Progress rises up on a spring, Learn
    turns its two rings against each other, Barakah glows at night with
    sparkles.
  - Bloom + demo: those five flowers, smaller, with the chips, and under
    them a tiny demo of the tab drawn straight on the sky (no white card).
  - Meadow + demo: the growing meadow with the same tiny demos under the words.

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

const QUESTION = "I feel anxious";
const FOUND = [
  { ref: "13:28", reason: "Hearts find rest in remembering Allah" },
  { ref: "94:5", reason: "With hardship comes ease" },
];

function MiniSearch({ p, still }: { p: SkyT; still: boolean }) {
  const typed = useCount(QUESTION.length, 75, 400, still);
  const shown = useCount(FOUND.length, 450, 400 + QUESTION.length * 75 + 500, still);
  return (
    <View style={{ gap: space(1) }}>
      <View style={[pill(p.ink), { height: 40, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: space(1), paddingHorizontal: space(1.5) }]}>
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Circle cx={11} cy={11} r={6.5} stroke={p.soft} strokeWidth={2} fill="none" />
          <Path d="M16 16l4.5 4.5" stroke={p.soft} strokeWidth={2} strokeLinecap="round" />
        </Svg>
        <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, color: typed ? p.ink : p.soft }}>{typed ? QUESTION.slice(0, typed) : "Search the Quran"}</Text>
      </View>
      {FOUND.slice(0, shown).map((r) => {
        const [sn] = r.ref.split(":").map(Number);
        return (
          <Animated.View key={r.ref} entering={FadeInDown.duration(380).easing(Easing.out(Easing.cubic))} style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: space(1) }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: FONTS.uiMedium, fontSize: 14, color: p.ink }}>{r.reason}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft, marginLeft: space(1) }}>{`${SURAHS[sn - 1].en} ${r.ref}`}</Text>
          </Animated.View>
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
      <Animated.View key={at} entering={FadeIn.duration(250)}>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 15, color: p.ink }}>{transliterateQuranWord(FATIHA_2[at])}</Text>
      </Animated.View>
      <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft }}>Al-Fatiha 1:2, word by word</Text>
    </View>
  );
}

const ARing = Animated.createAnimatedComponent(Circle);

function MiniProgress({ p, still }: { p: SkyT; still: boolean }) {
  const g = useGrow(still, 1600, 300);
  const R = 30;
  const C = 2 * Math.PI * R;
  const ring = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - g.value * 0.37) }));
  const lit = useCount(11, 90, 500, still);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(3) }}>
      <View style={{ alignItems: "center", justifyContent: "center" }}>
        <Svg width={76} height={76} viewBox="0 0 76 76">
          <Circle cx={38} cy={38} r={R} stroke={withAlpha(CREAM, 0.5)} strokeWidth={7} fill="none" />
          <ARing cx={38} cy={38} r={R} stroke="#B9771F" strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={`${C} ${C}`} animatedProps={ring} transform="rotate(-90 38 38)" />
        </Svg>
        <Text style={{ position: "absolute", fontFamily: FONTS.uiMedium, fontSize: 15, color: p.ink }}>37%</Text>
      </View>
      <View style={{ gap: space(0.5) }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", width: 6 * 18, gap: 4 }}>
          {Array.from({ length: 30 }, (_, i) => (
            <View key={i} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: i >= 30 - lit ? "#B9771F" : withAlpha(CREAM, 0.5) }} />
          ))}
        </View>
        <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft }}>Each juz, from Juz Amma up</Text>
      </View>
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
        <Animated.View entering={FadeIn.duration(300)} style={{ flexDirection: "row", gap: space(0.75) }}>
          {CHOICES.map((x) => {
            const right = step >= 2 && x === "Lord";
            return (
              <View key={x} style={[pill(p.ink), { height: 32, borderRadius: 16, paddingHorizontal: space(1.25), justifyContent: "center" }, right ? { backgroundColor: withAlpha("#6E9A58", 0.85), borderColor: "#6E9A58" } : null]}>
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: right ? CREAM : p.ink }}>{x}</Text>
              </View>
            );
          })}
        </Animated.View>
      ) : null}
      {step >= 3 ? (
        <Animated.View entering={FadeIn.duration(300)}>
          <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 12, color: p.soft }}>It comes back just before you would forget it</Text>
        </Animated.View>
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
        <Animated.View entering={FadeIn.duration(300)} style={[pill(p.ink), { height: 30, borderRadius: 15, paddingHorizontal: space(1.5), justifyContent: "center" }]}>
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink }}>Morning adhkar, done</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const MINIS = { search: MiniSearch, read: MiniRead, progress: MiniProgress, learn: MiniLearn, barakah: MiniBarakah } as const;

export function MiniDemo({ pageKey, p, still }: { pageKey: string; p: SkyT; still: boolean }) {
  const M = MINIS[pageKey as keyof typeof MINIS];
  return M ? <M p={p} still={still} /> : null;
}

/* ---------- The looks ---------- */

function Chips({ pageKey, still }: { pageKey: string; still: boolean }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(0.75) }}>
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

function BloomPage({ onDone, top = 0, demo }: { onDone: () => void; top?: number; demo: boolean }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const size = demo ? Math.min(w * 0.42, h * 0.19, 170) : Math.min(w * 0.66, h * 0.32, 280);
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={p.label} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <View style={{ flex: demo ? 0.6 : 1 }} />
          <View style={{ alignItems: "center" }}>
            <PageBloom key={p.key} pageKey={p.key} size={size} still={t.still} />
          </View>
          <Animated.View key={`t${t.page}`} entering={t.still ? undefined : FadeIn.duration(700).delay(250)} style={{ alignItems: "center", marginTop: space(demo ? 2 : 3), gap: space(0.75) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: demo ? 30 : 34, lineHeight: demo ? 34 : 38, letterSpacing: -0.8, color: p.ink, textAlign: "center" }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, textAlign: "center", maxWidth: 300 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <View style={{ marginTop: space(2) }}>
            <Chips key={p.key} pageKey={p.key} still={t.still} />
          </View>
          {demo ? (
            <Animated.View key={`d${p.key}`} entering={t.still ? undefined : FadeIn.duration(500).delay(900)} style={{ marginTop: space(2.5) }}>
              <MiniDemo pageKey={p.key} p={p} still={t.still} />
            </Animated.View>
          ) : null}
          <View style={{ flex: 1 }} />
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}

/* Bloom with a different opening on each page, no demo. */
export function FiveBloomsLook(props: { onDone: () => void; top?: number }) {
  return <BloomPage {...props} demo={false} />;
}

/* The five openings, smaller, with a mini demo of the tab under the chips. */
export function BloomDemoLook(props: { onDone: () => void; top?: number }) {
  return <BloomPage {...props} demo />;
}

/* The growing meadow, kept low so a mini demo fits under the words. */
export function MeadowDemoLook({ onDone, top = 0 }: { onDone: () => void; top?: number }) {
  const insets = useSafeAreaInsets();
  const { width: w, height: h } = useWindowDimensions();
  const t = useTour(onDone);
  const p = PAGES[t.page];
  const sway = useSharedValue(0);
  useEffect(() => {
    if (t.still) return;
    sway.value = withRepeat(withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [t.still, sway]);
  const swayStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (sway.value - 0.5) * 6 }, { rotate: `${(sway.value - 0.5) * 0.8}deg` }] }));
  const shown = (t.page + 1) * PER_PAGE;
  return (
    <GestureDetector gesture={t.swipe}>
      <View style={{ flex: 1, backgroundColor: PAGES[0].top }}>
        <Sky at={t.at} />
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, swayStyle]}>
          {STEMS.slice(0, shown).map((_, k) => (
            <Stem key={k} k={k} w={w} h={h} still={t.still} short={0.55} />
          ))}
        </Animated.View>
        <GlassGrid w={w} h={h} />
        <View style={{ flex: 1, paddingTop: insets.top + top + space(1.5), paddingBottom: insets.bottom + space(1.5), paddingHorizontal: MARGIN }}>
          <TopRow label={`0${t.page + 1} / 0${PAGES.length}`} color={p.soft} ink={p.ink} last={t.last} onSkip={t.finish} />
          <Animated.View key={t.page} entering={t.still ? undefined : FadeIn.duration(700)} style={{ marginTop: space(2.5), gap: space(1) }}>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 11, letterSpacing: 2, color: p.soft }}>{p.label.toUpperCase()}</Text>
            <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 40, lineHeight: 44, letterSpacing: -1.1, color: p.ink }}>{p.title}</Text>
            <Text style={{ fontFamily: FONTS.uiRegular, fontSize: 15, lineHeight: 21, color: p.soft, maxWidth: 310 }}>{STORY[t.page].line}</Text>
          </Animated.View>
          <Animated.View key={`d${p.key}`} entering={t.still ? undefined : FadeInDown.duration(600).delay(500).easing(Easing.out(Easing.cubic))} style={{ marginTop: space(3) }}>
            <MiniDemo pageKey={p.key} p={p} still={t.still} />
          </Animated.View>
          <View style={{ flex: 1 }} />
          <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: p.ink, opacity: 0.75, marginBottom: space(1.5) }}>
            {t.last ? "Every ayah you keep, another flower." : "Your garden grows as you go."}
          </Text>
          <BottomRow page={t.page} ink={p.ink} last={t.last} onNext={() => t.go(t.page + 1)} />
        </View>
      </View>
    </GestureDetector>
  );
}
