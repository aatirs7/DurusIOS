/* eslint-disable no-restricted-syntax -- painted illustration: the liquids' colours are artwork, not UI tokens. */
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import { has } from "../figures";
import { Ayah, Big, Ending, Frame, Line, Pill, useStory, type Ink } from "../kit";
import { refOf } from "@/quran/text";
import { mostOf, nameOf, type Mine } from "../mine";
import { Fade, Hold, useClock } from "./bits";

/*
  "What kind of reader are you?": a ball of glass, and four drops to put in
  it. Some are the person's own, taken from how they used Durus, and some they
  choose. Each colors the liquid. Held at the end, it opens and says who they
  are. Every answer is a good one, and someone with nothing yet chooses them all.
*/
const INK: Ink = { ink: "#FFF7EC", soft: "#F1DDE0" };
const GROUND = ["#3A1236", "#5B1B45", "#8E2F55"];

export type Kind = "listener" | "reader" | "reciter" | "keeper" | "finder";
export const KINDS: Record<Kind, { name: string; line: string; next: string; /* For who picked it, with nothing yet to show for it. */ wish: string; color: string; deep: string }> = {
  listener: { name: "The Listener", line: "You pressed play and let it in. For you the Quran is a voice first.", next: "In 2027, choose one surah and keep coming back to it until you know what comes next.", wish: "For you, the Quran is a voice first. Press play and let it in.", color: "#52C7D9", deep: "#14627F" },
  reader: { name: "The Reader", line: "You like the page in front of you, one ayah after the other.", next: "In 2027, pick a surah you’ve never opened and read it from beginning to end.", wish: "You’d like the page in front of you, one ayah after the other.", color: "#FFC65C", deep: "#C2681C" },
  reciter: { name: "The Reciter", line: "You don’t only read it, you say it out loud.", next: "In 2027, take one short surah and say it until it feels like yours.", wish: "You don’t only want to read it. You want to say it out loud.", color: "#FF8C72", deep: "#B8323F" },
  keeper: { name: "The Keeper", line: "You learn it by heart, so you carry it with you everywhere.", next: "In 2027, take one surah to heart, an ayah at a time.", wish: "You want to carry it with you, by heart.", color: "#8FD07A", deep: "#2C7A4B" },
  finder: { name: "The Word Finder", line: "You want to know what it says. Word by word, it’s opening up for you.", next: "In 2027, learn a few words and listen for them when you pray.", wish: "You want to know what it says, word by word.", color: "#C79BFF", deep: "#6A3BB5" },
};
export type Drop = { label: string; color: string; kind?: Kind; mood?: string; surah?: number };
export type Step = { ask: string; line: string; drops: Drop[]; own: boolean };

const SURAH_COLORS = ["#FFC65C", "#52C7D9", "#FF8C72"];
export const MOODS: Drop[] = [
  { label: "Calm", color: "#7FD8E8", mood: "calm" },
  { label: "Guidance", color: "#FFD76E", mood: "guidance" },
  { label: "Meaning", color: "#C79BFF", mood: "meaning" },
  { label: "Hope", color: "#FF9DB5", mood: "hope" },
];
const count = (n: number, one: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : `${one}s`}`;

export function stepsOf(m: Mine): Step[] {
  const how: Record<"read" | "listen" | "recite", Drop> = {
    read: { label: "Reading", color: KINDS.reader.color, kind: "reader" },
    listen: { label: "Listening", color: KINDS.listener.color, kind: "listener" },
    recite: { label: "Reciting", color: KINDS.reciter.color, kind: "reciter" },
  };
  const out: Step[] = [];
  const most = mostOf(m.mix);
  out.push(
    has.time(m.f)
      ? { ask: most === "listen" ? "You listened more than anything" : most === "recite" ? "You recited more than anything" : "You read more than anything", line: most === "listen" ? `Mostly to ${m.reciter}.` : most === "recite" ? "Out loud, in your own voice." : "Ayah after ayah, on the page.", drops: [how[most]], own: true }
      : { ask: "How do you like to be with the Quran?", line: "Pick one and drop it in.", drops: [how.read, how.listen, how.recite], own: false },
  );
  const top = [...m.stops].sort((a, b) => b.days - a.days || b.ayahs - a.ayahs)[0];
  out.push(
    top
      ? { ask: `${nameOf(top.surah).en} was yours`, line: top.days > 1 ? `You were in it on ${top.days} different days.` : `You read ${count(top.ayahs, "ayah")} of it.`, drops: [{ label: nameOf(top.surah).en, color: "#FF9D5C", surah: top.surah }], own: true }
      : { ask: "Which surah are you drawn to?", line: "There’s no wrong one.", drops: [1, 55, 18].map((s, k) => ({ label: nameOf(s).en, color: SURAH_COLORS[k], surah: s })), own: false },
  );
  const keeps: Drop[] = [
    has.heart(m.f) ? { label: `${count(m.f.byHeart, "ayah")} by heart`, color: KINDS.keeper.color, kind: "keeper" } : null,
    has.words(m.f) ? { label: `${count(m.f.words, "word")} learned`, color: KINDS.finder.color, kind: "finder" } : null,
  ].filter((x) => x !== null) as Drop[];
  out.push(
    keeps.length > 1
      ? { ask: "Which one means more to you?", line: "Both are going with you into 2027.", drops: keeps, own: true }
      : keeps.length === 1
        ? { ask: "And this stays with you", line: keeps[0].kind === "keeper" ? "Said from memory, with nothing in front of you." : "Words of the Quran you understand now.", drops: keeps, own: true }
        : { ask: "What would you love to have with you?", line: "Pick the one that pulls you.", drops: [{ label: "A surah by heart", color: KINDS.keeper.color, kind: "keeper" }, { label: "What the words mean", color: KINDS.finder.color, kind: "finder" }], own: false },
  );
  out.push({ ask: "What do you come to the Quran for?", line: "The last drop is your choice.", drops: MOODS, own: false });
  return out;
}
/* What they picked says it where they picked; else what they did the most. */
export function kindOf(m: Mine, steps: Step[], put: number[]): Kind {
  const how = steps[0].drops[put[0] ?? 0].kind ?? "reader";
  const keep = steps[2].drops[put[2] ?? 0].kind ?? "keeper";
  if (!steps[2].own) return steps[0].own ? how : keep;
  if (m.f.byHeart >= 10 || m.f.words >= 30 || steps[2].drops.length > 1) return keep;
  return how;
}

/* ---------- The ball ---------- */

const APath = Animated.createAnimatedComponent(Path);
const LAYERS = [
  { y: 20, k: 1.05, v: 0.8, a: 7 },
  { y: 38, k: 1.35, v: -1.1, a: 8 },
  { y: 55, k: 1.6, v: 1.35, a: 7 },
  { y: 72, k: 1.2, v: -1.5, a: 6 },
];
/* One color of it. Lies at the floor until its drop is in, then rises to its height. */
function Layer({ i, color, t, stir, tilt, still }: { i: number; color: string | null; t: SharedValue<number>; stir: SharedValue<number>; tilt: SharedValue<number>; still: boolean }) {
  const { y, k, v, a } = LAYERS[i];
  const up = useSharedValue(color ? 1 : 0);
  useEffect(() => {
    up.value = withTiming(color ? 1 : 0, { duration: still ? 0 : 1700, easing: Easing.out(Easing.cubic) });
  }, [color, up, still]);
  const props = useAnimatedProps(() => {
    const p = t.value * v + i * 1.9;
    const high = a * (0.6 + 1.5 * stir.value);
    const base = y + (1 - up.value) * (118 - y);
    const at = (x: number) => base + high * Math.sin((x / 100) * 6.283 * k + p) + high * 0.45 * Math.sin((x / 100) * 11.9 * k - p * 1.4) + tilt.value * (x - 50) * (0.5 + i * 0.12);
    let px = -30;
    let py = at(px);
    let d = `M-30 150L-30 ${py.toFixed(2)}`;
    for (let s = 1; s <= 10; s++) {
      const x = -30 + 16 * s;
      const q = at(x);
      d += `Q${px.toFixed(2)} ${py.toFixed(2)} ${((px + x) / 2).toFixed(2)} ${((py + q) / 2).toFixed(2)}`;
      px = x;
      py = q;
    }
    return { d: `${d}L130 ${py.toFixed(2)}L130 150Z` };
  });
  return <APath animatedProps={props} fill={color ? `url(#kl${i})` : "transparent"} opacity={0.88} />;
}
const darker = (hex: string) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.62)).join(",")})`;

function Ball({ size, colors, t, stir, tilt, still }: { size: number; colors: (string | null)[]; t: SharedValue<number>; stir: SharedValue<number>; tilt: SharedValue<number>; still: boolean }) {
  const glowOf = [...colors].reverse().find((c) => c) ?? "#E48AA5";
  const big = size * 1.75;
  const puff = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * stir.value }] }));
  const halo = useAnimatedStyle(() => ({ opacity: 0.5 + 0.5 * stir.value }));
  return (
    <Animated.View pointerEvents="none" style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, puff]}>
      <Animated.View key={glowOf} entering={still ? undefined : FadeIn.duration(900)} style={{ position: "absolute", width: big, height: big }}>
        <Animated.View style={halo}>
          <Svg width={big} height={big}>
            <Defs>
              <RadialGradient id="kglow" cx="50%" cy="50%" r="50%">
                <Stop offset="0.45" stopColor={glowOf} stopOpacity={0.6} />
                <Stop offset="1" stopColor={glowOf} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={big / 2} cy={big / 2} r={big / 2} fill="url(#kglow)" />
          </Svg>
        </Animated.View>
      </Animated.View>
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: "rgba(255,240,245,0.16)" }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            {colors.map((c, i) => (
              <LinearGradient key={i} id={`kl${i}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c ?? "#FFFFFF"} />
                <Stop offset="1" stopColor={c ? darker(c) : "#FFFFFF"} />
              </LinearGradient>
            ))}
            <RadialGradient id="krim" cx="50%" cy="46%" r="55%">
              <Stop offset="0.7" stopColor="#2A0B28" stopOpacity={0} />
              <Stop offset="1" stopColor="#2A0B28" stopOpacity={0.5} />
            </RadialGradient>
            <RadialGradient id="kshine" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {LAYERS.map((_, i) => (
            <Layer key={i} i={i} color={colors[i]} t={t} stir={stir} tilt={tilt} still={still} />
          ))}
          <Circle cx={50} cy={50} r={50} fill="url(#krim)" />
          <Ellipse cx={33} cy={22} rx={19} ry={10} fill="url(#kshine)" transform="rotate(-28 33 22)" />
          <Circle cx={50} cy={50} r={49} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1} fill="none" />
        </Svg>
      </View>
    </Animated.View>
  );
}

const DROP = "M50 4C63 28 90 48 90 74A40 40 0 0 1 10 74C10 48 37 28 50 4Z";
/* A drop to carry up to the ball. A tap sends it there by itself. */
function Dropper({ drop, size, up, still, onIn }: { drop: Drop; size: number; /* How far above it the ball is. */ up: () => { x: number; y: number }; still: boolean; onIn: () => void }) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const s = useSharedValue(1);
  const bob = useSharedValue(0);
  const gone = useRef(false);
  const box = useRef<View>(null);
  useEffect(() => {
    if (!still) bob.value = withDelay(700, withSequence(withTiming(-10, { duration: 420 }), withTiming(0, { duration: 420 }), withTiming(-6, { duration: 300 }), withTiming(0, { duration: 300 })));
  }, [bob, still]);
  const fly = () => {
    if (gone.current) return;
    gone.current = true;
    haptics.hold();
    box.current?.measureInWindow?.((bx, by, bw, bh) => {
      const to = up();
      const ms = still ? 0 : 420;
      const e = Easing.inOut(Easing.cubic);
      x.value = withTiming(x.value + to.x - (bx + bw / 2), { duration: ms, easing: e });
      y.value = withTiming(y.value + to.y - (by + bh / 2), { duration: ms, easing: e });
      s.value = withDelay(ms * 0.7, withTiming(0, { duration: ms * 0.5 }));
    });
    setTimeout(onIn, still ? 0 : 430);
  };
  const flyRef = useRef(fly);
  flyRef.current = fly;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          if (!gone.current) s.value = withTiming(1.15, { duration: 160 });
        },
        onPanResponderMove: (_, g) => {
          if (gone.current) return;
          x.value = g.dx;
          y.value = g.dy;
        },
        onPanResponderRelease: (_, g) => {
          if (gone.current) return;
          if (Math.hypot(g.dx, g.dy) < 8 || g.dy < -70) return flyRef.current();
          s.value = withTiming(1, { duration: 300 });
          x.value = withTiming(0, { duration: 350 });
          y.value = withTiming(0, { duration: 350 });
        },
        onPanResponderTerminate: () => {
          if (gone.current) return;
          s.value = withTiming(1);
          x.value = withTiming(0);
          y.value = withTiming(0);
        },
      }),
    [s, x, y],
  );
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value + bob.value }, { scale: s.value }] }));
  const id = `kd${drop.color.slice(1)}${drop.label.length}`;
  const named = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.hypot(x.value, y.value) / 60) }));
  return (
    <View style={{ width: Math.max(size, 90), alignItems: "center", gap: 6, zIndex: 3 }}>
    <Animated.View style={[{ width: size, height: size * 1.16, zIndex: 3 }, st]} {...pan.panHandlers}>
      <View ref={box} collapsable={false} accessible accessibilityRole="button" accessibilityLabel={drop.label} onAccessibilityTap={fly} accessibilityActions={[{ name: "activate" }]} onAccessibilityAction={fly} style={{ flex: 1 }}>
        <Svg width={size} height={size * 1.16} viewBox="0 0 100 116">
          <Defs>
            <RadialGradient id={id} cx="42%" cy="52%" r="62%">
              <Stop offset="0" stopColor={drop.color} />
              <Stop offset="1" stopColor={darker(drop.color)} />
            </RadialGradient>
          </Defs>
          <Path d={DROP} fill={`url(#${id})`} />
          <Ellipse cx={31} cy={68} rx={7} ry={13} fill="#FFFFFF" opacity={0.45} transform="rotate(18 31 68)" />
        </Svg>
      </View>
    </Animated.View>
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={named}>
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: FONTS.uiMedium, fontSize: size > 110 ? 20 : drop.label.length > 11 ? 14 : 16, lineHeight: size > 110 ? 26 : 20, color: INK.ink, textAlign: "center" }}>
        {drop.label}
      </Text>
    </Animated.View>
    </View>
  );
}

export function KindOfReader({ m, onDone, onRead }: { m: Mine; onDone: () => void; onRead: (surah: number, ayah: number) => void }) {
  const steps = useMemo(() => stepsOf(m), [m]);
  /* The opening, a page for each drop, the holding, who they are, what next. */
  const n = steps.length + 4;
  const { w, h, insets, still, page, go, last, inner, small } = useStory(n);
  const [put, setPut] = useState<(number | undefined)[]>([]);
  const step = page >= 1 && page <= steps.length ? page - 1 : -1;
  const ready = page === steps.length + 1;
  const who = KINDS[kindOf(m, steps, put.map((x) => x ?? 0))];
  const mood = MOODS[put[3] ?? 0];
  const told = page > steps.length + 1;

  const stir = useSharedValue(0);
  const tilt = useSharedValue(0);
  const held = useSharedValue(0);
  const open = useSharedValue(0);
  const t = useClock(still, stir);
  const size = Math.min(w * 0.56, h * (small ? 0.25 : 0.29));
  const middle = { x: w / 2, y: h * (small ? 0.44 : 0.45) };
  const colors = steps.map((s, i) => (put[i] === undefined ? null : s.drops[put[i]!].color));
  const ask = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    ask.value = withTiming(1, { duration: 900 });
  }, [ask]);
  useEffect(() => {
    open.value = withTiming(told ? 1 : 0, { duration: still ? 0 : 1000, easing: Easing.inOut(Easing.cubic) });
    if (!told) held.value = withTiming(0, { duration: 300 });
  }, [told, open, held, still]);

  const splash = () => {
    if (still) return;
    stir.value = withSequence(withTiming(1, { duration: 220 }), withTiming(0.15, { duration: 1600 }), withTiming(0, { duration: 900 }));
    tilt.value = withSequence(withTiming(0.5, { duration: 260 }), withTiming(-0.35, { duration: 420 }), withTiming(0.15, { duration: 420 }), withTiming(0, { duration: 600 }));
  };
  const drop = (k: number) => {
    setPut((o) => {
      const x = [...o];
      x[step] = k;
      return x;
    });
    splash();
  };
  const ball = useAnimatedStyle(() => ({ opacity: 1 - open.value * 0.999, transform: [{ scale: (1 + held.value * 0.35) * (1 + open.value * 5) }] }));
  const flood = useAnimatedStyle(() => ({ opacity: Math.min(1, open.value * 1.5) }));
  const from = useRef(0);
  /* The finger that held is still down as the name comes: letting go of it must not turn the page. */
  const revealed = useRef(0);
  const full = step >= 0 && put[step] !== undefined;

  return (
    <View
      style={{ flex: 1, backgroundColor: GROUND[0], overflow: "hidden" }}
      accessibilityViewIsModal
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        from.current = e.nativeEvent.pageX;
        if (!still) stir.value = withTiming(0.5, { duration: 250 });
      }}
      onResponderMove={(e) => {
        if (!still) tilt.value = withTiming(Math.max(-0.9, Math.min(0.9, (e.nativeEvent.pageX - from.current) / 120)), { duration: 130 });
      }}
      onResponderRelease={() => {
        stir.value = withTiming(0, { duration: 1400 });
        tilt.value = withSequence(withTiming(-tilt.value * 0.5, { duration: 420 }), withTiming(tilt.value * 0.2, { duration: 420 }), withTiming(0, { duration: 600 }));
      }}
    >
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="kground" x1="0" y1="0" x2="0.3" y2="1">
            <Stop offset="0" stopColor={GROUND[0]} />
            <Stop offset="0.55" stopColor={GROUND[1]} />
            <Stop offset="1" stopColor={GROUND[2]} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#kground)" />
      </Svg>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, flood]}>
        <Flood color={who.color} deep={who.deep} w={w} h={h} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: middle.x - size / 2, top: middle.y - size / 2, width: size, height: size }, ball]}>
        <Ball size={size} colors={colors} t={t} stir={stir} tilt={tilt} still={still} />
      </Animated.View>

      {step >= 0 ? (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: insets.top + 66, height: middle.y - size / 2 - insets.top - 76, alignItems: "center", justifyContent: "center", paddingHorizontal: space(3.5) }}>
            <Fade k={page} still={still}>
              <Big ink={INK} size={small ? 26 : 31}>{steps[step].ask}</Big>
              <Line ink={INK}>{steps[step].line}</Line>
            </Fade>
          </View>
          <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: middle.y + size / 2 + 10, bottom: insets.bottom + 78, alignItems: "center", justifyContent: "center" }}>
            {full ? null : (
              <Animated.View key={page} entering={still ? undefined : FadeIn.delay(450).duration(500)} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: steps[step].drops.length > 3 ? 0 : 18, rowGap: 4, maxWidth: 400 }}>
                {steps[step].drops.map((d, k) => (
                  <Dropper key={d.label} drop={d} size={steps[step].drops.length === 1 ? (small ? 92 : 122) : steps[step].drops.length > 3 ? 70 : 88} up={() => middle} still={still} onIn={() => drop(k)} />
                ))}
              </Animated.View>
            )}
          </View>
        </View>
      ) : null}

      {page === 0 || ready ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={{ position: "absolute", left: 0, right: 0, top: insets.top + 66, height: middle.y - size / 2 - insets.top - 76, alignItems: "center", justifyContent: "center", paddingHorizontal: space(3.5) }}>
            <Fade k={page} still={still}>
              {page === 0 ? <Line ink={INK}>Your 2026 in Durus</Line> : null}
              <Big ink={INK} size={small ? 30 : 38}>{page === 0 ? "What kind of reader are you?" : "It’s all in there"}</Big>
            </Fade>
          </View>
          <View style={{ position: "absolute", left: space(4), right: space(4), top: middle.y + size / 2 + space(3) }}>
            <Fade k={page} still={still} wait={600}>
              <Line ink={INK}>{page === 0 ? "Four drops, from your first days with Durus. Put them in, and see who you are." : "Press and hold, and it will tell you."}</Line>
            </Fade>
          </View>
        </View>
      ) : null}

      {told ? (
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 80, paddingBottom: insets.bottom + (last ? 140 : 90), alignItems: "center", justifyContent: "center" }]}>
          <View style={{ width: inner }}>
            <Fade k={page} still={still} wait={last ? 250 : 700}>
              {last ? (
                <>
                  <Big ink={INK} size={small ? 28 : 34}>{who.next}</Big>
                  <Line ink={INK}>{`And may you find ${mood.label.toLowerCase()} in it, in sha Allah.`}</Line>
                </>
              ) : (
                <>
                  <Line ink={INK}>You are</Line>
                  <Big ink={INK} size={small ? 48 : 60}>{who.name}</Big>
                  <Line ink={INK}>{steps[who === KINDS.keeper || who === KINDS.finder ? 2 : 0].own ? who.line : who.wish}</Line>
                  <Kept m={m} surah={steps[1].drops[put[1] ?? 0].surah} onRead={onRead} />
                </>
              )}
            </Fade>
          </View>
        </View>
      ) : null}

      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Frame
          page={page}
          n={n}
          ink={INK.ink}
          insets={insets}
          onBack={() => go(-1)}
          onDone={onDone}
          foot={
            last ? (
              <Ending f={m.f} ink={INK.ink} bg="rgba(255,255,255,0.22)" on={{ bg: INK.ink, ink: who.deep }} onDone={onDone} ground={who.deep} words={INK.ink} title={`I’m\n${who.name}`} name="durus-reader" art={<KindPicture color={who.color} deep={who.deep} />} />
            ) : ready ? (
              <Hold label="Hold to see" p={held} bg="rgba(255,255,255,0.22)" fill={who.color} ink={INK.ink} onFull={() => ((revealed.current = Date.now()), go(1))} />
            ) : page === 0 || full || told ? (
              <Pill label={page === 0 ? "Start" : "Next"} bg={INK.ink} ink={GROUND[1]} onPress={() => (Date.now() - revealed.current > 700 ? go(1) : undefined)} />
            ) : (
              <View style={{ height: 48, justifyContent: "center" }}>
                <Text style={{ fontSize: 16, color: INK.soft, textAlign: "center" }}>{steps[step].drops.length === 1 ? "Drag the drop into the glass" : "Drag one into the glass"}</Text>
              </View>
            )
          }
        >
          {null}
        </Frame>
      </View>
    </View>
  );
}

/* Under the name: the ayah they saved, or the surah of their second drop. */
function Kept({ m, surah, onRead }: { m: Mine; surah?: number; onRead: (s: number, a: number) => void }) {
  if (m.saved !== null) {
    const r = refOf(m.saved);
    return (
      <View style={{ alignItems: "center", gap: space(0.5), paddingTop: space(1) }}>
        <Ayah at={[r.surah, r.ayah]} ink={INK.ink} size={25} />
        <Line ink={INK}>The ayah you saved</Line>
      </View>
    );
  }
  if (!surah) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => onRead(surah, 1)} hitSlop={10}>
      <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: INK.ink, textAlign: "center", textDecorationLine: "underline" }}>{`Open ${nameOf(surah).en}`}</Text>
    </Pressable>
  );
}

const FLOOD = ["M0 0.62C0.2 0.5 0.35 0.72 0.55 0.6S0.85 0.5 1 0.6V1H0Z", "M0 0.74C0.25 0.66 0.4 0.84 0.6 0.74S0.9 0.68 1 0.76V1H0Z", "M0 0.3C0.2 0.38 0.45 0.16 0.65 0.26S0.9 0.3 1 0.2V0H0Z"];
function Flood({ color, deep, w, h }: { color: string; deep: string; w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      <FloodArt color={color} deep={deep} w={w} h={h} id="kflood" />
    </Svg>
  );
}
function FloodArt({ color, deep, w, h, id }: { color: string; deep: string; w: number; h: number; id: string }) {
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={deep} />
          <Stop offset="1" stopColor={darker(deep.length === 7 ? deep : "#333333")} />
        </LinearGradient>
        <ClipPath id={`${id}c`}>
          <Rect width={w} height={h} />
        </ClipPath>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
      <G clipPath={`url(#${id}c)`}>
        {FLOOD.map((d, k) => (
          <Path key={k} d={d} transform={`scale(${w} ${h})`} fill={color} opacity={[0.16, 0.22, 0.16][k]} />
        ))}
      </G>
    </>
  );
}
export function KindPicture({ color, deep }: { color: string; deep: string }) {
  return (
    <>
      <FloodArt color={color} deep={deep} w={360} h={640} id="kpic" />
      <Circle cx={180} cy={430} r={120} fill={color} opacity={0.35} />
      <Circle cx={180} cy={430} r={92} fill={color} />
      <Path d="M88 430q46 -30 92 0t92 0A92 92 0 0 1 88 430Z" fill={deep} opacity={0.55} />
      <Ellipse cx={150} cy={372} rx={28} ry={13} fill="#FFFFFF" opacity={0.6} transform="rotate(-28 150 372)" />
    </>
  );
}
