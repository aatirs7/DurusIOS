/* eslint-disable no-restricted-syntax -- painted illustration: flower, paper and ribbon colours are artwork, not UI tokens. */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";

import { haptics } from "@/lib/haptics";
import { SURAHS } from "@/quran/tanzil";

import { has, LAUNCH_DAY, timeWords, type Figures, type PageKey } from "./figures";
import { Inner, Outer } from "./flowers";
import { longDay, plainNumber } from "./say";
import { oval, petals, rose } from "./scenes";
import type { FlowerKey } from "./store";

/*
  The bouquet on the last page (owner, 1 Jan): one flower from every place
  walked through, tied together, with the one they picked in the middle. Each
  remembers its page when touched. It is also the picture to share. Someone
  who hardly used Durus walks the same garden, so theirs is as full.
*/
export type Stem = { page: PageKey; kind: Kind; /* What is said when it is touched. */ says: string };
type Kind = "lavender" | "daisy" | "tulip" | "sunflower" | "wheat" | "lotus" | "rose" | "bluebell" | "jasmine" | FlowerKey;

const PICKED: Record<FlowerKey, string> = { hope: "Hope", patience: "Patience", gratitude: "Gratitude", peace: "Peace" };
export function stemsOf(f: Figures, pages: PageKey[], flower: FlowerKey | null, wishes: string[]): Stem[] {
  const t = timeWords(f.minutes);
  const all: Stem[] = [
    { page: "days", kind: "lavender", says: `Lavender, for the day we launched: ${longDay(LAUNCH_DAY)}` },
    { page: "early", kind: "daisy", says: f.first ? `A daisy, for being here since ${longDay(f.first)}` : "A daisy, for being here so early" },
    { page: "time", kind: "tulip", says: has.time(f) ? `A tulip, for ${t.n} ${t.unit} with the Quran` : "A tulip, for every small thing that counts" },
    { page: "ayahs", kind: "sunflower", says: has.ayahs(f) ? `A sunflower, for ${plainNumber(f.ayahs)} ${f.ayahs === 1 ? "ayah" : "ayahs"} read` : "A sunflower, for 604 pages to discover" },
    { page: "surah", kind: "wheat", says: `Wheat, for ${SURAHS[(f.surah ?? 1) - 1].en}, which you came back to` },
    { page: "words", kind: "lotus", says: "A water lily, for ten words of the Quran" },
    { page: "heart", kind: "rose", says: has.heart(f) ? `A rose, for ${plainNumber(f.byHeart)} ${f.byHeart === 1 ? "ayah" : "ayahs"} by heart` : "A rose, for the surah we read together" },
    { page: "flower", kind: flower ?? "jasmine", says: flower ? `${PICKED[flower]}, the one you picked` : "Jasmine, from under the lanterns" },
    { page: "wish", kind: "bluebell", says: wishes.length > 0 ? "A bluebell, for what you want more of in 2027" : "A bluebell, for 2027" },
  ];
  return all.filter((x) => pages.includes(x.page));
}

/* ---------- The flowers, each in a box 100 across with its stem going down ---------- */
function Head({ kind, id }: { kind: Kind; id: string }) {
  switch (kind) {
    case "lavender": {
      const buds = ["", ""];
      for (let b = 0; b < 10; b++) {
        const r = 4.4 + 4.6 * Math.sin(Math.PI * (0.15 + (b / 10) * 0.75));
        buds[b % 2] += oval(-r * 0.8, -42 + b * 8, r * 1.2, r * 0.8, 32) + oval(r * 0.8, -39 + b * 8, r * 1.2, r * 0.8, -32);
      }
      return (
        <>
          <Path d="M0 50V-36" stroke="#5E7F58" strokeWidth={2.6} />
          <Path d={buds[0]} fill="#8B75CC" />
          <Path d={buds[1]} fill="#B09BE6" />
        </>
      );
    }
    case "daisy":
      return (
        <>
          <Path d={petals(0, 0, 46, 14, 0.14, 12)} fill="#EFE7D6" />
          <Path d={petals(0, 0, 44, 14, 0.13)} fill="#FFFDF7" />
          <Circle r={12} fill="#F0B94A" />
          <Circle cx={-2} cy={-2} r={8} fill="#F8CF6C" />
        </>
      );
    case "tulip":
      return (
        <>
          <Path d="M0 50V16" stroke="#5E9354" strokeWidth={3.4} />
          <Path d="M-27 -30Q-15 -20 -10 -40Q0 -48 10 -40Q15 -20 27 -30C35 14 15 24 0 24C-15 24 -35 14 -27 -30Z" fill="#D9647F" />
          <Path d="M0 -43C23 -14 15 19 0 22C-15 19 -23 -14 0 -43Z" fill="#F08A9B" />
          <Path d="M-3 -30C-10 -10 -8 6 -3 14" stroke="#F8B3BE" strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </>
      );
    case "sunflower":
      return (
        <>
          <Path d={petals(0, 0, 49, 16, 0.13, 11)} fill="#E39F2E" />
          <Path d={petals(0, 0, 45, 16, 0.13)} fill="#F8CB55" />
          <Circle r={19} fill="#5A371D" />
          <Path d={Array.from({ length: 34 }, (_, i) => oval(Math.cos(i * 2.4) * 2.9 * Math.sqrt(i), Math.sin(i * 2.4) * 2.9 * Math.sqrt(i), 1.1, 1.1)).join("")} fill="#B07A3C" />
        </>
      );
    case "wheat":
      return (
        <>
          <Path d="M0 50V-30" stroke="#C79B45" strokeWidth={2.6} />
          <Path d={Array.from({ length: 8 }, (_, g) => `M-4 ${-36 + g * 8}L-15 ${-52 + g * 7}M4 ${-36 + g * 8}L15 ${-52 + g * 7}`).join("")} stroke="#E0BC6A" strokeWidth={1} />
          <Path d={Array.from({ length: 8 }, (_, g) => oval(-5.4, -32 + g * 8, 8, 3.8, 62)).join("") + oval(0, -42, 3.8, 8)} fill="#EBC063" />
          <Path d={Array.from({ length: 8 }, (_, g) => oval(5.4, -32 + g * 8, 8, 3.8, 118)).join("")} fill="#F6D88C" />
        </>
      );
    case "lotus":
      return (
        <>
          {(
            [
              [7, 23, "#D9738F", 25],
              [5, 22, "#EE9FB4", 27],
              [3, 20, "#FBCFD9", 27],
              [1, 18, "#FFF3F1", 0],
            ] as const
          ).map(([n, r, col, step]) => (
            <Path key={n} fill={col} d={Array.from({ length: n }, (_, k) => {
              const a = -90 + (k - (n - 1) / 2) * step;
              const t = (a * Math.PI) / 180;
              return oval(Math.cos(t) * r, 20 + Math.sin(t) * r, r, r * 0.42, a);
            }).join("")} />
          ))}
        </>
      );
    case "rose": {
      const r = rose(0, 0, 45);
      return (
        <>
          <Path d={r[0]} fill="#CF6F88" />
          <Path d={r[1]} fill="#E593A6" />
          <Path d={r[2]} fill="#B8526F" />
        </>
      );
    }
    case "bluebell":
      return (
        <>
          <Path d="M-4 50C-6 10 -4 -26 16 -40" stroke="#5E9372" strokeWidth={2.6} fill="none" />
          <Path d={[[16, -30, -14], [-8, -20, 16], [13, -7, -14], [-12, 6, 16], [9, 20, -12]].map(([x, y, a]) => `${oval(x, y, 7.6, 11, a)}${oval(x + (a < 0 ? 2.5 : -2.5), y + 9, 9.6, 4, a)}`).join("")} fill="#8CA3EE" />
          <Path d={[[15, -33, -14], [-7, -23, 16], [12, -10, -14], [-11, 3, 16], [8, 17, -12]].map(([x, y, a]) => oval(x, y, 3.2, 7, a)).join("")} fill="#B9C8FA" />
        </>
      );
    case "jasmine":
      return (
        <>
          <Path d={petals(0, 0, 48, 5, 0.24, -90)} fill="#F2EFFD" />
          <Path d={petals(0, 0, 30, 5, 0.1, -90)} fill="#DAD3F4" />
          <Circle r={7} fill="#F7D27C" />
        </>
      );
    default:
      return (
        <>
          <Outer k={kind} id={`${id}o`} />
          <Inner k={kind} id={`${id}i`} />
        </>
      );
  }
}

/* ---------- How they stand, in a box 300 by 330: x, y, size, turn ---------- */
const BOX = { w: 300, h: 330 };
const SPOT: Partial<Record<PageKey, [number, number, number, number]>> = {
  days: [74, 64, 112, -24],
  wish: [127, 46, 104, -6],
  time: [181, 44, 94, 9],
  surah: [230, 70, 112, 25],
  early: [52, 130, 82, -30],
  words: [247, 138, 88, 24],
  heart: [99, 124, 92, -12],
  ayahs: [203, 112, 104, 12],
  flower: [150, 158, 122, 0],
};
/* Far to near, which is also the order they are gathered in. */
const ORDER: PageKey[] = ["wish", "days", "surah", "time", "early", "words", "heart", "ayahs", "flower"];
const TIE = [150, 252] as const;

const leaf = (x: number, y: number, r: number, a: number) => `M${x} ${y}q${Math.cos(((a - 32) * Math.PI) / 180) * r * 0.7} ${Math.sin(((a - 32) * Math.PI) / 180) * r * 0.7} ${Math.cos((a * Math.PI) / 180) * r} ${Math.sin((a * Math.PI) / 180) * r}q${-Math.cos(((a + 32) * Math.PI) / 180) * r * 0.3 - Math.cos((a * Math.PI) / 180) * r * 0.25} ${-Math.sin(((a + 32) * Math.PI) / 180) * r * 0.3 - Math.sin((a * Math.PI) / 180) * r * 0.25} ${-Math.cos((a * Math.PI) / 180) * r} ${-Math.sin((a * Math.PI) / 180) * r}Z`;

function Behind({ stems }: { stems: Stem[] }) {
  const at = stems.map((s) => SPOT[s.page]!);
  return (
    <>
      <Path d={at.map(([x]) => `M${TIE[0]} ${TIE[1]}Q${TIE[0] + (TIE[0] - x) * 0.16} 284 ${TIE[0] + (TIE[0] - x) * 0.36} ${318 - Math.abs(TIE[0] - x) * 0.06}`).join("")} stroke="#5E8B54" strokeWidth={4} strokeLinecap="round" fill="none" />
      {/* The paper at the back, its edge in soft points. */}
      <Path d="M28 158Q40 120 66 128Q84 96 112 112Q134 84 156 106Q184 88 200 114Q230 100 240 130Q268 128 274 160L166 258H134Z" fill="#F3E3CC" />
      <Path d="M28 158L134 258H150L66 128Q40 120 28 158Z" fill="#E9D3B6" />
      <Path d={at.map(([x, y]) => `M${x} ${y}Q${(x + TIE[0]) / 2 + (x - TIE[0]) * 0.12} ${(y + TIE[1]) / 2} ${TIE[0]} ${TIE[1]}`).join("")} stroke="#6A9A5E" strokeWidth={3} fill="none" />
      <Path d={[[70, 150, 66, 200], [44, 110, 44, 235], [230, 150, 66, -22], [258, 108, 42, -55], [110, 70, 52, 250], [196, 74, 50, -70], [150, 90, 74, 270], [96, 170, 62, 190], [208, 172, 62, -8]].map(([x, y, r, a]) => leaf(x, y, r, a)).join("")} fill="#7FAE72" />
      <Path d={[[82, 120, 62, 215], [222, 118, 60, -34], [130, 84, 54, 262], [172, 84, 54, -80]].map(([x, y, r, a]) => leaf(x, y, r, a)).join("")} fill="#5F9159" />
    </>
  );
}
function Front() {
  return (
    <>
      {/* Folded over the front, and tied. */}
      <Path d="M36 172Q66 206 118 212L164 262H132Z" fill="#FBF1E0" />
      <Path d="M266 172Q226 214 150 208Q128 210 112 204L138 262H168Z" fill="#F7E9D3" />
      <Path d="M266 172Q226 214 150 208" stroke="#E6CFAE" strokeWidth={1.6} fill="none" />
      <Path d="M146 258C128 282 120 296 112 316L124 311L130 322C138 300 146 282 153 262ZM154 258C172 282 180 294 190 312L178 309L173 321C164 300 156 282 148 262Z" fill="#C9607D" />
      <Path d="M150 256C132 232 104 234 106 252C108 268 134 266 150 256ZM150 256C168 232 196 234 194 252C192 268 166 266 150 256Z" fill="#E4849C" />
      <Path d="M147 255C134 243 118 243 117 251C118 258 134 259 147 255ZM153 255C166 243 182 243 183 251C182 258 166 259 153 255Z" fill="#B8526F" />
      <Path d={oval(150, 255, 8.5, 7.5)} fill="#D56F8A" />
    </>
  );
}

const ordered = (stems: Stem[]) => ORDER.flatMap((p) => stems.filter((s) => s.page === p));

/* Svg nodes, not views: for the picture, which is one Svg. */
export function BouquetArt({ stems }: { stems: Stem[] }) {
  return (
    <>
      <Behind stems={stems} />
      {ordered(stems).map((s) => {
        const [x, y, size, turn] = SPOT[s.page]!;
        return (
          <G key={s.page} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size / 100})`}>
            <Head kind={s.kind} id={`bp${s.page}`} />
          </G>
        );
      })}
      <Front />
    </>
  );
}

/* When each flower comes, and when it is all tied. */
const FIRST = 500;
const EACH = 230;

function Placed({ stem, k, scale, still, on, onPress }: { stem: Stem; k: number; scale: number; still: boolean; on: boolean; onPress: () => void }) {
  const [x, y, size, turn] = SPOT[stem.page]!;
  const g = useSharedValue(still ? 1 : 0);
  const up = useSharedValue(0);
  useEffect(() => {
    if (!still) g.value = withDelay(FIRST + k * EACH, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) }));
  }, [g, k, still]);
  useEffect(() => {
    up.value = withTiming(on ? 1 : 0, { duration: still ? 0 : 320, easing: Easing.out(Easing.cubic) });
  }, [on, still, up]);
  const s = size * scale;
  /* Each floats down from its own side and turns into its place; the one touched stands a little taller. */
  const from = (x - 150) * 0.9;
  const st = useAnimatedStyle(() => ({
    opacity: Math.min(1, g.value * 2),
    transform: [{ translateX: (1 - g.value) * from }, { translateY: (1 - g.value) * -90 - up.value * 7 }, { rotate: `${turn + (1 - g.value) * (from > 0 ? 70 : -70)}deg` }, { scale: 0.5 + 0.5 * g.value + 0.12 * up.value }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: x * scale - s / 2, top: y * scale - s / 2, width: s, height: s }, st]}>
      {/* A touch counts in the middle of the flower, so close ones do not take each other's. */}
      <Pressable accessibilityRole="button" accessibilityLabel={stem.says} onPress={onPress} style={{ flex: 1, margin: -2 }}>
        <Svg pointerEvents="none" width={s + 4} height={s + 4} viewBox="-52 -52 104 104">
          <Head kind={stem.kind} id={`bs${stem.page}`} />
        </Svg>
      </Pressable>
    </Animated.View>
  );
}

export function Bouquet({ stems, height, still, t, gust, onSay }: { stems: Stem[]; height: number; still: boolean; t: SharedValue<number>; gust: SharedValue<number>; onSay: (says: string) => void }) {
  const scale = height / BOX.h;
  const [on, setOn] = useState<PageKey | null>(null);
  const list = ordered(stems);
  const tied = FIRST + list.length * EACH;
  const g = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    g.value = withDelay(tied, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }));
    /* A light touch as each one lands, and a firm one as it is tied. */
    const ids = list.map((_, k) => setTimeout(haptics.select, FIRST + k * EACH + 420));
    ids.push(setTimeout(haptics.hold, tied + 300));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- gathered once, as the page comes
  }, []);
  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${still ? 0 : Math.sin(t.value * 0.8) * 1.3 + gust.value * 7}deg` }] }));
  const wrap = useAnimatedStyle(() => ({ opacity: g.value, transform: [{ translateY: (1 - g.value) * 14 }, { scale: 0.94 + 0.06 * g.value }] }));
  const view = `0 0 ${BOX.w} ${BOX.h}`;
  return (
    <Animated.View style={[{ width: BOX.w * scale, height, transformOrigin: "50% 80%" }, sway]}>
      <Svg pointerEvents="none" width={BOX.w * scale} height={height} viewBox={view} style={StyleSheet.absoluteFill}>
        <Behind stems={stems} />
      </Svg>
      {list.map((s, k) => (
        <Placed
          key={s.page}
          stem={s}
          k={k}
          scale={scale}
          still={still}
          on={on === s.page}
          onPress={() => {
            haptics.select();
            setOn(s.page);
            onSay(s.says);
          }}
        />
      ))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transformOrigin: "50% 78%" }, wrap]}>
        <Svg width={BOX.w * scale} height={height} viewBox={view}>
          <Front />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
