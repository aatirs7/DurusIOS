/* eslint-disable no-restricted-syntax -- painted illustration: each page's colours are artwork, not UI tokens. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";
import { space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";

import { useCountDown } from "./art";
import { knownFaces, tenCommon } from "./collect";
import { DAYS, has, LAUNCH_DAY, pagesFor, type Figures, type PageKey } from "./figures";
import { Ayah, Big, END_TITLE, endLine, Ending, Frame, Giant, Kawthar, Later, Line, Pill, useCountUp, useStory, Word, type Ink, type StoryProps } from "./kit";
import { earlyWords, factOf, INSTEAD, longDay, plainNumber, type FactKey } from "./say";

/*
  "Tiles": loud flat colour, numbers as big as the screen, and the star
  patterns of old tilework turning behind them. Each new page opens out of a
  star where the last one was touched. It ends in one star put together from
  the person's own numbers.
*/
type Paint = { bg: string; tone: string; pop: string } & Ink;
const CREAM = "#FBF3E2";
const NAVY = "#141C44";
const pale = { ink: CREAM, soft: "#F6E9D2" };
const dark = { ink: NAVY, soft: "#2C3560" };
type Key = Exclude<PageKey, "flower" | "wish"> | "star";
const PAINT: Record<Key, Paint> = {
  open: { bg: "#1D3FA6", tone: "#2B50BD", pop: "#F5B83D", ...pale },
  days: { bg: "#B3431C", tone: "#C25429", pop: "#FBD9A0", ...pale },
  early: { bg: "#F5B83D", tone: "#FAC95F", pop: "#B3431C", ...dark },
  time: { bg: "#0B6B55", tone: "#177E66", pop: "#F5B83D", ...pale },
  ayahs: { bg: "#5A2570", tone: "#6D3585", pop: "#F29CB2", ...pale },
  surah: { bg: "#F4E6CB", tone: "#EAD6AF", pop: "#0B6B55", ...dark },
  words: { bg: "#14588C", tone: "#22699F", pop: "#FBD9A0", ...pale },
  heart: { bg: "#F09DB0", tone: "#F6B2C1", pop: "#5A2570", ...dark },
  good: { bg: "#7A1F3D", tone: "#8E2F4E", pop: "#F5B83D", ...pale },
  star: { bg: NAVY, tone: "#1F2957", pop: "#F5B83D", ...pale },
  end: { bg: "#F5B83D", tone: "#FAC95F", pop: "#1D3FA6", ...dark },
};

/* ---------- Stars ---------- */

const RAD = Math.PI / 180;
/* A star of `n` points, the inner corners at `inside` of its size. */
export function starPath(cx: number, cy: number, r: number, n: number, inside: number, turn = 0): string {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a = (i * 180) / n - 90 + turn;
    const q = i % 2 ? r * inside : r;
    d += `${i ? "L" : "M"}${(cx + Math.cos(a * RAD) * q).toFixed(1)} ${(cy + Math.sin(a * RAD) * q).toFixed(1)}`;
  }
  return `${d}Z`;
}
/* Two squares laid over each other: the eight pointed star of the tiles. */
const KHATAM = 0.765;

/* Star and cross, point to point, over the whole page. */
function wall(w: number, h: number, r: number): string {
  let d = "";
  for (let y = 0; y <= h + r; y += r * 2) for (let x = (w % (r * 2)) / 2; x <= w + r; x += r * 2) d += starPath(x, y, r, 8, KHATAM) + starPath(x, y, r * 0.52, 8, KHATAM, 22.5);
  return d;
}

/* The page's colour, opening out of a star at `from`. Plain squares, so its edges stay sharp at any size. */
function Opening({ color, from, w, h, still }: { color: string; from: [number, number]; w: number; h: number; still: boolean }) {
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) g.value = withTiming(1, { duration: 750, easing: Easing.inOut(Easing.cubic) });
  }, [still, g]);
  const side = Math.hypot(w, h) * 2;
  const st = useAnimatedStyle(() => ({ transform: [{ scale: g.value }, { rotate: `${(1 - g.value) * 60}deg` }] }));
  const sq = { position: "absolute" as const, width: side, height: side, backgroundColor: color };
  return (
    <Animated.View style={[{ position: "absolute", left: from[0] - side / 2, top: from[1] - side / 2, width: side, height: side }, st]}>
      <View style={sq} />
      <View style={[sq, { transform: [{ rotate: "45deg" }] }]} />
    </Animated.View>
  );
}

/* The wall's pattern, and one great star turning into its place behind the words. */
function Ground({ p, w, h, still, points }: { p: Paint; w: number; h: number; still: boolean; points: number }) {
  const lines = useMemo(() => wall(w, h, w / 8), [w, h]);
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) g.value = withDelay(250, withTiming(1, { duration: 1900, easing: Easing.out(Easing.cubic) }));
  }, [still, g]);
  const fade = useAnimatedStyle(() => ({ opacity: Math.min(1, g.value * 1.6) }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - g.value) * -120}deg` }, { scale: 0.5 + 0.5 * g.value }] }));
  /* Large enough that the words stand inside it: it shows over and under them, and runs off the sides. */
  const size = Math.min(w * 1.95, h * 0.9);
  const r = size / 2;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fade]}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Path d={lines} stroke={p.tone} strokeWidth={2} fill="none" />
      </Svg>
      <Animated.View style={[{ position: "absolute", left: (w - size) / 2, top: h * 0.45 - r, width: size, height: size }, turn]}>
        <Svg width={size} height={size}>
          <Path d={starPath(r, r, r * 0.99, points, 0.82)} fill={p.pop} />
          <Path d={starPath(r, r, r * 0.965, points, 0.82)} fill={p.bg} />
          <Path d={starPath(r, r, r * 0.9, points, 0.82, 180 / points)} fill={p.tone} />
          <Path d={starPath(r, r, r * 0.84, points, 0.82)} fill={p.bg} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/* ---------- The star made from the person's numbers ---------- */

export type Star = { points: number; rings: number; petals: number; beads: number };
/* The day someone joined shapes whatever they have no number for, so every star is whole. */
export function starOf(f: Figures): Star {
  const day = Number((f.first ?? LAUNCH_DAY).slice(8, 10));
  return {
    points: has.time(f) ? Math.min(16, 8 + 2 * Math.floor(Math.log2(1 + f.minutes) / 2)) : 8 + 2 * (day % 3),
    rings: has.ayahs(f) ? Math.min(5, 2 + Math.floor(Math.log10(1 + f.ayahs))) : 3,
    petals: has.words(f) ? Math.min(16, 6 + Math.floor(f.words / 25)) : 6 + (day % 4),
    beads: has.heart(f) ? Math.min(24, 4 + f.byHeart) : 8,
  };
}
export function starWords(f: Figures, s: Star): string {
  const parts = [has.time(f) ? `your minutes gave it ${s.points} points` : null, has.ayahs(f) ? `your ayahs ${s.rings} rings` : null, has.words(f) ? `your words ${s.petals} petals` : null, has.heart(f) ? `and what you know by heart, the beads around the middle` : null].filter((x): x is string => x !== null);
  if (parts.length === 0) return `Its shape comes from the day you joined${f.first ? `, ${longDay(f.first)}` : ""}.`;
  const said = parts.join(", ");
  return `${said[0].toUpperCase()}${said.slice(1)}.`;
}
const GLAZES = [
  ["#F5B83D", "#1D3FA6", "#FBF3E2", "#B3431C", "#0B6B55"],
  ["#F29CB2", "#5A2570", "#FBF3E2", "#F5B83D", "#7A1F3D"],
  ["#5FC2B0", "#0B6B55", "#FBF3E2", "#F5B83D", "#14588C"],
  ["#FBD9A0", "#B3431C", "#FBF3E2", "#14588C", "#7A1F3D"],
];

/* Svg nodes of one layer: the rings from outside in, then the petals, then the middle. */
function StarLayer({ s, k, r, glaze }: { s: Star; k: number; r: number; glaze: string[] }) {
  if (k < s.rings) {
    const q = r * (1 - (k * 0.52) / s.rings);
    const turn = k % 2 ? 180 / s.points : 0;
    return (
      <>
        <Path d={starPath(0, 0, q, s.points, 0.8, turn)} fill={glaze[k % glaze.length]} />
        <Path d={starPath(0, 0, q * 0.94, s.points, 0.8, turn)} fill="none" stroke={CREAM} strokeWidth={r * 0.008} opacity={0.75} />
      </>
    );
  }
  if (k === s.rings)
    return (
      <>
        <Circle r={r * 0.44} fill={NAVY} />
        {Array.from({ length: s.petals }, (_, i) => (
          <Path key={i} d={`M0 0C${r * 0.13} ${-r * 0.14} ${r * 0.1} ${-r * 0.32} 0 ${-r * 0.41}C${-r * 0.1} ${-r * 0.32} ${-r * 0.13} ${-r * 0.14} 0 0Z`} fill={i % 2 ? glaze[0] : CREAM} stroke={NAVY} strokeWidth={r * 0.008} transform={`rotate(${(i * 360) / s.petals})`} />
        ))}
      </>
    );
  return (
    <>
      <Circle r={r * 0.17} fill={NAVY} />
      {Array.from({ length: s.beads }, (_, i) => {
        const a = (i / s.beads) * Math.PI * 2;
        return <Circle key={i} cx={Math.cos(a) * r * 0.135} cy={Math.sin(a) * r * 0.135} r={r * 0.013} fill={CREAM} />;
      })}
      <Path d={starPath(0, 0, r * 0.105, 8, KHATAM)} fill={glaze[0]} />
    </>
  );
}

function Piece({ s, k, size, glaze, still }: { s: Star; k: number; size: number; glaze: string[]; still: boolean }) {
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) g.value = withDelay(500 + k * 380, withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) }));
  }, [still, g, k]);
  const st = useAnimatedStyle(() => ({ opacity: Math.min(1, g.value * 3), transform: [{ rotate: `${(1 - g.value) * (k % 2 ? 150 : -150)}deg` }, { scale: 1.5 - 0.5 * g.value }] }));
  const r = size / 2;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, st]}>
      <Svg width={size} height={size} viewBox={`${-r} ${-r} ${size} ${size}`}>
        <StarLayer s={s} k={k} r={r * 0.98} glaze={glaze} />
      </Svg>
    </Animated.View>
  );
}

/* ---------- The year: 365 tiles, the last 16 of them glazed ---------- */

const COLS = 29;
function YearTiles({ n, w, p }: { n: number; w: number; p: Paint }) {
  const step = w / COLS;
  const at = (k: number): [number, number] => [(k % COLS) * step + step / 2, Math.floor(k / COLS) * step + step / 2];
  const all = Array.from({ length: 365 }, (_, k) => starPath(...at(k), step * 0.46, 4, 0.72, 45)).join("");
  const lit = Array.from({ length: n }, (_, k) => starPath(...at(365 - n + k), step * 0.46, 4, 0.72, 45)).join("");
  const done = n <= DAYS;
  const h = Math.ceil(365 / COLS) * step + step;
  return (
    <Svg width={w} height={h}>
      <Path d={all} fill={p.ink} opacity={0.2} />
      <Path d={lit} fill={done ? p.pop : p.ink} />
      {done ? Array.from({ length: DAYS }, (_, k) => <Path key={k} d={starPath(...at(365 - DAYS + k), step * 0.72, 8, KHATAM)} fill={k % 2 ? p.pop : CREAM} />) : null}
    </Svg>
  );
}

/* ---------- The pages ---------- */

type P = { f: Figures; p: Paint; w: number; h: number; still: boolean; small: boolean };

function Fact({ k, f, p, w, h, still }: P & { k: FactKey }) {
  const x = factOf(k, f)!;
  const n = useCountUp(x.count, still);
  return (
    <>
      <View accessible accessibilityLabel={`${plainNumber(x.count)} ${x.unit}`} style={{ alignSelf: "stretch" }}>
        <Giant text={plainNumber(n)} ink={p.ink} w={w} max={h * 0.27} />
        <Big ink={p}>{x.unit}</Big>
      </View>
      <Later ms={1300} still={still}>
        <Line ink={p}>{x.line}</Line>
      </Later>
    </>
  );
}

function Days({ p, w, h, still, small }: P) {
  const n = useCountDown(still);
  return (
    <>
      <View accessible accessibilityLabel={`Most apps had 365 days this year. Durus had ${DAYS}.`} style={{ alignSelf: "stretch" }}>
        <Line ink={p}>{n <= DAYS ? "Durus had" : "Most apps had"}</Line>
        <Giant text={String(n)} ink={p.ink} w={w} max={h * 0.2} />
        <Line ink={p}>days of this year</Line>
      </View>
      <YearTiles n={n} w={Math.min(w, small ? 270 : 330)} p={p} />
      <Later ms={3400} still={still}>
        <Line ink={p}>{`We only launched on ${longDay(LAUNCH_DAY)}. What a way to start.`}</Line>
      </Later>
    </>
  );
}

function Faces({ faces, p }: { faces: string[]; p: Paint }) {
  return (
    <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", columnGap: space(2.25) }}>
      {faces.map((x, i) => (
        <Word key={x} size={[34, 26, 38, 29][i % 4]} color={i % 3 === 1 ? p.pop : p.ink}>
          {x}
        </Word>
      ))}
    </View>
  );
}

function YourStar({ f, p, w, h, still, glaze }: P & { glaze: string[] }) {
  const s = useMemo(() => starOf(f), [f]);
  const size = Math.min(w, h * 0.42);
  return (
    <>
      <Big ink={p}>This star is yours</Big>
      <View accessible accessibilityLabel={`A star with ${s.points} points and ${s.rings} rings`} style={{ width: size, height: size }}>
        {Array.from({ length: s.rings + 2 }, (_, k) => (
          <Piece key={k} s={s} k={k} size={size} glaze={glaze} still={still} />
        ))}
      </View>
      <Later ms={900 + s.rings * 380} still={still}>
        <Line ink={p}>{starWords(f, s)}</Line>
      </Later>
    </>
  );
}

function body(k: Key, q: P, glaze: string[]): ReactNode {
  const { f, p, w, h, still, small } = q;
  switch (k) {
    case "open":
      return (
        <>
          <Line ink={p}>Your year in Durus</Line>
          <View accessible accessibilityLabel="2026" style={{ alignSelf: "stretch" }}>
            <Giant text="20" ink={p.ink} w={w} max={h * 0.185} />
            <Giant text="26" ink={p.pop} w={w} max={h * 0.185} />
          </View>
          <Later ms={700} still={still}>
            <Line ink={p}>What you read, what you learned and the good you did. At the end, a star made from your own numbers.</Line>
          </Later>
        </>
      );
    case "days":
      return <Days {...q} />;
    case "early": {
      const x = earlyWords(f.first, LAUNCH_DAY);
      return (
        <>
          <Big ink={p} size={small ? 42 : 50}>
            {x.title}
          </Big>
          <Later ms={900} still={still}>
            <Line ink={p}>{x.line}</Line>
          </Later>
        </>
      );
    }
    case "time":
      return has.time(f) ? (
        <Fact k="time" {...q} />
      ) : (
        <>
          <Big ink={p} size={42}>
            {INSTEAD.time.title}
          </Big>
          <Ayah at={INSTEAD.time.at} ink={p.ink} size={28} />
          <Line ink={p}>{INSTEAD.time.line}</Line>
          <Line ink={p}>Az-Zalzala 99:7</Line>
        </>
      );
    case "ayahs":
      return has.ayahs(f) ? (
        <Fact k="ayahs" {...q} />
      ) : (
        <>
          <Giant text="604" ink={p.ink} w={w} max={h * 0.27} />
          <Big ink={p}>pages, all yours to discover</Big>
          <Line ink={p}>{INSTEAD.ayahs.line}</Line>
        </>
      );
    case "surah": {
      const x = SURAHS[(f.surah ?? 1) - 1];
      return (
        <>
          <Line ink={p}>The one you kept coming back to</Line>
          <Word size={76} color={p.pop}>
            {x.ar}
          </Word>
          <Big ink={p} size={44}>
            {x.en}
          </Big>
          <Line ink={p}>{x.meaning}</Line>
        </>
      );
    }
    case "words": {
      if (has.words(f))
        return (
          <>
            <Faces faces={knownFaces(6)} p={p} />
            <Fact k="words" {...q} h={h * 0.75} />
          </>
        );
      const ten = tenCommon();
      return (
        <>
          <Faces faces={ten.faces} p={p} />
          <Big ink={p}>{ten.percent > 0 ? `These ten words are ${ten.percent}% of the Quran` : "Ten words you will meet again and again"}</Big>
          <Line ink={p}>{INSTEAD.words.line}</Line>
        </>
      );
    }
    case "heart":
      return has.heart(f) ? (
        <Fact k="heart" {...q} />
      ) : (
        <>
          <Line ink={p}>Let&apos;s read one together</Line>
          <Kawthar ink={p.ink} small={small} />
          <Big ink={p}>{INSTEAD.heart.title}</Big>
          <Line ink={p}>{INSTEAD.heart.line}</Line>
        </>
      );
    case "good":
      return <Fact k="good" {...q} />;
    case "star":
      return <YourStar {...q} glaze={glaze} />;
    case "end":
      return (
        <>
          <Big ink={p} size={small ? 40 : 48}>
            {END_TITLE}
          </Big>
          <Later ms={700} still={still}>
            <Line ink={p}>{endLine([])}</Line>
          </Later>
        </>
      );
  }
}

export function Tiles({ f, onDone }: StoryProps) {
  const pages = useMemo<Key[]>(() => {
    const x = pagesFor(f).filter((k): k is Exclude<PageKey, "flower" | "wish"> => k !== "flower" && k !== "wish");
    return [...x.slice(0, -1), "star", "end"];
  }, [f]);
  const { w, h, insets, still, page, go, last, inner, small } = useStory(pages.length);
  const k = pages[page];
  const p = PAINT[k];
  const under = useRef(p.bg);
  const from = useRef<[number, number]>([w / 2, h / 2]);
  const [glaze, setGlaze] = useState(0);
  const move = (d: number, x: number, y: number) => {
    if (page + d < 0 || page + d >= pages.length) return;
    under.current = p.bg;
    from.current = [x || w / 2, y || h / 2];
    go(d);
  };
  const touch = (e: { nativeEvent: { pageX: number; pageY: number } }) => move(e.nativeEvent.pageX < w * 0.25 ? -1 : 1, e.nativeEvent.pageX, e.nativeEvent.pageY);
  return (
    <View style={{ flex: 1, backgroundColor: under.current, overflow: "hidden" }} accessibilityViewIsModal>
      <View key={k} pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Opening color={p.bg} from={from.current} w={w} h={h} still={still} />
        {k === "star" || k === "days" ? null : <Ground p={p} w={w} h={h} still={still} points={[8, 12, 10, 16][page % 4]} />}
      </View>
      <Frame
        page={page}
        n={pages.length}
        ink={p.ink}
        insets={insets}
        onBack={() => move(-1, 30, 90)}
        onDone={onDone}
        foot={
          last ? (
            <Ending f={f} ink={p.ink} bg={withAlpha(CREAM, 0.55)} on={{ bg: NAVY, ink: CREAM }} onDone={onDone} ground={NAVY} words={CREAM} name="durus-star" art={<StarPicture f={f} glaze={GLAZES[glaze]} />} />
          ) : (
            <View style={{ flexDirection: "row", gap: space(1.25) }}>
              {k === "star" ? (
                <Pill
                  label="Change its colors"
                  bg={withAlpha(CREAM, 0.16)}
                  ink={p.ink}
                  onPress={() => {
                    haptics.select();
                    setGlaze((x) => (x + 1) % GLAZES.length);
                  }}
                />
              ) : null}
              <Pill label={page === 0 ? "Start" : "Next"} bg={p.ink} ink={p.bg} onPress={() => move(1, w / 2, h - insets.bottom - 36)} />
            </View>
          )
        }
      >
        <Animated.View key={k} entering={still ? undefined : FadeIn.delay(380).duration(450)} style={{ flex: 1 }}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
            <Pressable accessible={false} onPress={touch} style={{ flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: space(1.5) }}>
              <View style={{ width: inner, alignItems: "center", gap: space(2) }}>{body(k, { f, p, w: inner, h, still, small }, GLAZES[glaze])}</View>
            </Pressable>
          </ScrollView>
        </Animated.View>
      </Frame>
    </View>
  );
}

/* The star on its wall, for the picture. */
export function StarPicture({ f, glaze = GLAZES[0] }: { f: Figures; glaze?: string[] }) {
  const s = starOf(f);
  return (
    <>
      <Rect width={360} height={640} fill={NAVY} />
      <Path d={wall(360, 640, 30)} stroke="#25305F" strokeWidth={1.5} fill="none" />
      <G transform="translate(180 438)">
        {Array.from({ length: s.rings + 2 }, (_, k) => (
          <StarLayer key={k} s={s} k={k} r={160} glaze={glaze} />
        ))}
      </G>
    </>
  );
}
