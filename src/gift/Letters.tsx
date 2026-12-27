import { useEffect, useMemo } from "react";
import { View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";

import type { PrivateKey } from "@/theme/tokens";

/*
  How words arrive in the welcome. No two pages do it alike (owner, 27 Dec),
  and each way belongs to the page it is on:

    engrave  the door: the words are already cut there, and light runs along them
    pen      her name in the sky, and the note: written, one after another
    stars    the high sky: here and there, from a little larger, like stars coming out
    mirage   Dubai: wavering in the heat until they stand still
    lake     Bhopal: upside down as a reflection, turning upright from the middle out
    windows  Chicago: switched on one by one, with a flicker
    ink      China: spreading from a drop of ink, from the middle out
    dawn     sunrise: from the lowest line up
    turn     the looks: each turned to face her, like a card
    glow     the chosen ayah: all at once, a breath too bright, then steady

  Nothing slides (owner, 26 Dec). Read out as one line.
*/
export type Way = "engrave" | "pen" | "stars" | "mirage" | "lake" | "windows" | "ink" | "dawn" | "turn" | "glow";
export const PLACE_WAY: Partial<Record<PrivateKey, Way>> = { dubai: "mirage", mughal: "lake", chicago: "windows", jade: "ink" };

/* A space that keeps its width at the end of a piece. */
const NBSP = "\u00a0";
const rnd = (i: number) => {
  const v = Math.sin(i * 78.233 + 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

/* When a piece starts, 0 to 1, given its place in line `o` and a number of its own; and how much of the time it takes. */
function start(way: Way, o: number, r: number): number {
  if (way === "engrave" || way === "pen") return o * 0.72;
  if (way === "lake" || way === "ink") return Math.abs(o - 0.5) * 1.1;
  if (way === "dawn") return (1 - o) * 0.55;
  if (way === "turn") return o * 0.5;
  if (way === "mirage") return r * 0.12;
  if (way === "glow") return 0;
  return r * 0.6;
}
const TAKES: Record<Way, number> = { engrave: 0.28, pen: 0.2, stars: 0.4, mirage: 0.88, lake: 0.45, windows: 0.4, ink: 0.45, dawn: 0.45, turn: 0.5, glow: 1 };

function Bit({ v, way, d, o, style, text }: { v: SharedValue<number>; way: Way; d: number; o: number; style: StyleProp<TextStyle>; text: string }) {
  const takes = TAKES[way];
  const st = useAnimatedStyle(() => {
    const q = Math.max(0, Math.min(1, (v.value - d) / takes));
    const e = 1 - (1 - q) * (1 - q) * (1 - q);
    let opacity = q * q * (3 - 2 * q);
    let sx = 1;
    let sy = 1;
    let skew = 0;
    let ry = 0;
    if (way === "engrave") opacity = 0.16 + 0.84 * opacity;
    else if (way === "stars") {
      sx = 1 + 0.7 * (1 - e);
      sy = sx;
    } else if (way === "mirage") {
      const heat = (1 - q) * (1 - q);
      skew = Math.sin(o * 11 + q * 15) * 26 * heat;
      sy = 1 + Math.sin(o * 7 + q * 19) * 0.45 * heat;
    } else if (way === "lake") {
      sy = -1 + 2 * e;
      opacity = Math.min(1, q * 4) * (0.35 + 0.65 * e);
    } else if (way === "windows") opacity = q <= 0 ? 0 : q < 0.14 ? 0.85 : q < 0.34 ? 0.12 : q < 0.42 ? 0.7 : q < 0.52 ? 0.3 : 1;
    else if (way === "ink") {
      sx = 0.35 + 0.65 * e;
      sy = 0.6 + 0.4 * e;
    } else if (way === "turn") {
      ry = 90 * (1 - e);
      opacity = Math.min(1, q * 5);
    } else if (way === "glow") {
      sx = 1 + 0.06 * Math.sin(q * 3.1416);
      sy = sx;
      opacity = Math.min(1, q * 2.4);
    }
    return { opacity, transform: [{ perspective: 500 }, { rotateY: `${ry}deg` }, { skewX: `${skew}deg` }, { scaleX: sx }, { scaleY: sy }] };
  });
  return (
    <Animated.Text maxFontSizeMultiplier={1.15} style={[style, st]}>
      {text}
    </Animated.Text>
  );
}

export function Letters({ text, way, by = "letter", at = 0, ms, still, style, box }: { text: string; way: Way; by?: "letter" | "word"; at?: number; ms?: number; still: boolean; style: StyleProp<TextStyle>; box?: StyleProp<ViewStyle> }) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const long = ms ?? (by === "letter" ? 1500 : 900 + words.length * 70);
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    v.value = still ? 1 : withDelay(at, withTiming(1, { duration: long, easing: Easing.linear }));
  }, [at, long, still, v]);
  const count = Math.max(1, (by === "word" ? words.length : words.reduce((n, w) => n + w.length + 1, -1)) - 1);
  let k = 0;
  const bit = (key: number, piece: string) => {
    const o = Math.min(1, k / count);
    k += 1;
    return <Bit key={key} v={v} way={way} o={o} d={start(way, o, rnd(k + text.length))} style={style} text={piece} />;
  };
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text} style={[{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }, box]}>
      {words.map((w, i) => {
        const piece = w + (i < words.length - 1 ? NBSP : "");
        return by === "word" ? (
          bit(i, piece)
        ) : (
          <View key={i} style={{ flexDirection: "row" }}>
            {[...piece].map((c, j) => bit(j, c))}
          </View>
        );
      })}
    </View>
  );
}
