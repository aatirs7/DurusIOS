/* eslint-disable no-restricted-syntax -- painted illustration: the sky and the water are artwork, not UI tokens. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { knownFaces, tenCommon } from "./collect";
import { DAYS, has, LAUNCH_DAY, pagesFor, type Figures, type PageKey } from "./figures";
import { Ayah, Big, END_TITLE, endLine, Ending, Frame, Giant, Kawthar, Line, Pill, useStory, wish, WISHES, Word, type Ink, type StoryProps } from "./kit";
import { earlyWords, factOf, INSTEAD, longDay, plainNumber, type FactKey } from "./say";
import { useWrapped } from "./store";

/*
  "Water": every little bit is a drop, and the person pours it. Holding the
  button fills the page while the number climbs, and the words turn from dark
  to pale where the water covers them. It ends as a sea at sunrise.
*/
type Key = Exclude<PageKey, "flower">;
type Hex = `#${string}`;
type Pool = { sky: [Hex, Hex]; sea: [Hex, Hex] };
const DRY: Ink = { ink: "#0D2B45", soft: "#234560" };
const WET: Ink = { ink: "#F4FCFA", soft: "#DDF1F0" };
const POOLS: Record<Key, Pool> = {
  open: { sky: ["#FDF3E4", "#CFEAE8"], sea: ["#1C8C93", "#0B4F6B"] },
  days: { sky: ["#FDEBD8", "#F9D9C4"], sea: ["#1D7F9C", "#0B3F63"] },
  early: { sky: ["#E9F6F1", "#C6E9DF"], sea: ["#147F72", "#0A4A52"] },
  time: { sky: ["#FFF3DC", "#D4ECE3"], sea: ["#13857F", "#0A4860"] },
  ayahs: { sky: ["#E8F0FB", "#C9DDF5"], sea: ["#2B6FB3", "#15356F"] },
  surah: { sky: ["#FBEFE8", "#F3D3CB"], sea: ["#3A6FA8", "#1C3468"] },
  words: { sky: ["#EDF7E9", "#CDEBD3"], sea: ["#1C8467", "#0B4A4E"] },
  heart: { sky: ["#FCEBEF", "#EFD0E2"], sea: ["#6A5AA8", "#33286A"] },
  good: { sky: ["#FFF1D6", "#FBDDAF"], sea: ["#167A83", "#0B4159"] },
  wish: { sky: ["#E6F4F7", "#C3E3EC"], sea: ["#17839A", "#0A4464"] },
  end: { sky: ["#9DB9E8", "#FFD9A6"], sea: ["#2A6C9B", "#123A66"] },
};

/* Where the surface lies on each page, as a share of the height: before pouring, and after. */
const LOW = 0.8;
const FULL = 0.17;
const REST: Partial<Record<Key, number>> = { open: 0.7, early: 0.74, surah: 0.76, words: 0.17, wish: 0.8, end: 0.6 };
const POURS: Key[] = ["time", "ayahs", "heart", "good"];
/* A page that holds an ayah: the water comes up to just under it, and never over the text. */
const UNDER_AYAH = { low: 0.93, full: 0.78 };

/* ---------- The water ---------- */

/* One long wave: two crests to the screen's width, so moving it by a width joins up. */
function waveLine(w: number, a: number, h: number): string {
  let d = `M0 ${h}V${a}`;
  for (let i = 0; i < 6; i++) d += `q${w / 8} ${-a * 1.9} ${w / 4} 0t${w / 4} 0`;
  return `${d}V${h}Z`;
}
function Wave({ w, color, ms, back, a, still }: { w: number; color: string; ms: number; back?: boolean; a: number; still: boolean }) {
  const g = useSharedValue(0);
  useEffect(() => {
    if (!still) g.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1);
    return () => cancelAnimation(g);
  }, [still, g, ms]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: (back ? g.value - 1 : -g.value) * w }] }));
  const h = a * 3;
  return (
    <Animated.View style={[{ position: "absolute", left: 0, top: -a * 2, width: w * 3, height: h }, st]}>
      <Svg width={w * 3} height={h}>
        <Path d={waveLine(w, a, h)} fill={color} />
      </Svg>
    </Animated.View>
  );
}

function Sea({ pool, level, w, h, still, children }: { pool: Pool; level: SharedValue<number>; w: number; h: number; still: boolean; children: ReactNode }) {
  const down = useAnimatedStyle(() => ({ transform: [{ translateY: level.value }] }));
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: -level.value }] }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: w, height: h }, down]}>
        <Wave w={w} a={11} ms={7000} back color={withAlpha(pool.sea[0], 0.45)} still={still} />
        <Wave w={w} a={8} ms={4600} color={pool.sea[0]} still={still} />
      </Animated.View>
      {/* What is under the surface: the water, and the same words again in pale. */}
      <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="under" style={[{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden" }, down]}>
        <Animated.View key={pool.sea[0]} entering={still ? undefined : FadeIn.duration(700)} style={[StyleSheet.absoluteFill, { backgroundColor: pool.sea[0] }]}>
          <Svg width={w} height={h}>
            <Defs>
              <LinearGradient id={`sea${pool.sea[0].slice(1)}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={pool.sea[0]} />
                <Stop offset="0.75" stopColor={pool.sea[1]} />
              </LinearGradient>
            </Defs>
            <Rect width={w} height={h} fill={`url(#sea${pool.sea[0].slice(1)})`} />
          </Svg>
        </Animated.View>
        <Animated.View style={[{ width: w, height: h }, up]}>{children}</Animated.View>
      </Animated.View>
    </>
  );
}

/* Falls while the button is held, from above down to the surface. */
function Stream({ level, on, w, h, color }: { level: SharedValue<number>; on: SharedValue<number>; w: number; h: number; color: string }) {
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, on.value * 4), transform: [{ translateY: level.value * on.value - h + 4 }] }));
  const ring = useAnimatedStyle(() => ({ opacity: on.value * 0.8, transform: [{ translateY: level.value - 9 }, { scaleX: 0.4 + 0.6 * on.value }] }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: w / 2 - 7, top: 0, width: 14, height: h, borderRadius: 7, backgroundColor: color }, st]} />
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: w / 2 - 60, top: 0, width: 120, height: 20 }, ring]}>
        <Svg width={120} height={20}>
          <Ellipse cx={60} cy={10} rx={56} ry={7} stroke="#FFFFFF" strokeWidth={2} fill="none" opacity={0.7} />
          <Ellipse cx={60} cy={10} rx={32} ry={4} stroke="#FFFFFF" strokeWidth={2} fill="none" opacity={0.9} />
        </Svg>
      </Animated.View>
    </>
  );
}

function SeaSun({ w, h }: { w: number; h: number }) {
  return (
    <>
      <Defs>
        <RadialGradient id="wtsun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFFBEA" stopOpacity={1} />
          <Stop offset="0.2" stopColor="#FFF0C2" stopOpacity={1} />
          <Stop offset="0.27" stopColor="#FFE3A4" stopOpacity={0.55} />
          <Stop offset="1" stopColor="#FFD58A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={w / 2} cy={h} r={w * 0.72} fill="url(#wtsun)" />
    </>
  );
}
/* The sun's path on the water: short bars, wider and fainter as they come nearer. */
const glint = (w: number, top: number, n: number, step: number) =>
  Array.from({ length: n }, (_, i) => {
    const half = w * (0.09 + i * 0.014) * (i % 2 ? 0.7 : 1);
    return <Rect key={i} x={w / 2 - half} y={top + i * step} width={half * 2} height={step * 0.32} rx={step * 0.16} fill="#FFE7B0" opacity={Math.max(0.1, 0.85 - i * 0.075)} />;
  });

/* ---------- The words, drawn twice: over the water and under it ---------- */

type P = { f: Figures; ink: Ink; w: number; h: number; small: boolean; share: number; n365: number; wishes: string[] };

function Fact({ k, f, ink, w, h, share }: P & { k: FactKey }) {
  const x = factOf(k, f)!;
  return (
    <>
      <View accessible accessibilityLabel={`${plainNumber(x.count)} ${x.unit}`} style={{ alignSelf: "stretch" }}>
        <Giant text={share === 0 ? "?" : plainNumber(Math.max(1, Math.round(x.count * share)))} ink={ink.ink} w={w} max={h * 0.24} />
        <Big ink={ink}>{x.unit}</Big>
      </View>
      <Line ink={ink}>{x.line}</Line>
    </>
  );
}

function body(k: Key, q: P): ReactNode {
  const { f, ink, w, h, small, n365 } = q;
  switch (k) {
    case "open":
      return (
        <>
          <Line ink={ink}>Your 2026 in Durus</Line>
          <Big ink={ink} size={small ? 42 : 50}>
            Drop by drop
          </Big>
          <Line ink={ink}>This is what you read, what you learned and the good you did in your first days. Hold the button on each page to pour it in.</Line>
        </>
      );
    case "days":
      return (
        <>
          <View accessible accessibilityLabel={`Most apps had 365 days this year. Durus had ${DAYS}.`} style={{ alignSelf: "stretch" }}>
            <Line ink={ink}>{n365 <= DAYS ? "Durus had" : "Most apps had"}</Line>
            <Giant text={String(n365)} ink={ink.ink} w={w} max={h * 0.27} />
            <Line ink={ink}>days of this year</Line>
          </View>
          <Line ink={ink}>{`We only launched on ${longDay(LAUNCH_DAY)}. What a way to start.`}</Line>
        </>
      );
    case "early": {
      const x = earlyWords(f.first, LAUNCH_DAY);
      return (
        <>
          <Big ink={ink} size={small ? 38 : 46}>
            {x.title}
          </Big>
          <Line ink={ink}>{x.line}</Line>
        </>
      );
    }
    case "time":
      return has.time(f) ? (
        <Fact k="time" {...q} />
      ) : (
        <>
          <Big ink={ink} size={36}>
            {INSTEAD.time.title}
          </Big>
          <Ayah at={INSTEAD.time.at} ink={ink.ink} size={28} />
          <Line ink={ink}>{INSTEAD.time.line}</Line>
          <Line ink={ink}>Az-Zalzala 99:7</Line>
        </>
      );
    case "ayahs":
      return has.ayahs(f) ? (
        <Fact k="ayahs" {...q} />
      ) : (
        <>
          <Giant text={q.share === 0 ? "?" : String(Math.max(1, Math.round(604 * q.share)))} ink={ink.ink} w={w} max={h * 0.24} />
          <Big ink={ink}>pages, all yours to discover</Big>
          <Line ink={ink}>{INSTEAD.ayahs.line}</Line>
        </>
      );
    case "surah": {
      const x = SURAHS[(f.surah ?? 1) - 1];
      return (
        <>
          <Line ink={ink}>The one you kept coming back to</Line>
          <Word size={72} color={ink.ink}>
            {x.ar}
          </Word>
          <Big ink={ink} size={40}>
            {x.en}
          </Big>
          <Line ink={ink}>{x.meaning}</Line>
        </>
      );
    }
    case "words": {
      const x = factOf("words", f);
      const ten = x ? null : tenCommon();
      return (
        <>
          <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", columnGap: space(2.25) }}>
            {(ten ? ten.faces : knownFaces(12)).map((y, i) => (
              <Word key={y} size={[34, 27, 38, 30][i % 4] * (small ? 0.8 : 1)} color={ink.ink}>
                {y}
              </Word>
            ))}
          </View>
          <Big ink={ink}>{x ? `You know ${plainNumber(x.count)} words of the Quran` : ten!.percent > 0 ? `These ten words are ${ten!.percent}% of the Quran` : "Ten words you will meet again and again"}</Big>
          <Line ink={ink}>{x ? x.line : INSTEAD.words.line}</Line>
        </>
      );
    }
    case "heart":
      return has.heart(f) ? (
        <Fact k="heart" {...q} />
      ) : (
        <>
          <Kawthar ink={ink.ink} small={small} />
          <Big ink={ink}>{INSTEAD.heart.title}</Big>
          <Line ink={ink}>{INSTEAD.heart.line}</Line>
        </>
      );
    case "good":
      return <Fact k="good" {...q} />;
    case "wish":
      return (
        <>
          <Big ink={ink} size={36}>
            What would you like more of in 2027?
          </Big>
          <Line ink={ink}>Add as many as you like. It is only for you.</Line>
          {/* The drops themselves stand over the water, see below. */}
          <View style={{ height: DROPS_H }} />
        </>
      );
    case "end":
      return (
        <>
          <Big ink={ink} size={small ? 32 : 40}>
            {END_TITLE}
          </Big>
          <Line ink={ink}>{endLine(q.wishes)}</Line>
        </>
      );
  }
}

const DROPS_H = 230;
function Page({ k, q, top, bottom }: { k: Key; q: P; top: number; bottom: number }) {
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: top, paddingBottom: bottom, alignItems: "center", justifyContent: k === "end" ? "flex-start" : "center" }]}>
      <View pointerEvents="box-none" style={{ width: q.w, alignItems: "center", gap: space(q.small ? 1.25 : 2) }}>
        {body(k, q)}
      </View>
    </View>
  );
}

/* A drop to add for each wish. Filled once it is in. */
const DROP = "M50 6C64 30 88 48 88 74A38 38 0 0 1 12 74C12 48 36 30 50 6Z";
function Drops({ wishes }: { wishes: string[] }) {
  return (
    <View style={{ position: "absolute", bottom: 0, height: DROPS_H, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space(1), rowGap: 0 }}>
      {WISHES.map((x) => {
        const on = wishes.includes(x);
        return (
          <Pressable key={x} accessibilityRole="button" accessibilityLabel={x} accessibilityState={{ selected: on }} onPress={() => wish(x)} style={{ width: 100, height: 114 }}>
            <Svg width={100} height={114}>
              <Path d={DROP} fill={on ? "#17839A" : "#FFFFFF"} opacity={on ? 1 : 0.75} stroke="#17839A" strokeWidth={1.5} />
            </Svg>
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingTop: 34, paddingHorizontal: 17 }]}>
              <Text maxFontSizeMultiplier={1} style={{ fontFamily: FONTS.uiMedium, fontSize: x.length > 9 ? 12 : 13.5, lineHeight: 16, color: on ? WET.ink : DRY.ink, textAlign: "center" }}>
                {x}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const POUR_MS = 2300;

export function Water({ f, onDone }: StoryProps) {
  const pages = useMemo(() => pagesFor(f).filter((k): k is Key => k !== "flower"), [f]);
  const n = pages.length;
  const { w, h, insets, still, page, go, last, inner, small } = useStory(n);
  const k = pages[page];
  const pool = POOLS[k];
  const wishes = useWrapped((s) => s.wishes);
  const level = useSharedValue(h);
  const flow = useSharedValue(0);

  /* How much of each page has been poured, 0 to 1. A page poured once stays full. */
  const [poured, setPoured] = useState<Partial<Record<Key, number>>>({});
  const pours = POURS.includes(k);
  const ayah = (k === "time" && !has.time(f)) || (k === "heart" && !has.heart(f));
  const share = !pours || still ? 1 : (poured[k] ?? 0);
  const full = share >= 1;
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const stop = () => {
    clearInterval(timer.current);
    timer.current = undefined;
    flow.value = withTiming(0, { duration: 180 });
  };
  useEffect(() => () => clearInterval(timer.current), []);
  const pour = () => {
    if (full || timer.current) return;
    haptics.hold();
    flow.value = withTiming(1, { duration: 220 });
    const from = share;
    const t0 = Date.now();
    let tick = Math.floor(from * 12);
    timer.current = setInterval(() => {
      const s = Math.min(1, from + (Date.now() - t0) / POUR_MS);
      if (Math.floor(s * 12) > tick) {
        tick = Math.floor(s * 12);
        haptics.select();
      }
      setPoured((o) => ({ ...o, [k]: s }));
      if (s >= 1) {
        stop();
        haptics.hold();
      }
    }, 40);
  };
  /* A short touch, or VoiceOver's: filled for them. */
  const fill = () => {
    if (full || timer.current) return;
    haptics.hold();
    setPoured((o) => ({ ...o, [k]: 1 }));
  };

  const n365 = useYear(k === "days", still);
  const rest = ayah ? UNDER_AYAH.low - (UNDER_AYAH.low - UNDER_AYAH.full) * share : pours ? LOW - (LOW - FULL) * share : k === "days" ? Math.min(0.955, 1 - n365 / 365) : k === "wish" ? 0.86 - wishes.length * 0.035 : (REST[k] ?? 0.7);
  const quick = (pours && share > 0 && !full) || (k === "days" && n365 < 365);
  const first = useRef(true);
  useEffect(() => {
    const ms = still ? 0 : quick ? 90 : first.current ? 1800 : 1100;
    first.current = false;
    level.value = withTiming(rest * h, { duration: ms, easing: quick ? Easing.linear : Easing.inOut(Easing.cubic) });
  }, [rest, h, quick, still, level]);

  const q = { f, w: inner, h, small, share, n365, wishes };
  const place = { top: insets.top + (last ? 74 : 60), bottom: insets.bottom + 76 };
  const under = rest < 0.06;
  const bar = under ? WET.ink : DRY.ink;
  const next = <Pill label={page === 0 ? "Start" : "Next"} bg={WET.ink} ink={DRY.ink} onPress={() => { stop(); go(1); }} />;
  return (
    <View style={{ flex: 1, backgroundColor: pool.sky[1], overflow: "hidden" }} accessibilityViewIsModal>
      <Animated.View key={`sky${k}`} pointerEvents="none" entering={still ? undefined : FadeIn.duration(700)} exiting={still ? undefined : FadeOut.duration(700)} style={StyleSheet.absoluteFill}>
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={`sky${k}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={pool.sky[0]} />
              <Stop offset="0.8" stopColor={pool.sky[1]} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill={`url(#sky${k})`} />
          {last ? <SeaSun w={w} h={h * (REST.end ?? 0.6)} /> : null}
        </Svg>
      </Animated.View>
      {ayah ? null : <Stream level={level} on={flow} w={w} h={h} color={pool.sea[0]} />}
      <Animated.View key={k} pointerEvents="none" entering={still ? undefined : FadeIn.delay(200).duration(600)} style={StyleSheet.absoluteFill}>
        <Page k={k} q={{ ...q, ink: DRY }} {...place} />
      </Animated.View>
      <Sea pool={pool} level={level} w={w} h={h} still={still}>
        {last ? (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            {glint(w, h * 0.615, 9, h * 0.02)}
          </Svg>
        ) : null}
        <Animated.View key={k} entering={still ? undefined : FadeIn.delay(200).duration(600)} style={StyleSheet.absoluteFill}>
          <Page k={k} q={{ ...q, ink: WET }} {...place} />
        </Animated.View>
      </Sea>
      {k === "wish" ? (
        <Animated.View pointerEvents="box-none" entering={still ? undefined : FadeIn.delay(300).duration(600)} style={StyleSheet.absoluteFill}>
          {/* The same page again without its words, so the drops stand exactly in the room left for them. */}
          <View pointerEvents="box-none" style={{ flex: 1, paddingTop: place.top, paddingBottom: place.bottom, alignItems: "center", justifyContent: "center" }}>
            <View pointerEvents="box-none" style={{ width: inner, alignItems: "center" }}>
              <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity: 0, width: inner, alignItems: "center", gap: space(small ? 1.25 : 2) }}>
                {body("wish", { ...q, ink: DRY })}
              </View>
              <Drops wishes={wishes} />
            </View>
          </View>
        </Animated.View>
      ) : null}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Frame
          page={page}
          n={n}
          ink={bar}
          insets={insets}
          onBack={() => {
            stop();
            go(-1);
          }}
          onDone={onDone}
          foot={
            last ? (
              <Ending f={f} ink={WET.ink} bg={withAlpha("#FFFFFF", 0.2)} on={{ bg: WET.ink, ink: DRY.ink }} onDone={onDone} ground="#9DB9E8" words={DRY.ink} name="durus-first-days" art={<SeaPicture />} />
            ) : full ? (
              next
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hold to pour"
                onPressIn={pour}
                onPressOut={stop}
                onAccessibilityTap={fill}
                accessibilityActions={[{ name: "activate" }]}
                onAccessibilityAction={fill}
                hitSlop={12}
                style={{ borderRadius: 34, height: 64, paddingHorizontal: space(4), flexDirection: "row", gap: space(1), alignItems: "center", justifyContent: "center", backgroundColor: WET.ink }}
              >
                <Svg width={20} height={24} viewBox="8 2 84 112">
                  <Path d={DROP} fill={pool.sea[0]} />
                </Svg>
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 19, color: DRY.ink }}>Hold to pour</Text>
              </Pressable>
            )
          }
        >
          {/* A tap on the page goes on, once there is nothing left to pour. */}
          {full && !last && k !== "wish" ? <Pressable accessible={false} style={{ flex: 1 }} onPress={(e) => go(e.nativeEvent.pageX < w * 0.25 ? -1 : 1)} /> : null}
        </Frame>
      </View>
    </View>
  );
}

/* Counts only while its page is up, from 365 each time. */
function useYear(on: boolean, still: boolean): number {
  const [n, setN] = useState(365);
  useEffect(() => {
    if (!on) return setN(365);
    if (still) return setN(DAYS);
    const t0 = Date.now() + 1500;
    const id = setInterval(() => {
      const t = Math.min(1, Math.max(0, (Date.now() - t0) / 2800));
      setN(Math.round(365 - (365 - DAYS) * (1 - Math.pow(1 - t, 3))));
      if (t >= 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [on, still]);
  return n;
}

export function SeaPicture() {
  const w = 360;
  const h = 640;
  const top = 400;
  return (
    <>
      <Defs>
        <LinearGradient id="spsky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#9DB9E8" />
          <Stop offset="0.6" stopColor="#FFD9A6" />
        </LinearGradient>
        <LinearGradient id="spsea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2A6C9B" />
          <Stop offset="1" stopColor="#123A66" />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#spsky)" />
      <SeaSun w={w} h={top} />
      <Path d={`M0 ${top}q45 -14 90 0t90 0t90 0t90 0V${h}H0Z`} fill="url(#spsea)" />
      {glint(w, top + 14, 11, 19)}
    </>
  );
}
