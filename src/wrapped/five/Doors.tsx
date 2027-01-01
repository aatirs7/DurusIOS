/* eslint-disable no-restricted-syntax -- painted illustration: the house's colours are artwork, not UI tokens. */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { refOf } from "@/quran/text";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import { LAUNCH_DAY } from "../figures";
import { Ayah, Big, endLine, END_TITLE, Ending, Giant, Line, Pill, type Ink } from "../kit";
import { nameOf, type Day, type Mine } from "../mine";
import { longDay } from "../say";
import { Hold, Name } from "./bits";

/*
  "Sixteen doors": one house, and a door in it for each day Durus was out in
  2026. Touch one and you go up to it, it swings open, and that day is behind
  it: what the person did then or, on a quiet day, a surah to meet. The great
  door at the foot is 2027.
*/
const WALL = { light: "#F3D3A8", mid: "#E9BC8B", low: "#D99E73", line: "#C98A60", shade: "#8A4B35" };
const INK: Ink = { ink: "#4A2016", soft: "#6B3A2A" };
/* A door's wood, and the light behind it. */
const PAINT: [string, string, string, string][] = [
  ["#1F7A86", "#13545F", "#FFF6DC", "#FFC766"],
  ["#B4412F", "#842A20", "#FFF1DE", "#FFAB7A"],
  ["#2F5FA8", "#1F4179", "#F4F8FF", "#9CC7F5"],
  ["#5E7F3A", "#415A27", "#FBFBE2", "#C9DE7E"],
  ["#8C3F73", "#642A52", "#FFF0F6", "#F5A9CB"],
  ["#C7772A", "#93541A", "#FFF7E2", "#FFD27A"],
];
/* Surahs to meet on a quiet day. */
const MEET = [1, 27, 93, 112, 16, 24, 55, 89, 12, 94, 30, 97, 19, 36, 108, 14];

type Behind = { kind: "launch" | "last" | "heart" | "saved" | "listen" | "recite" | "surah" | "meet"; day: Day; k: number; meet: number };
/* What is behind each door: the kinds take turns, so no two next to each other say the same if it can be helped. */
export function behind(days: Day[]): Behind[] {
  const used: Record<string, number> = {};
  return days.map((day, k) => {
    const can: Behind["kind"][] = [];
    if (day.day === LAUNCH_DAY) can.push("launch");
    else {
      if (day.heart > 0) can.push("heart");
      if (day.saved !== null) can.push("saved");
      if (day.surah !== null) can.push("surah");
      if (day.minutes >= 5 && day.most !== "read") can.push(day.most);
      if (can.length === 0) can.push(k === days.length - 1 ? "last" : "meet");
    }
    const kind = [...can].sort((a, b) => (used[a] ?? 0) - (used[b] ?? 0))[0];
    used[kind] = (used[kind] ?? 0) + 1;
    return { kind, day, k, meet: MEET[k % MEET.length] };
  });
}

/* An arch, its foot at the bottom of its box. */
const arch = (x: number, y: number, w: number, h: number) => `M${x} ${y + h}V${y + w * 0.62}C${x} ${y + w * 0.28} ${x + w * 0.3} ${y + w * 0.16} ${x + w / 2} ${y}C${x + w * 0.7} ${y + w * 0.16} ${x + w} ${y + w * 0.28} ${x + w} ${y + w * 0.62}V${y + h}Z`;
function half(w: number, h: number, right: boolean): string {
  const k = (x: number) => (right ? x - w / 2 : x);
  return right
    ? `M0 ${h}V0C${k(w * 0.7)} ${w * 0.16} ${k(w)} ${w * 0.28} ${k(w)} ${w * 0.62}V${h}Z`
    : `M${w / 2} ${h}V0C${w * 0.3} ${w * 0.16} 0 ${w * 0.28} 0 ${w * 0.62}V${h}Z`;
}

const Leaf = memo(function Leaf({ w, h, right, wood, dark }: { w: number; h: number; right: boolean; wood: string; dark: string }) {
  const x = right ? 0 : w / 2;
  const at = (q: number) => (right ? q * (w / 2) : x - q * (w / 2));
  const panel = (y: number, t: number) => {
    const [a, b] = [Math.min(at(0.2), at(0.78)), Math.max(at(0.2), at(0.78))];
    return (
      <>
        <Rect x={a} y={y} width={b - a} height={t} rx={w * 0.03} fill={dark} opacity={0.6} />
        <Path d={`M${a} ${y + t}H${b}V${y}`} stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1.2} fill="none" />
      </>
    );
  };
  return (
    <Svg width={w / 2} height={h}>
      <Path d={half(w, h, right)} fill={wood} />
      <Path d={half(w, h, right)} fill={right ? "#1A0705" : "#FFFFFF"} opacity={right ? 0.14 : 0.1} />
      <Path d={half(w, h, right)} stroke={dark} strokeWidth={Math.max(1, w * 0.02)} fill="none" />
      {panel(w * 0.6, h * 0.2)}
      {panel(h * 0.68, h * 0.24)}
      <Circle cx={at(0.14)} cy={h * 0.62} r={w * 0.035} fill="#F6CF74" />
    </Svg>
  );
});

function Door({ i, x, y, w, h, open, still, label, onPress }: { i: number; x: number; y: number; w: number; h: number; open: boolean; still: boolean; label: string; onPress: () => void }) {
  const [wood, dark, light, glow] = PAINT[(i * 5 + Math.floor(i / 4)) % PAINT.length];
  const g = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    g.value = withTiming(open ? 1 : 0, { duration: still ? 0 : 950, easing: Easing.inOut(Easing.cubic) });
  }, [open, still, g]);
  const l = useAnimatedStyle(() => ({ transform: [{ perspective: 500 }, { rotateY: `${-112 * g.value}deg` }] }));
  const r = useAnimatedStyle(() => ({ transform: [{ perspective: 500 }, { rotateY: `${112 * g.value}deg` }] }));
  const lit = useAnimatedStyle(() => ({ opacity: 0.12 + 0.88 * g.value }));
  const m = w * 0.13;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: open }} onPress={onPress} style={{ position: "absolute", left: x - m, top: y - m, width: w + m * 2, height: h + m }}>
      <Svg width={w + m * 2} height={h + m} style={StyleSheet.absoluteFill}>
        <Path d={arch(m * 0.2, m * 0.1, w + m * 1.6, h + m * 0.9)} fill="#FBE7C6" />
        <Path d={arch(m * 0.2, m * 0.1, w + m * 1.6, h + m * 0.9)} stroke={WALL.line} strokeWidth={1.2} fill="none" />
        <Path d={arch(m, m, w, h)} fill="#3A1A14" />
      </Svg>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: m, top: m, width: w, height: h }, lit]}>
        <Svg width={w} height={h}>
          <Defs>
            <RadialGradient id={`dr${i}`} cx="50%" cy="70%" r="75%">
              <Stop offset="0" stopColor={light} />
              <Stop offset="1" stopColor={glow} />
            </RadialGradient>
          </Defs>
          <Path d={arch(0, 0, w, h)} fill={`url(#dr${i})`} />
          <Path d={arch(w * 0.15, h * 0.17, w * 0.7, h)} fill="#FFFFFF" opacity={0.35} />
          <Path d={arch(w * 0.29, h * 0.33, w * 0.42, h)} fill="#FFFFFF" opacity={0.55} />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: m, top: m, width: w / 2, height: h, transformOrigin: "left center" }, l]}>
        <Leaf w={w} h={h} right={false} wood={wood} dark={dark} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: m + w / 2, top: m, width: w / 2, height: h, transformOrigin: "right center" }, r]}>
        <Leaf w={w} h={h} right wood={wood} dark={dark} />
      </Animated.View>
    </Pressable>
  );
}

/* The wall itself: warm plaster, a row of carved stars, a ledge under each row, and pots of flowers at its foot. */
const House = memo(function House({ w, h, rows, wide, tall }: { w: number; h: number; rows: number[]; wide: number; tall: number }) {
  const star = (cx: number, cy: number, r: number) => [0, 45].map((a) => <Rect key={`${cx}-${a}`} x={cx - r * 0.7} y={cy - r * 0.7} width={r * 1.4} height={r * 1.4} fill="#FBE7C6" transform={`rotate(${a} ${cx} ${cy})`} />);
  const n = 9;
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id="dwall" x1="0" y1="0" x2="0.5" y2="1">
          <Stop offset="0" stopColor={WALL.light} />
          <Stop offset="0.55" stopColor={WALL.mid} />
          <Stop offset="1" stopColor={WALL.low} />
        </LinearGradient>
        <LinearGradient id="dsun" x1="0" y1="0" x2="1" y2="0.55">
          <Stop offset="0" stopColor="#FFF6DC" stopOpacity={0.5} />
          <Stop offset="0.45" stopColor="#FFF6DC" stopOpacity={0} />
          <Stop offset="1" stopColor={WALL.shade} stopOpacity={0.22} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill="url(#dwall)" />
      {/* Each arch throws its shade on the wall, away from the light. */}
      {rows.map((y) => [0, 1, 2, 3].map((c) => <Path key={`${y}-${c}`} d={arch(c * (w / 4) + (w / 4 - wide) / 2 - wide * 0.1 + 9, y - wide * 0.1 + 6, wide * 1.2, tall + wide * 0.1)} fill={WALL.shade} opacity={0.2} />))}
      {Array.from({ length: n }, (_, k) => {
        const cx = ((k + 0.5) * w) / n;
        const cy = rows[0] - tall * 0.43;
        return (
          <G key={k}>
            {star(cx, cy, w * 0.032)}
            <Circle cx={cx} cy={cy} r={w * 0.011} fill={PAINT[k % PAINT.length][0]} />
          </G>
        );
      })}
      {rows.map((y, k) => (
        <G key={k}>
          <Rect x={0} y={y + tall} width={w} height={5} fill="#FBE7C6" />
          <Rect x={0} y={y + tall + 5} width={w} height={7} fill={WALL.shade} opacity={0.18} />
          {[0, 1, 2, 3, 4].map((c) => {
            if ((c * 3 + k * 2) % 4 === 1) return null;
            const x = c * (w / 4) + (c === 0 ? 7 : c === 4 ? -7 : 0);
            const y0 = y + tall;
            const pet = PAINT[(c + k * 2) % PAINT.length][3];
            return (
              <G key={c}>
                {[-1, 0, 1].map((d) => (
                  <G key={d}>
                    <Path d={`M${x} ${y0 - 9}Q${x + d * 3} ${y0 - 18} ${x + d * 7} ${y0 - 21 - (d ? 0 : 6)}`} stroke="#5E7F3A" strokeWidth={1.6} fill="none" />
                    <Circle cx={x + d * 7} cy={y0 - 22 - (d ? 0 : 6)} r={4.2} fill={pet} />
                    <Circle cx={x + d * 7} cy={y0 - 22 - (d ? 0 : 6)} r={1.5} fill="#FFF6DC" />
                  </G>
                ))}
                <Path d={`M${x - 6.5} ${y0 - 11}h13l-2.6 11h-7.8Z`} fill="#A4472F" />
              </G>
            );
          })}
        </G>
      ))}
      <Rect width={w} height={h} fill="url(#dsun)" />
    </Svg>
  );
});

/* Inside: arch after arch going away into the light. A finger looks around in it. */
function Room({ i, w, h, lean, still }: { i: number; w: number; h: number; lean: SharedValue<number>; still: boolean }) {
  const [wood, , light, glow] = PAINT[(i * 5 + Math.floor(i / 4)) % PAINT.length];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: glow }]}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`rm${i}`} cx="50%" cy="50%" r="62%">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.4" stopColor={light} />
            <Stop offset="1" stopColor={glow} />
          </RadialGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#rm${i})`} />
      </Svg>
      {[0, 1, 2].map((d) => (
        <Ring key={d} d={d} w={w} h={h} wood={wood} lean={lean} still={still} />
      ))}
    </View>
  );
}
function Ring({ d, w, h, wood, lean, still }: { d: number; w: number; h: number; wood: string; lean: SharedValue<number>; still: boolean }) {
  const come = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    come.value = withDelay(d * 90, withTiming(1, { duration: still ? 0 : 1100, easing: Easing.out(Easing.cubic) }));
  }, [come, d, still]);
  const near = d + 1;
  const st = useAnimatedStyle(() => ({ opacity: come.value, transform: [{ translateX: lean.value * 0.07 * near }, { scale: 0.86 + 0.14 * come.value }] }));
  const W = w * 1.3;
  const a = w * (0.82 + d * 0.11);
  const t = h * (0.13 - d * 0.045);
  return (
    <Animated.View style={[{ position: "absolute", left: (w - W) / 2, top: 0, width: W, height: h }, st]}>
      <Svg width={W} height={h}>
        <Path d={`M0 0H${W}V${h}H0Z${arch((W - a) / 2, t, a, h - t + 4)}`} fill={wood} fillRule="evenodd" opacity={[0.13, 0.2, 0.3][d]} />
        <Path d={arch((W - a) / 2, t, a, h - t + 4)} stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1.5} fill="none" />
      </Svg>
    </Animated.View>
  );
}

function Told({ b, w, small, mine, onRead }: { b: Behind; w: number; small: boolean; mine: Mine; onRead: (s: number, a: number) => void }) {
  const head = <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: INK.soft, textAlign: "center" }}>{longDay(b.day.day)}</Text>;
  const open = (s: number, a: number) => (
    <Pressable accessibilityRole="button" onPress={() => onRead(s, a)} hitSlop={10}>
      <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: INK.ink, textAlign: "center", textDecorationLine: "underline" }}>{`Open ${nameOf(s).en}`}</Text>
    </Pressable>
  );
  const body = (): ReactNode => {
    const d = b.day;
    switch (b.kind) {
      case "launch":
        return (
          <>
            <Big ink={INK} size={small ? 38 : 46}>{"Durus\nlaunched"}</Big>
            <Line ink={INK}>{mine.f.first !== null && mine.f.first < LAUNCH_DAY ? "You were already using it. Thank you for being here before anyone else." : "The first day anyone could download it. Everything behind the other doors came after this."}</Line>
          </>
        );
      case "last":
        return (
          <>
            <Big ink={INK} size={small ? 36 : 42}>The last day of the year</Big>
            <Line ink={INK}>One more door to go, and it’s the big one.</Line>
          </>
        );
      case "heart":
        return (
          <>
            <Giant text={String(d.heart)} ink={INK.ink} w={w} max={150} />
            <Big ink={INK}>{d.heart === 1 ? "ayah from memory" : "ayahs from memory"}</Big>
            <Line ink={INK}>You closed your eyes and said them.</Line>
          </>
        );
      case "saved": {
        const r = refOf(d.saved!);
        return (
          <>
            <Line ink={INK}>You saved this one</Line>
            <Ayah at={[r.surah, r.ayah]} ink={INK.ink} size={29} />
            {open(r.surah, r.ayah)}
          </>
        );
      }
      case "listen":
      case "recite":
        return (
          <>
            <Giant text={String(d.minutes)} ink={INK.ink} w={w} max={150} />
            <Big ink={INK}>{b.kind === "listen" ? "minutes of listening" : "minutes of reciting"}</Big>
            <Line ink={INK}>{b.kind === "listen" ? `With ${mine.reciter} in your ears.` : "Out loud, in your own voice."}</Line>
          </>
        );
      case "surah": {
        const m = nameOf(d.surah!);
        return (
          <>
            <Line ink={INK}>You were in</Line>
            <Name ar={m.ar} ink={INK.ink} size={72} />
            <Big ink={INK}>{m.en}</Big>
            <Line ink={INK}>{d.ayahs === m.ayahs ? "All of it, from beginning to end." : d.ayahs === 1 ? "You read an ayah of it." : `You read ${d.ayahs} ayahs of it.`}</Line>
          </>
        );
      }
      default: {
        const m = nameOf(b.meet);
        return (
          <>
            <Line ink={INK}>A surah to meet</Line>
            <Name ar={m.ar} ink={INK.ink} size={72} />
            <Big ink={INK}>{m.en}</Big>
            <Line ink={INK}>{`${m.meaning}. ${m.ayahs} ayahs.`}</Line>
            {open(m.n, 1)}
          </>
        );
      }
    }
  };
  return (
    <View style={{ width: w, alignItems: "center", gap: space(2) }}>
      {head}
      {body()}
    </View>
  );
}

export function Doors({ m, onDone, onRead }: { m: Mine; onDone: () => void; onRead: (surah: number, ayah: number) => void }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const small = h < 700;
  const all = useMemo(() => behind(m.days), [m]);
  const top = insets.top + (small ? 122 : 152);
  const foot = insets.bottom + 92;
  const cell = { w: w / 4, h: (h - top - foot) / 4 };
  const dw = Math.min(cell.w * 0.66, cell.h * 0.56);
  const dh = Math.min(cell.h * 0.72, dw * 1.75);
  const at = (i: number) => ({ x: (i % 4) * cell.w + (cell.w - dw) / 2, y: top + Math.floor(i / 4) * cell.h + cell.h - dh - 10 });

  const [opened, setOpened] = useState<number[]>([]);
  const [going, setGoing] = useState<number | null>(null);
  const [inside, setInside] = useState<number | null>(null);
  const [end, setEnd] = useState(false);
  const into = useSharedValue(0);
  const cx = useSharedValue(w / 2);
  const cy = useSharedValue(h / 2);
  const lean = useSharedValue(0);
  const held = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const enter = (i: number) => {
    if (going !== null) return;
    haptics.hold();
    const p = at(i);
    cx.value = p.x + dw / 2;
    cy.value = p.y + dh * 0.6;
    setGoing(i);
    setOpened((o) => (o.includes(i) ? o : [...o, i]));
    into.value = withTiming(1, { duration: still ? 0 : 1250, easing: Easing.inOut(Easing.cubic) });
    timer.current = setTimeout(() => setInside(i), still ? 0 : 880);
  };
  const leave = () => {
    haptics.select();
    setInside(null);
    into.value = withTiming(0, { duration: still ? 0 : 950, easing: Easing.inOut(Easing.cubic) });
    timer.current = setTimeout(() => setGoing(null), still ? 0 : 700);
  };
  /* Every door of the house at once, and then the new year's light over all of it. */
  const year = () => {
    setOpened(Array.from({ length: 16 }, (_, k) => k));
    timer.current = setTimeout(() => setEnd(true), still ? 0 : 1100);
  };
  const S = (h / dh) * 1.15;
  const walk = useAnimatedStyle(() => {
    const s = 1 + (S - 1) * into.value * into.value;
    const k = into.value;
    /* The door comes to the middle as the wall grows around it. */
    return { transform: [{ translateX: (w / 2 - cx.value) * k * s }, { translateY: (h / 2 - cy.value) * k * s }, { scale: s }] };
  });
  const shine = useAnimatedStyle(() => ({ opacity: held.value * 0.85 }));
  const from = useRef(0);
  const next = inside === null ? null : (Array.from({ length: 16 }, (_, k) => (inside + 1 + k) % 16).find((k) => !opened.includes(k)) ?? null);

  if (end)
    return (
      <Animated.View entering={still ? undefined : FadeIn.duration(900)} style={{ flex: 1, backgroundColor: "#FFE0A3", overflow: "hidden" }} accessibilityViewIsModal>
        <View style={StyleSheet.absoluteFill}>
          <Room i={1} w={w} h={h} lean={lean} still={still} />
        </View>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(2), paddingHorizontal: space(5) }}>
          <Big ink={INK} size={small ? 34 : 42}>{END_TITLE}</Big>
          <Line ink={INK}>{endLine([])}</Line>
        </View>
        <View style={{ alignItems: "center", gap: space(1.5), paddingBottom: insets.bottom + space(2) }}>
          <Ending f={m.f} ink={INK.ink} bg="#FFF8E6" on={{ bg: INK.ink, ink: "#FFF6DC" }} onDone={onDone} ground={WALL.mid} words={INK.ink} name="durus-doors" art={<DoorsPicture />} />
        </View>
      </Animated.View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: WALL.mid, overflow: "hidden" }} accessibilityViewIsModal>
      <Animated.View pointerEvents={inside === null ? "auto" : "none"} style={[StyleSheet.absoluteFill, walk]}>
        <House w={w} h={h} rows={[0, 1, 2, 3].map((r) => top + r * cell.h + cell.h - dh - 10)} wide={dw} tall={dh} />
        {all.map((b, i) => (
          <Door key={i} i={i} {...at(i)} w={dw} h={dh} open={opened.includes(i)} still={still} label={`${longDay(b.day.day)}, open the door`} onPress={() => enter(i)} />
        ))}
        {all.map((b, i) => (
          <View key={`n${i}`} pointerEvents="none" style={{ position: "absolute", left: at(i).x - 20, width: dw + 40, top: at(i).y - dw * 0.13 - 21 }}>
            <Text maxFontSizeMultiplier={1} style={{ fontFamily: FONTS.uiMedium, fontSize: 14, lineHeight: 18, color: INK.ink, textAlign: "center" }}>
              {Number(b.day.day.slice(8))}
            </Text>
          </View>
        ))}
      </Animated.View>
      {going === null ? (
        <Animated.View pointerEvents="box-none" entering={still ? undefined : FadeIn.duration(450)} style={StyleSheet.absoluteFill}>
          <View pointerEvents="none" style={{ paddingTop: insets.top + space(1.5), paddingHorizontal: space(6), alignItems: "center", gap: 4 }}>
            <Big ink={INK} size={small ? 25 : 29}>Your 2026 in Durus</Big>
            <Text style={{ fontSize: 16, lineHeight: 22, color: INK.soft, textAlign: "center" }}>We launched on December 16. There’s a door here for every day since. Open any of them.</Text>
          </View>
          <View pointerEvents="box-none" style={{ flex: 1, justifyContent: "flex-end", alignItems: "center", paddingBottom: insets.bottom + space(2) }}>
            <Hold label="Hold to open 2027" p={held} bg="#FFF6DC" fill="#FFC766" ink={INK.ink} ms={1300} onFull={year} />
          </View>
        </Animated.View>
      ) : null}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "#FFF1CC" }, shine]} />
      {inside !== null ? (
        <Animated.View
          key={inside}
          entering={still ? undefined : FadeIn.duration(520)}
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            from.current = e.nativeEvent.pageX;
          }}
          onResponderMove={(e) => {
            lean.value = e.nativeEvent.pageX - from.current;
          }}
          onResponderRelease={() => {
            lean.value = withTiming(0, { duration: 700 });
          }}
        >
          <Room i={inside} w={w} h={h} lean={lean} still={still} />
          <View pointerEvents="box-none" style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Told b={all[inside]} w={Math.min(w - space(7) * 2, 420)} small={small} mine={m} onRead={onRead} />
          </View>
          <View style={{ flexDirection: "row", gap: space(1.25), justifyContent: "center", paddingBottom: insets.bottom + space(2) }}>
            <Pill label="Back to the doors" bg="#FFFFFF" ink={INK.ink} onPress={leave} />
            {next !== null ? (
              <Pill
                label="Next door"
                bg={INK.ink}
                ink="#FFF6DC"
                onPress={() => {
                  haptics.hold();
                  const p = at(next);
                  cx.value = p.x + dw / 2;
                  cy.value = p.y + dh * 0.6;
                  setOpened((o) => [...o, next]);
                  setGoing(next);
                  setInside(next);
                }}
              />
            ) : null}
          </View>
        </Animated.View>
      ) : null}
      {inside === null && going !== null ? null : (
        <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + space(1), right: space(2) }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onDone} hitSlop={12} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke={INK.ink} strokeWidth={1.9} strokeLinecap="round" />
            </Svg>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/* The house with its doors open, for the picture. */
export function DoorsPicture() {
  const [w, h] = [360, 640];
  return (
    <>
      <Rect width={w} height={h} fill={WALL.mid} />
      {Array.from({ length: 16 }, (_, i) => {
        const [wood, , light] = PAINT[(i * 5 + Math.floor(i / 4)) % PAINT.length];
        const x = (i % 4) * 90 + 20;
        const y = 236 + Math.floor(i / 4) * 100;
        return (
          <G key={i}>
            <Path d={arch(x - 6, y - 8, 62, 90)} fill="#FBE7C6" />
            <Path d={arch(x, y, 50, 82)} fill={light} />
            <Path d={`M${x} ${y + 82}V${y + 31}L${x - 9} ${y + 36}V${y + 88}Z`} fill={wood} />
            <Path d={`M${x + 50} ${y + 82}V${y + 31}L${x + 59} ${y + 36}V${y + 88}Z`} fill={wood} />
          </G>
        );
      })}
    </>
  );
}
