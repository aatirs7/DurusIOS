/* eslint-disable no-restricted-syntax -- painted illustration: the night, the lamp and the windows are artwork, not UI tokens. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { useCountDown } from "./art";
import { knownFaces, tenCommon } from "./collect";
import { DAYS, has, LAUNCH_DAY, pagesFor, type Figures, type PageKey } from "./figures";
import { Ayah, Big, END_TITLE, endLine, Ending, Frame, Giant, Kawthar, Line, Pill, useStory, wish, WISHES, Word, type Ink, type StoryProps } from "./kit";
import { earlyWords, factOf, INSTEAD, longDay, plainNumber, type FactKey } from "./say";
import { useWrapped } from "./store";

/*
  "Night town": the last hour before Fajr. What the year held is there in the
  dark, and the person finds it by moving a light with a finger. Every page
  found lights more windows in the town below, until all of it is awake and
  the sun comes up.
*/
type Key = Exclude<PageKey, "flower">;
const NIGHT: Ink = { ink: "#FFF1D0", soft: "#EBDAB8" };
const DAWN: Ink = { ink: "#2A1F45", soft: "#43355F" };
const GOLD = "#FFD27A";
const DEEP = "#070A1C";

/* ---------- The town, drawn 390 wide and standing on 0 ---------- */

type House = { x: number; w: number; h: number; dome?: boolean };
const HOUSES: House[] = [
  { x: -4, w: 40, h: 74 },
  { x: 34, w: 30, h: 104 },
  { x: 62, w: 44, h: 62, dome: true },
  { x: 104, w: 32, h: 92 },
  { x: 230, w: 34, h: 84 },
  { x: 262, w: 42, h: 58, dome: true },
  { x: 302, w: 30, h: 110 },
  { x: 330, w: 36, h: 80 },
  { x: 364, w: 32, h: 98 },
];
const TOWN_H = 175;
const GROUND = 92;
/* Two rows of each house's windows stand clear of the ground the button is on. */
type Win = { x: number; y: number; w: number; h: number };
const WINDOWS: Win[] = HOUSES.flatMap((b) => {
  const cols = b.w > 34 ? 3 : 2;
  const gap = b.w / (cols + 1);
  const rows = Math.floor((b.h - 18) / 22);
  return Array.from({ length: rows * cols }, (_, i) => ({ x: b.x + gap * ((i % cols) + 1), y: -b.h + 18 + Math.floor(i / cols) * 22, w: 6.5, h: 11 }));
}).concat([-18, 0, 18].map((d) => ({ x: 183 + d, y: -44, w: 9, h: 18 })));
/* Lit in an order that looks like people waking, not like a bar filling. */
const ORDER = WINDOWS.map((_, i) => i).sort((a, b) => ((a * 37) % WINDOWS.length) - ((b * 37) % WINDOWS.length));
const arch = (q: Win, grow = 0) => {
  const w = q.w / 2 + grow;
  const top = q.y - q.h / 2 - grow;
  const low = q.y + q.h / 2 + grow;
  return `M${q.x - w} ${low}V${top + w}A${w} ${w} 0 0 1 ${q.x + w} ${top + w}V${low}Z`;
};
const homes = HOUSES.map((b) => `M${b.x} 120V${-b.h}H${b.x + b.w}V120Z${b.dome ? `M${b.x + 6} ${-b.h}a${b.w / 2 - 6} ${b.w / 2 - 6} 0 0 1 ${b.w - 12} 0Z` : ""}`).join("");
/* The mosque in the middle: a dome with a small finial, and one minaret. */
const MOSQUE = "M134 120V-66H232V120ZM150 -66C146 -96 166 -110 183 -124C200 -110 220 -96 216 -66ZM182 -123V-138H184V-123ZM204 -70V-134H218V-70ZM201 -134H221V-140H201ZM205 -140V-154H217V-140ZM205 -154L211 -170L217 -154Z";

function lit(share: number): number {
  return Math.round(Math.min(1, Math.max(0, share)) * WINDOWS.length);
}
/* Svg nodes, so the picture to share can hold them too. */
function TownArt({ from, to, body: homesToo = true, wall, ground }: { from: number; to: number; body?: boolean; wall: string; ground: string }) {
  const on = ORDER.slice(from, to).map((i) => WINDOWS[i]);
  return (
    <>
      {homesToo ? (
        <>
          <Path d={homes} fill={wall} />
          <Path d={MOSQUE} fill={ground} />
          <Path d={WINDOWS.map((q) => arch(q)).join("")} fill="#000000" opacity={0.28} />
        </>
      ) : null}
      <Path d={on.map((q) => arch(q, 4)).join("")} fill={GOLD} opacity={0.2} />
      <Path d={on.map((q) => arch(q)).join("")} fill={GOLD} />
    </>
  );
}

function Town({ w, low, share, before, still, dawn }: { w: number; /* How far it is sunk, on a short screen. */ low: number; share: number; before: number; still: boolean; dawn: boolean }) {
  const s = w / 390;
  const box = { width: w, height: (TOWN_H + GROUND) * s, viewBox: `0 ${-TOWN_H} 390 ${TOWN_H + GROUND}` };
  const a = lit(Math.min(before, share));
  const b = lit(share);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, bottom: -low, width: w, height: box.height }}>
      <Svg {...box}>
        <TownArt from={0} to={a} wall={dawn ? "#6B4B78" : "#141A3C"} ground={dawn ? "#4E3767" : "#0D1230"} />
      </Svg>
      {b > a ? (
        <Animated.View key={b} entering={still ? undefined : FadeIn.duration(900)} style={StyleSheet.absoluteFill}>
          <Svg {...box}>
            <TownArt from={a} to={b} body={false} wall="" ground="" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

const STARS = Array.from({ length: 60 }, (_, k) => ({ x: (k * 0.618034) % 1, y: (((k * 7919) % 97) / 97) * 0.7, r: 0.5 + ((k * 7) % 5) * 0.26, o: 0.25 + ((k * 13) % 7) * 0.09 }));
function Sky({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="tnight" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={DEEP} />
          <Stop offset="0.6" stopColor="#141B44" />
          <Stop offset="1" stopColor="#37366F" />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#tnight)" />
      {STARS.map((s, k) => (
        <Circle key={k} cx={s.x * w} cy={s.y * h} r={s.r} fill="#FFF8E6" opacity={s.o} />
      ))}
    </Svg>
  );
}
function DawnArt({ w, h }: { w: number; h: number }) {
  return (
    <>
      <Defs>
        <LinearGradient id="tdawn" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8FA6DE" />
          <Stop offset="0.5" stopColor="#F2B8B0" />
          <Stop offset="0.85" stopColor="#FFD79A" />
        </LinearGradient>
        <RadialGradient id="tsun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFF9E2" stopOpacity={1} />
          <Stop offset="0.22" stopColor="#FFEBB4" stopOpacity={0.95} />
          <Stop offset="0.3" stopColor="#FFE09C" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#FFD58A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#tdawn)" />
      <Circle cx={w * 0.72} cy={h * 0.74} r={w * 0.62} fill="url(#tsun)" />
    </>
  );
}

/* ---------- The light ---------- */

/* Dark everywhere but round the light. Drawn small and blown up: it is all soft edges. */
const SMALL = 260;
function Dark({ x, y, on, w, h }: { x: SharedValue<number>; y: SharedValue<number>; on: SharedValue<number>; w: number; h: number }) {
  const side = Math.hypot(w, h) * 2.1;
  const st = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ translateX: x.value - SMALL / 2 }, { translateY: y.value - SMALL / 2 }, { scale: side / SMALL }] }));
  /* The light reaches this far, as a share of the drawing's half side. */
  const reach = 118 / (side / 2);
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: SMALL, height: SMALL }, st]}>
      <Svg width={SMALL} height={SMALL}>
        <Defs>
          <RadialGradient id="tdark" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={DEEP} stopOpacity={0} />
            <Stop offset={reach * 0.45} stopColor={DEEP} stopOpacity={0.05} />
            <Stop offset={reach} stopColor={DEEP} stopOpacity={0.965} />
            <Stop offset="1" stopColor={DEEP} stopOpacity={0.965} />
          </RadialGradient>
        </Defs>
        <Rect width={SMALL} height={SMALL} fill="url(#tdark)" />
      </Svg>
    </Animated.View>
  );
}
function Glow({ x, y, on }: { x: SharedValue<number>; y: SharedValue<number>; on: SharedValue<number> }) {
  const r = 170;
  const st = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ translateX: x.value - r }, { translateY: y.value - r }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: r * 2, height: r * 2 }, st]}>
      <Svg width={r * 2} height={r * 2}>
        <Defs>
          <RadialGradient id="tglow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFC766" stopOpacity={0.5} />
            <Stop offset="0.5" stopColor="#E88A3C" stopOpacity={0.2} />
            <Stop offset="1" stopColor="#E88A3C" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill="url(#tglow)" />
      </Svg>
    </Animated.View>
  );
}
/* The whole page warm, once it has been found. */
function Warm({ w, h, still }: { w: number; h: number; still: boolean }) {
  return (
    <Animated.View pointerEvents="none" entering={still ? undefined : FadeIn.duration(900)} style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        <Defs>
          <RadialGradient id="twarm" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#F0A64A" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#E9963F" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={w / 2} cy={h * 0.42} rx={w * 0.95} ry={h * 0.44} fill="url(#twarm)" />
      </Svg>
    </Animated.View>
  );
}

/* ---------- The year: 365 windows, 16 still lit ---------- */

const COLS = 21;
function YearWindows({ n, w }: { n: number; w: number }) {
  const step = w / COLS;
  const tall = step * 1.16;
  const at = (k: number): Win => ({ x: (k % COLS) * step + step / 2, y: Math.floor(k / COLS) * tall + tall / 2, w: step * 0.5, h: step * 0.78 });
  const all = Array.from({ length: 365 }, (_, k) => arch(at(k))).join("");
  const on = Array.from({ length: n }, (_, k) => at(365 - n + k));
  return (
    <Svg width={w} height={Math.ceil(365 / COLS) * tall + 4}>
      <Path d={all} fill="#FFF1D0" opacity={0.1} />
      {n <= DAYS ? <Path d={on.map((q) => arch(q, step * 0.16)).join("")} fill={GOLD} opacity={0.28} /> : null}
      <Path d={on.map((q) => arch(q)).join("")} fill={GOLD} />
    </Svg>
  );
}

/* ---------- The pages ---------- */

type P = { f: Figures; w: number; h: number; still: boolean; small: boolean };

function Days({ w, h, still, small }: P) {
  const n = useCountDown(still);
  return (
    <>
      <View accessible accessibilityLabel={`Most apps had 365 days this year. Durus had ${DAYS}.`} style={{ alignSelf: "stretch" }}>
        <Line ink={NIGHT}>{n <= DAYS ? "Durus had" : "Most apps had"}</Line>
        <Giant text={String(n)} ink={GOLD} w={w} max={small ? 76 : 104} />
        <Line ink={NIGHT}>days of this year</Line>
      </View>
      <YearWindows n={n} w={Math.min(w, h * 0.32)} />
      <Line ink={NIGHT}>{`We only launched on ${longDay(LAUNCH_DAY)}. What a way to start.`}</Line>
    </>
  );
}

function Fact({ k, f, w, h }: P & { k: FactKey }) {
  const x = factOf(k, f)!;
  return (
    <>
      <View accessible accessibilityLabel={`${plainNumber(x.count)} ${x.unit}`} style={{ alignSelf: "stretch" }}>
        <Giant text={plainNumber(x.count)} ink={GOLD} w={w} max={h * 0.21} />
        <Big ink={NIGHT}>{x.unit}</Big>
      </View>
      <Line ink={NIGHT}>{x.line}</Line>
    </>
  );
}

/* Words left about in the dark, for the light to come upon. */
const SPOTS: [number, number, number][] = [
  [0.2, 0.02, 34], [0.74, 0.05, 40], [0.47, 0.17, 30], [0.12, 0.29, 38], [0.8, 0.31, 32], [0.44, 0.39, 42], [0.17, 0.55, 30], [0.76, 0.57, 38], [0.46, 0.67, 32], [0.13, 0.78, 34],
];
function Scatter({ faces, w, h }: { faces: string[]; w: number; h: number }) {
  return (
    <View style={{ width: w, height: h }}>
      {faces.slice(0, SPOTS.length).map((x, i) => (
        <View key={x} style={{ position: "absolute", left: SPOTS[i][0] * w - 60, top: SPOTS[i][1] * h, width: 120, alignItems: "center" }}>
          <Word size={SPOTS[i][2] * Math.min(1, h / 260)} color={i % 3 === 1 ? GOLD : NIGHT.ink}>
            {x}
          </Word>
        </View>
      ))}
    </View>
  );
}

function body(k: Key, q: P): ReactNode {
  const { f, w, h, small } = q;
  switch (k) {
    case "open":
      return (
        <>
          <Line ink={NIGHT}>Your 2026 in Durus</Line>
          <Big ink={NIGHT} size={small ? 36 : 42}>
            It is the last hour before Fajr
          </Big>
          <Line ink={NIGHT}>What you read and learned this year is out there in the dark. Move the light with your finger to find it.</Line>
        </>
      );
    case "days":
      return <Days {...q} />;
    case "early": {
      const x = earlyWords(f.first, LAUNCH_DAY);
      return (
        <>
          <Big ink={{ ...NIGHT, ink: GOLD }} size={small ? 34 : 42}>
            {x.title}
          </Big>
          <Line ink={NIGHT}>{x.line}</Line>
        </>
      );
    }
    case "time":
      return has.time(f) ? (
        <Fact k="time" {...q} />
      ) : (
        <>
          <Big ink={NIGHT}>{INSTEAD.time.title}</Big>
          <Ayah at={INSTEAD.time.at} ink={GOLD} />
          <Line ink={NIGHT}>{INSTEAD.time.line}</Line>
          <Line ink={NIGHT}>Az-Zalzala 99:7</Line>
        </>
      );
    case "ayahs":
      return has.ayahs(f) ? (
        <Fact k="ayahs" {...q} />
      ) : (
        <>
          <Giant text="604" ink={GOLD} w={w} max={h * 0.21} />
          <Big ink={NIGHT}>pages, all yours to discover</Big>
          <Line ink={NIGHT}>{INSTEAD.ayahs.line}</Line>
        </>
      );
    case "surah": {
      const x = SURAHS[(f.surah ?? 1) - 1];
      return (
        <>
          <Line ink={NIGHT}>The one you kept coming back to</Line>
          <Word size={64} color={GOLD}>
            {x.ar}
          </Word>
          <Big ink={NIGHT} size={36}>
            {x.en}
          </Big>
          <Line ink={NIGHT}>{x.meaning}</Line>
        </>
      );
    }
    case "words": {
      const x = factOf("words", f);
      const ten = x ? null : tenCommon();
      return (
        <>
          <Scatter faces={ten ? ten.faces : knownFaces(10)} w={w} h={small ? 190 : 290} />
          <Big ink={NIGHT} size={28}>
            {x ? `You know ${plainNumber(x.count)} words of the Quran` : ten!.percent > 0 ? `These ten words are ${ten!.percent}% of the Quran` : "Ten words you will meet again and again"}
          </Big>
          <Line ink={NIGHT}>{x ? x.line : INSTEAD.words.line}</Line>
        </>
      );
    }
    case "heart":
      return has.heart(f) ? (
        <Fact k="heart" {...q} />
      ) : (
        <>
          <Kawthar ink={GOLD} small={small} />
          <Big ink={NIGHT}>{INSTEAD.heart.title}</Big>
          <Line ink={NIGHT}>{INSTEAD.heart.line}</Line>
        </>
      );
    case "good":
      return <Fact k="good" {...q} />;
    case "wish":
      return <Wish />;
    case "end":
      return <Last still={q.still} small={small} />;
  }
}

/* Each wish is a window: touch it and its light comes on. */
function Wish() {
  const wishes = useWrapped((s) => s.wishes);
  return (
    <>
      <Big ink={NIGHT}>Light a window for 2027</Big>
      <Line ink={NIGHT}>What would you like more of? Pick any. It is only for you.</Line>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1.5) }}>
        {WISHES.map((x) => {
          const on = wishes.includes(x);
          return (
            <Pressable key={x} accessibilityRole="button" accessibilityLabel={x} accessibilityState={{ selected: on }} onPress={() => wish(x)} style={{ width: 98, alignItems: "center" }}>
              <Svg width={98} height={112}>
                <Path d={arch({ x: 49, y: 58, w: 84, h: 96 }, 3)} fill={on ? GOLD : "none"} opacity={0.25} />
                <Path d={arch({ x: 49, y: 58, w: 84, h: 96 })} fill={on ? GOLD : withAlpha("#FFF1D0", 0.1)} stroke={on ? "#FFE9B8" : withAlpha("#FFF1D0", 0.4)} strokeWidth={1.5} />
              </Svg>
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingTop: 18, paddingHorizontal: 10 }]}>
                <Text maxFontSizeMultiplier={1.05} style={{ fontFamily: FONTS.uiMedium, fontSize: 14, lineHeight: 18, color: on ? "#3A2508" : NIGHT.ink, textAlign: "center" }}>{x}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

function Last({ still, small }: { still: boolean; small: boolean }) {
  const wishes = useWrapped((s) => s.wishes);
  return (
    <Animated.View entering={still ? undefined : FadeIn.delay(1300).duration(900)} style={{ alignItems: "center", gap: space(2) }}>
      <Big ink={DAWN} size={small ? 34 : 42}>
        {END_TITLE}
      </Big>
      <Line ink={DAWN}>{endLine(wishes)}</Line>
    </Animated.View>
  );
}

const LIT_ALREADY: Key[] = ["open", "days", "wish", "end"];
/* How far the light has to travel before the page is found. */
const FAR = 520;

export function TownStory({ f, onDone }: StoryProps) {
  const pages = useMemo(() => pagesFor(f).filter((k): k is Key => k !== "flower"), [f]);
  const n = pages.length;
  const { w, h, insets, still, page, go, last, inner, small } = useStory(n);
  const k = pages[page];
  const [found, setFound] = useState<Partial<Record<Key, true>>>({});
  const seen = still || LIT_ALREADY.includes(k) || !!found[k];
  const x = useSharedValue(w / 2);
  const y = useSharedValue(h * 0.62);
  const dark = useSharedValue(0);
  const travelled = useRef(0);
  const was = useRef<[number, number] | null>(null);
  useEffect(() => {
    travelled.current = 0;
    if (seen) {
      dark.value = withTiming(0, { duration: still ? 0 : 900, easing: Easing.out(Easing.cubic) });
      return;
    }
    /* The page comes in dark, and the light wanders on to it by itself, to show what it does. */
    dark.value = 1;
    x.value = w * 0.12;
    y.value = h * 0.56;
    x.value = withDelay(350, withTiming(w * 0.42, { duration: 1500, easing: Easing.inOut(Easing.cubic) }));
    y.value = withDelay(350, withTiming(h * 0.4, { duration: 1500, easing: Easing.inOut(Easing.cubic) }));
  }, [k, seen, still, dark, x, y, w, h]);
  const find = () => {
    if (seen) return;
    haptics.hold();
    setFound((o) => ({ ...o, [k]: true }));
  };
  const drag = (e: { nativeEvent: { pageX: number; pageY: number } }, first: boolean) => {
    if (seen) return;
    const { pageX, pageY } = e.nativeEvent;
    /* A little over the finger, so the finger does not hide what it lights. */
    x.value = withTiming(pageX, { duration: first ? 180 : 50 });
    y.value = withTiming(pageY - 46, { duration: first ? 180 : 50 });
    if (!first && was.current) travelled.current += Math.hypot(pageX - was.current[0], pageY - was.current[1]);
    was.current = [pageX, pageY];
    if (travelled.current > FAR) find();
  };
  /* The windows lit so far: a share for every page found, all of them on the last. */
  const steps = n - 1;
  const share = last ? 1 : Math.min(0.9, (page + (seen ? 1 : 0)) / (steps + 1));
  const before = useRef(0);
  const earlier = before.current;
  useEffect(() => {
    before.current = share;
  }, [share]);
  const ink = last ? DAWN : NIGHT;
  const foot = last ? (
    <Ending f={f} ink={NIGHT.ink} bg={withAlpha("#FFF1D0", 0.22)} on={{ bg: NIGHT.ink, ink: DAWN.ink }} onDone={onDone} ground="#F2B8B0" words={DAWN.ink} name="durus-first-days" art={<TownPicture />} />
  ) : (
    <Pill label={page === 0 ? "Start" : seen ? "Next" : "Light it all up"} bg={seen ? GOLD : withAlpha("#FFF1D0", 0.18)} ink={seen ? "#2A1B08" : NIGHT.ink} onPress={() => (seen ? go(1) : find())} />
  );
  return (
    <View
      style={{ flex: 1, backgroundColor: DEEP, overflow: "hidden" }}
      accessibilityViewIsModal
      onStartShouldSetResponder={() => !seen}
      onMoveShouldSetResponder={() => !seen}
      onResponderGrant={(e) => drag(e, true)}
      onResponderMove={(e) => drag(e, false)}
      onResponderRelease={() => (was.current = null)}
      testID="night-town"
    >
      <Sky w={w} h={h} />
      {last ? (
        <Animated.View pointerEvents="none" entering={still ? undefined : FadeIn.delay(300).duration(2600)} style={StyleSheet.absoluteFill}>
          <Svg width={w} height={h}>
            <DawnArt w={w} h={h} />
          </Svg>
        </Animated.View>
      ) : null}
      {seen && !last ? <Warm key={`warm${k}`} w={w} h={h} still={still} /> : null}
      <Glow x={x} y={y} on={dark} />
      <Animated.View key={k} pointerEvents="box-none" entering={still ? undefined : FadeIn.duration(500)} style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 60, paddingBottom: (TOWN_H + GROUND) * (w / 390) - (small ? 44 : -4), alignItems: "center", justifyContent: "center" }]}>
        <View pointerEvents="box-none" style={{ width: inner, alignItems: "center", gap: space(small ? 1.25 : 2) }}>
          {body(k, { f, w: inner, h, still, small })}
        </View>
      </Animated.View>
      <Dark x={x} y={y} on={dark} w={w} h={h} />
      <Town w={w} low={small ? 34 : 0} share={share} before={earlier} still={still} dawn={last} />
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Frame
          page={page}
          n={n}
          ink={ink.ink}
          insets={insets}
          onBack={() => go(-1)}
          onDone={onDone}
          foot={
            <>
              {/* A short screen has no clear ground left for it, and the first page has said so. */}
              {seen || small ? null : (
                <Text variant="label" style={{ color: NIGHT.ink, textAlign: "center" }}>
                  Move your finger to look around
                </Text>
              )}
              {foot}
            </>
          }
        >
          {null}
        </Frame>
      </View>
    </View>
  );
}

export function TownPicture() {
  return (
    <>
      <DawnArt w={360} h={640} />
      <G transform={`translate(0 530) scale(${360 / 390})`}>
        <TownArt from={0} to={WINDOWS.length} wall="#6B4B78" ground="#4E3767" />
      </G>
    </>
  );
}
