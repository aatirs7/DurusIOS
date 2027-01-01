/* eslint-disable no-restricted-syntax -- painted illustration: each question's colours are artwork, not UI tokens. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { WORDS_ATTRIBUTION } from "@/data/wordsContent";
import { haptics } from "@/lib/haptics";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import { DAYS, has, LAUNCH_DAY, timeWords } from "../figures";
import { Big, endLine, END_TITLE, Ending, Frame, Giant, Line, Pill, useStory, wish, WISHES, Word as Arabic, type Ink } from "../kit";
import { nameOf, plainWords, type Mine } from "../mine";
import { longDay } from "../say";
import { useWrapped } from "../store";
import { Fade, Small, useClock } from "./bits";

/*
  "Guess first": nothing is told until it has been guessed. A number is poured
  with a finger: the whole page is the glass. Then the liquid runs to where it
  really is. There is no score, and a wrong guess is never called wrong.
*/
type Paint = { bg: string; top: string; low: string; dry: Ink; wet: Ink; pop: string };
const pale: Ink = { ink: "#FFFFFF", soft: "#FFF3E4" };
const PAINT: Paint[] = [
  { bg: "#FFE3C2", top: "#FF8A4C", low: "#E2483D", dry: { ink: "#5A1A1F", soft: "#7A3230" }, wet: pale, pop: "#FFD36B" },
  { bg: "#D8F1E4", top: "#26B08F", low: "#0B6F72", dry: { ink: "#0B3F44", soft: "#1F5A5C" }, wet: pale, pop: "#FFE27A" },
  { bg: "#FBDCE8", top: "#E65C93", low: "#9C2C74", dry: { ink: "#4F1440", soft: "#73305F" }, wet: pale, pop: "#FFD1A6" },
  { bg: "#FFF0BF", top: "#F7B52C", low: "#DD7A1C", dry: { ink: "#553006", soft: "#74491A" }, wet: { ink: "#3B1F03", soft: "#553006" }, pop: "#FFFFFF" },
  { bg: "#D9E6FF", top: "#4C86F0", low: "#2A3FB0", dry: { ink: "#14235E", soft: "#33437E" }, wet: pale, pop: "#FFD36B" },
];

type Pour = { kind: "pour"; ask: string; hint: string; max: number; truth: number; start: number; step: number; unit: (n: number) => string; told: (guess: number) => string };
type Pick = { kind: "pick"; ask: string; arabic?: string; options: { label: string; arabic?: string }[]; right: number; told: string; qf?: boolean };
type Q = { kind: "open" } | Pour | Pick | { kind: "wish" } | { kind: "end" };

/* Always the same order for the same question, so going back does not shuffle it. */
function mixed<T>(list: T[], seed: number): { list: T[]; first: number } {
  const turn = seed % list.length;
  return { list: [...list.slice(turn), ...list.slice(0, turn)], first: (list.length - turn) % list.length };
}
const nice = (n: number) => {
  const up = [10, 20, 30, 60, 100, 200, 300, 600, 1000, 2000, 3000, 6000, 10000];
  return up.find((x) => x >= n * 1.5) ?? Math.ceil((n * 1.6) / 1000) * 1000;
};

export function questions(m: Mine): Q[] {
  const { f } = m;
  const out: Q[] = [{ kind: "open" }];
  out.push({
    kind: "pour",
    ask: "How many days was Durus out in 2026?",
    hint: "Drag up to pour",
    max: 365,
    truth: DAYS,
    start: 120,
    step: 1,
    unit: (n) => (n === 1 ? "day" : "days"),
    told: () => `We launched on ${longDay(LAUNCH_DAY)}. All of this happened in ${DAYS} days.`,
  });
  if (has.time(f)) {
    const t = timeWords(f.minutes);
    const truth = Number(t.n);
    const hours = t.unit.startsWith("hour");
    const max = hours ? Math.max(6, Math.ceil(truth * 1.8)) : Math.max(10, nice(truth));
    out.push({
      kind: "pour",
      ask: "How long did you spend with the Quran in Durus?",
      hint: "Reading, listening and reciting",
      max,
      truth,
      start: Math.round(max * 0.3),
      step: 1,
      unit: (n) => (hours ? (n === 1 ? "hour" : "hours") : n === 1 ? "minute" : "minutes"),
      told: (g) => (g < truth ? "More than you thought." : g === truth ? "You know yourself well." : "Every one of them yours."),
    });
  } else
    out.push({ kind: "pour", ask: "How many pages does the Quran have?", hint: "Think of a printed mushaf", max: 1000, truth: 604, start: 250, step: 1, unit: () => "pages", told: () => "604, in the mushaf most of the world reads from. It’s the same pages you’ll find in Durus." });

  const top = [...m.stops].sort((a, b) => b.days - a.days || b.ayahs - a.ayahs)[0];
  if (top && top.days >= 2) {
    const s = nameOf(top.surah);
    const others = [36, 18, 67, 55, 12, 1].filter((x) => x !== top.surah).slice(0, 3);
    const q = mixed([top.surah, ...others], top.surah + 1);
    out.push({ kind: "pick", ask: "Which surah did you come back to the most?", options: q.list.map((x) => ({ label: nameOf(x).en, arabic: nameOf(x).ar })), right: q.first, told: `${s.en}, on ${top.days} different days.` });
  } else {
    const q = mixed([108, 112, 1, 114], 2);
    out.push({ kind: "pick", ask: "Which of these is the shortest surah?", options: q.list.map((x) => ({ label: nameOf(x).en, arabic: nameOf(x).ar })), right: q.first, told: "Al-Kawthar. Three ayahs, and the shortest in the whole Quran." });
  }

  const list = m.words.length >= 1 ? m.words : plainWords(8);
  const word = list[Math.min(2, list.length - 1)];
  const not = plainWords(24).filter((x) => x.english !== word?.english && x.arabic !== word?.arabic);
  /* The meanings are fetched, so a phone may not have them: a surah's name is asked instead. */
  if (!word || not.length < 16) {
    const c = mixed([18, 24, 53, 89], 3);
    out.push({ kind: "pick", ask: "Which surah’s name means the cave?", options: c.list.map((x) => ({ label: nameOf(x).en, arabic: nameOf(x).ar })), right: c.first, told: "Al-Kahf. The others are the light, the star and the dawn." });
  } else {
  const w = mixed([word.english, ...[not[3], not[9], not[15]].map((x) => x.english)], 3);
  out.push({ kind: "pick", ask: m.words.length >= 1 ? "You learned this one. What does it mean?" : "You’ll meet this one again and again. What does it mean?", arabic: word.arabic, options: w.list.map((x) => ({ label: x })), right: w.first, told: "Listen for it the next time you hear the Quran.", qf: true });
  }

  const bee = mixed([16, 27, 29, 105], 1);
  out.push({ kind: "pick", ask: "One surah is named after the bee. Which one?", options: bee.list.map((x) => ({ label: nameOf(x).en, arabic: nameOf(x).ar })), right: bee.first, told: "An-Nahl, the bee. The others are the ant, the spider and the elephant." });
  out.push({ kind: "wish" }, { kind: "end" });
  return out;
}

/* ---------- The liquid ---------- */

const APath = Animated.createAnimatedComponent(Path);
const STEPS = 12;
/* One surface of it, drawn afresh each frame: it leans the way it was pulled and settles. */
function Surface({ w, h, level, slosh, t, fill, back }: { w: number; h: number; level: SharedValue<number>; slosh: SharedValue<number>; t: SharedValue<number>; fill: string; back: boolean }) {
  const props = useAnimatedProps(() => {
    const p = t.value * (back ? -1.5 : 1.9) + (back ? 2 : 0);
    const a = 5 + Math.abs(slosh.value) * 26;
    const y0 = h * (1 - level.value) - (back ? 9 : 0);
    const at = (x: number) => y0 + a * Math.sin((x / w) * 6.6 + p) * 0.6 + a * 0.5 * Math.sin((x / w) * 11 - p * 1.6) + slosh.value * (x / w - 0.5) * 70 * (back ? 0.6 : 1);
    let px = -20;
    let py = at(px);
    let d = `M-20 ${h + 60}L-20 ${py.toFixed(1)}`;
    for (let s = 1; s <= STEPS; s++) {
      const x = -20 + ((w + 40) * s) / STEPS;
      const q = at(x);
      d += `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) / 2).toFixed(1)} ${((py + q) / 2).toFixed(1)}`;
      px = x;
      py = q;
    }
    return { d: `${d}L${w + 20} ${py.toFixed(1)}L${w + 20} ${h + 60}Z` };
  });
  return <APath animatedProps={props} fill={fill} opacity={back ? 0.45 : 1} />;
}
/* Bubbles that come up through it. */
function Bubble({ k, w, h, level, t }: { k: number; w: number; h: number; level: SharedValue<number>; t: SharedValue<number> }) {
  const r = 3 + ((k * 7) % 5) * 1.7;
  const x = ((k * 0.618 + 0.08) % 1) * w;
  const st = useAnimatedStyle(() => {
    const q = (t.value * (0.07 + (k % 4) * 0.018) + k * 0.37) % 1;
    const deep = h * level.value;
    return { opacity: deep < 40 ? 0 : 0.5 * Math.sin(q * Math.PI), transform: [{ translateX: x + Math.sin(t.value * 1.3 + k) * 8 }, { translateY: h - q * (deep - 14) }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 1.4, borderColor: "#FFFFFF", backgroundColor: "rgba(255,255,255,0.25)" }, st]} />;
}

/* The words again in pale where the liquid covers them: the same page, cut at the surface. */
function Under({ h, w, level, children }: { h: number; w: number; level: SharedValue<number>; children: ReactNode }) {
  const down = useAnimatedStyle(() => ({ transform: [{ translateY: h * (1 - level.value) }] }));
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: -h * (1 - level.value) }] }));
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden" }, down]}>
      <Animated.View style={[{ width: w, height: h }, up]}>{children}</Animated.View>
    </Animated.View>
  );
}

export function Guess({ m, onDone, onRead }: { m: Mine; onDone: () => void; onRead: (surah: number, ayah: number) => void }) {
  void onRead;
  const qs = useMemo(() => questions(m), [m]);
  const { w, h, insets, still, page, go, last, inner, small } = useStory(qs.length);
  const q = qs[page];
  const p = PAINT[page % PAINT.length];
  const wishes = useWrapped((s) => s.wishes);
  /* What was guessed on each page, and which of them have been told. */
  const [said, setSaid] = useState<Record<number, number>>({});
  const [told, setTold] = useState<Record<number, boolean>>({});
  const [shown, setShown] = useState(0);
  const done = !!told[page];

  const level = useSharedValue(0.3);
  const slosh = useSharedValue(0);
  const t = useClock(still);
  const room = { top: insets.top + 96, low: insets.bottom + 110 };
  /* The glass runs from just above the button to just under the question. */
  const share = (n: number, max: number) => (room.low + (h - room.low - room.top - 120) * (n / max)) / h;
  const now = q.kind === "pour" ? (done ? q.truth : (said[page] ?? q.start)) : 0;

  const first = useRef(true);
  useEffect(() => {
    const to = q.kind === "pour" ? share(now, q.max) : q.kind === "open" ? 0.36 : q.kind === "end" ? 0.34 : q.kind === "wish" ? 0.2 + wishes.length * 0.09 : done ? 1.1 : 0.16;
    const ms = still ? 0 : first.current ? 1600 : 1200;
    first.current = false;
    level.value = withTiming(to, { duration: ms, easing: Easing.inOut(Easing.cubic) });
    if (!still) slosh.value = withSequence(withTiming(0.55, { duration: 350 }), withTiming(-0.3, { duration: 450 }), withTiming(0, { duration: 900 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set afresh by the page, the telling and the wishes; while pouring the finger sets it
  }, [page, done, wishes.length, h, still]);

  /* The number runs with the liquid once it is told. */
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(timer.current), [page]);
  const tell = () => {
    haptics.hold();
    setTold((x) => ({ ...x, [page]: true }));
    if (q.kind !== "pour") return;
    const from = now;
    if (still) return setShown(q.truth);
    const t0 = Date.now();
    setShown(from);
    timer.current = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / 1200);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setShown(Math.max(1, Math.round(from + (q.truth - from) * e)));
      if (k >= 1) {
        clearInterval(timer.current);
        timer.current = undefined;
        haptics.hold();
      }
    }, 33);
  };

  const drag = useRef({ y: 0, from: 0, x: 0, moved: false });
  const pouring = q.kind === "pour" && !done;
  const set = (n: number) => {
    if (q.kind !== "pour") return;
    const to = Math.max(1, Math.min(q.max, Math.round(n)));
    if (to === now) return;
    if (Math.floor((to / q.max) * 24) !== Math.floor((now / q.max) * 24)) haptics.select();
    level.value = still ? share(to, q.max) : withTiming(share(to, q.max), { duration: 90, easing: Easing.linear });
    setSaid((x) => ({ ...x, [page]: to }));
  };
  const number = q.kind === "pour" ? (done && timer.current ? shown : now) : 0;
  const settled = done && !timer.current;
  const near = q.kind === "pour" ? q.told(said[page] ?? q.start) : "";

  const words = (ink: Ink) => {
    if (q.kind === "open")
      return (
        <Middle {...room}>
          <Line ink={ink}>Your 2026 in Durus</Line>
          <Big ink={ink} size={small ? 44 : 54}>Guess first</Big>
          <Line ink={ink}>How well do you know your own year with the Quran? Make a guess on each page, then see the real answer.</Line>
        </Middle>
      );
    if (q.kind === "pour")
      return (
        <Middle {...room}>
          <Big ink={ink} size={small ? 26 : 30}>{q.ask}</Big>
          <View accessible accessibilityLabel={`${now.toLocaleString("en-US")} ${q.unit(now)}`} style={{ alignSelf: "stretch" }}>
            <Giant text={number.toLocaleString("en-US")} ink={ink.ink} w={inner} max={h * 0.22} />
            <Big ink={ink} size={26}>{q.unit(number)}</Big>
          </View>
          <View style={{ minHeight: 80, alignSelf: "stretch" }}>{done ? <Fade k="told" still={still} wait={1300}><Line ink={ink}>{near}</Line></Fade> : <Line ink={ink}>{q.hint}</Line>}</View>
        </Middle>
      );
    if (q.kind === "end")
      return (
        <Middle {...room}>
          <Big ink={ink} size={small ? 34 : 42}>{END_TITLE}</Big>
          <Line ink={ink}>{endLine(wishes)}</Line>
          <Line ink={ink}>Nobody could guess what comes next.</Line>
        </Middle>
      );
    return null;
  };

  return (
    <View
      style={{ flex: 1, backgroundColor: p.bg, overflow: "hidden" }}
      accessibilityViewIsModal
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        drag.current = { y: e.nativeEvent.pageY, x: e.nativeEvent.pageX, from: now, moved: false };
      }}
      onResponderMove={(e) => {
        const d = drag.current;
        const dy = d.y - e.nativeEvent.pageY;
        const dx = e.nativeEvent.pageX - d.x;
        if (Math.hypot(dx, dy) > 8) d.moved = true;
        if (!still) slosh.value = withTiming(Math.max(-1, Math.min(1, dx / 130)), { duration: 120 });
        if (pouring && q.kind === "pour" && d.moved) set(d.from + (dy / (h - room.low - room.top - 120)) * q.max);
      }}
      onResponderRelease={() => {
        if (!still) slosh.value = withSequence(withTiming(-slosh.value * 0.6, { duration: 420 }), withTiming(slosh.value * 0.25, { duration: 420 }), withTiming(0, { duration: 700 }));
        if (!drag.current.moved && (q.kind === "open" || settled)) go(drag.current.x < w * 0.25 ? -1 : 1);
      }}
    >
      <Animated.View key={page} pointerEvents="none" entering={still ? undefined : FadeIn.duration(600)} style={[StyleSheet.absoluteFill, { backgroundColor: p.bg }]}>
        <Svg width={w} height={h}>
          <Defs>
            <LinearGradient id={`gq${page}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={h}>
              <Stop offset="0" stopColor={p.top} />
              <Stop offset="1" stopColor={p.low} />
            </LinearGradient>
          </Defs>
          <Surface w={w} h={h} level={level} slosh={slosh} t={t} fill={p.pop} back />
          <Surface w={w} h={h} level={level} slosh={slosh} t={t} fill={`url(#gq${page})`} back={false} />
        </Svg>
        {Array.from({ length: 9 }, (_, k) => (
          <Bubble key={k} k={k} w={w} h={h} level={level} t={t} />
        ))}
      </Animated.View>
      {q.kind === "open" || q.kind === "pour" || q.kind === "end" ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Fade k={`d${page}`} still={still}>
            <View style={{ width: w, height: h }}>{words(p.dry)}</View>
          </Fade>
          <Under w={w} h={h} level={level}>
            <Fade k={`w${page}`} still={still}>
              <View style={{ width: w, height: h }}>{words(p.wet)}</View>
            </Fade>
          </Under>
        </View>
      ) : null}
      {q.kind === "pick" ? <Options key={`o${page}`} q={q} p={p} done={done} chosen={said[page]} still={still} small={small} room={room} onPick={(k) => { setSaid((x) => ({ ...x, [page]: k })); tell(); }} /> : null}
      {q.kind === "wish" ? (
        <Middle {...room}>
          <Big ink={p.dry} size={small ? 30 : 36}>No guessing on this one</Big>
          <Line ink={p.dry}>What would you like more of in 2027? It’s only for you.</Line>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1.25) }}>
            {WISHES.map((x) => (
              <Pill key={x} label={x} selected={wishes.includes(x)} bg={wishes.includes(x) ? p.dry.ink : "#FFFFFF"} ink={wishes.includes(x) ? "#FFFFFF" : p.dry.ink} onPress={() => wish(x)} />
            ))}
          </View>
        </Middle>
      ) : null}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Frame
          page={page}
          n={qs.length}
          ink={q.kind === "pick" && done ? p.wet.ink : p.dry.ink}
          insets={insets}
          onBack={() => go(-1)}
          onDone={onDone}
          foot={
            last ? (
              <Ending f={m.f} ink={p.wet.ink} bg="rgba(255,255,255,0.25)" on={{ bg: "#FFFFFF", ink: p.low }} onDone={onDone} ground={PAINT[0].bg} words={PAINT[0].dry.ink} name="durus-first-days" art={<GuessPicture />} />
            ) : q.kind === "pour" && !done ? (
              <Pill label="That’s my guess" bg="#FFFFFF" ink={p.low} onPress={tell} />
            ) : q.kind === "pick" && !done ? (
              <View style={{ height: 48 }} />
            ) : (
              <Pill label={page === 0 ? "Start" : "Next"} bg="#FFFFFF" ink={p.low} onPress={() => go(1)} />
            )
          }
        >
          {null}
        </Frame>
      </View>
    </View>
  );
}

function Middle({ top, low, children }: { top: number; low: number; children: ReactNode }) {
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: top, paddingBottom: low, paddingHorizontal: space(3.5), alignItems: "center", justifyContent: "center", gap: space(2) }]}>
      {children}
    </View>
  );
}

/* Four to choose from. The right one's drop is let go and the page fills from it. */
function Options({ q, p, done, chosen, still, small, room, onPick }: { q: Pick; p: Paint; done: boolean; chosen: number | undefined; still: boolean; small: boolean; room: { top: number; low: number }; onPick: (k: number) => void }) {
  const ink = done ? p.wet : p.dry;
  return (
    <Middle {...room}>
      <Big ink={ink} size={small ? 25 : 29}>{q.ask}</Big>
      {q.arabic ? <Arabic size={small ? 54 : 70} color={ink.ink}>{q.arabic}</Arabic> : null}
      <View style={{ alignSelf: "stretch", gap: space(1.25) }}>
        {q.options.map((o, k) => (
          <Option key={o.label} o={o} p={p} still={still} state={!done ? "ask" : k === q.right ? "right" : k === chosen ? "picked" : "other"} onPress={() => (done ? undefined : onPick(k))} />
        ))}
      </View>
      <View style={{ minHeight: 64, alignSelf: "stretch" }}>
        {done ? (
          <Fade k="t" still={still} wait={500}>
            <Line ink={ink}>{q.told}</Line>
            {q.qf ? <Small ink={ink}>{WORDS_ATTRIBUTION}</Small> : null}
          </Fade>
        ) : null}
      </View>
    </Middle>
  );
}
function Option({ o, p, state, still, onPress }: { o: { label: string; arabic?: string }; p: Paint; state: "ask" | "right" | "picked" | "other"; still: boolean; onPress: () => void }) {
  const g = useSharedValue(1);
  useEffect(() => {
    if (state === "ask") return;
    g.value = withTiming(state === "right" ? 1.04 : state === "picked" ? 0.97 : 0.94, { duration: still ? 0 : 600, easing: Easing.inOut(Easing.cubic) });
  }, [state, g, still]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: g.value }] }));
  const on = state === "right";
  return (
    <Animated.View style={[{ opacity: state === "other" ? 0.5 : state === "picked" ? 0.72 : 1 }, st]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={o.label}
        accessibilityState={{ selected: on }}
        onPress={onPress}
        style={{ minHeight: 60, borderRadius: 30, paddingHorizontal: space(2.5), alignItems: "center", justifyContent: "center", flexDirection: "row", gap: space(1.5), backgroundColor: on ? p.pop : "#FFFFFF" }}
      >
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 19, color: on ? "#3B1F18" : p.dry.ink, textAlign: "center" }}>{o.label}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function GuessPicture() {
  return (
    <>
      <Rect width={360} height={640} fill={PAINT[0].bg} />
      <Path d="M0 360q45 -26 90 0t90 0t90 0t90 0V640H0Z" fill={PAINT[0].pop} opacity={0.7} />
      <Path d="M0 376q60 30 120 0t120 0t120 0V640H0Z" fill={PAINT[0].top} />
      <Path d="M0 470q50 -24 100 0t100 0t100 0t100 0V640H0Z" fill={PAINT[0].low} />
      {[40, 110, 170, 236, 300, 330].map((x, k) => (
        <Circle key={x} cx={x} cy={430 + ((k * 53) % 170)} r={4 + (k % 3) * 3} fill="#FFFFFF" opacity={0.35} />
      ))}
    </>
  );
}
