import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Picture } from "@/components/Picture";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { count as tally } from "@/lib/usage";
import { ayahForDisplay, globalIndex, surahForDisplay } from "@/quran/text";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

import { DAYS, type Figures } from "./figures";
import { factOf, plainNumber } from "./say";
import { useWrapped } from "./store";

/*
  What the newer versions of the wrapped share (owner, 30 Dec: a few
  directions to pick from): the way through the pages, the words' sizes, and
  the ending. How each one looks is in its own file.
*/
export type StoryProps = { f: Figures; onDone: () => void; onRead: (surah: number, ayah: number) => void };
export type Ink = { ink: string; soft: string };

export function useStory(n: number) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const [page, setPage] = useState(0);
  const go = (d: number) => {
    const next = page + d;
    if (next < 0 || next >= n) return;
    haptics.select();
    setPage(next);
  };
  return { w, h, insets, still, page, go, last: page === n - 1, inner: Math.min(w - space(3) * 2, 460), small: h < 700 };
}

/* The bars on top, the way back and out, the page between, and what stands at the foot. */
export function Frame({ page, n, ink, insets, onBack, onDone, foot, children }: { page: number; n: number; ink: string; insets: { top: number; bottom: number }; onBack: () => void; onDone: () => void; foot: ReactNode; children: ReactNode }) {
  return (
    <View pointerEvents="box-none" style={{ flex: 1 }}>
      <View pointerEvents="box-none" style={{ paddingTop: insets.top + space(1), paddingHorizontal: space(2.5), gap: space(1.5), zIndex: 2 }}>
        <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: n, now: page + 1 }} style={{ flexDirection: "row", gap: 4 }}>
          {Array.from({ length: n }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: ink, opacity: i <= page ? 0.95 : 0.3 }} />
          ))}
        </View>
        <View pointerEvents="box-none" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 32 }}>
          {page > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={12}>
              <Mark d="M15 5l-7 7 7 7" color={ink} />
            </Pressable>
          ) : (
            <View />
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onDone} hitSlop={12}>
            <Mark d="M6 6l12 12M18 6L6 18" color={ink} />
          </Pressable>
        </View>
      </View>
      <View pointerEvents="box-none" style={{ flex: 1 }}>
        {children}
      </View>
      <View pointerEvents="box-none" style={{ alignItems: "center", paddingBottom: insets.bottom + space(1.5), paddingHorizontal: space(2.5), gap: space(1.5) }}>
        {foot}
      </View>
    </View>
  );
}

function Mark({ d, color }: { d: string; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function Pill({ label, onPress, bg, ink, selected }: { label: string; onPress: () => void; bg: string; ink: string; selected?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      hitSlop={6}
      style={{ borderRadius: 24, minHeight: 48, paddingHorizontal: space(3), alignItems: "center", justifyContent: "center", backgroundColor: bg }}
    >
      <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 17, color: ink, textAlign: "center" }}>{label}</Text>
    </Pressable>
  );
}

export function Big({ children, ink, size = 32 }: { children: ReactNode; ink: Ink; size?: number }) {
  return <Text style={{ fontFamily: FONTS.uiMedium, fontSize: size, lineHeight: Math.round(size * 1.14), color: ink.ink, textAlign: "center" }}>{children}</Text>;
}
export function Line({ children, ink }: { children: ReactNode; ink: Ink }) {
  return <Text style={{ fontSize: 18, lineHeight: 26, color: ink.soft, textAlign: "center" }}>{children}</Text>;
}
/* Comes in once the first thing on the page has been read. */
export function Later({ children, ms, still }: { children: ReactNode; ms: number; still: boolean }) {
  return (
    <Animated.View entering={still ? undefined : FadeIn.delay(ms).duration(600)} style={{ alignItems: "center", gap: space(1.5), alignSelf: "stretch" }}>
      {children}
    </Animated.View>
  );
}

/* As large as the width takes, by the number's length: adjustsFontSizeToFit shrinks to nothing in a centred box on iPhone. */
export const giant = (text: string, w: number, max: number) => Math.min(max, Math.floor(w / (Math.max(2, text.length) * 0.7)));
export function Giant({ text, ink, w, max, label }: { text: string; ink: string; w: number; max: number; label?: string }) {
  const size = giant(text, w, max);
  return (
    <Text allowFontScaling={false} numberOfLines={1} accessibilityLabel={label} style={{ fontFamily: FONTS.uiMedium, fontSize: size, lineHeight: Math.round(size * 1.08), color: ink, textAlign: "center", fontVariant: ["tabular-nums"], alignSelf: "stretch" }}>
      {text}
    </Text>
  );
}

/* Quran text, verbatim, in its own node. */
/* Every line of Arabic takes the whole row: as narrow as its words, Android cuts the last one off. */
export function Ayah({ at, ink, size = 26 }: { at: readonly [number, number]; ink: string; size?: number }) {
  return (
    <Text selectable={false} style={{ alignSelf: "stretch", fontFamily: FONTS.quran, fontSize: size, lineHeight: Math.round(size * 2.1), color: ink, textAlign: "center", writingDirection: "rtl" }}>
      {ayahForDisplay(globalIndex(at[0], at[1]))}
    </Text>
  );
}
export function Kawthar({ ink, small }: { ink: string; small: boolean }) {
  const x = surahForDisplay(108);
  return (
    <View style={{ alignSelf: "stretch" }}>
      {[x.basmala, ...x.ayahs].map((a, k) =>
        a ? (
          <Text key={k} selectable={false} style={{ fontFamily: FONTS.quran, fontSize: k === 0 ? 20 : small ? 25 : 29, lineHeight: k === 0 ? 42 : small ? 50 : 60, color: ink, textAlign: "center", writingDirection: "rtl" }}>
            {a}
          </Text>
        ) : null,
      )}
    </View>
  );
}
export function Word({ children, size, color }: { children: string; size: number; color: string }) {
  return (
    <Text selectable={false} style={{ fontFamily: FONTS.quran, fontSize: size, lineHeight: Math.round(size * 2.1), color, writingDirection: "rtl", textAlign: "center" }}>
      {children}
    </Text>
  );
}

/* From one up to `to`, quickly and then slower. Whole at once without motion. */
export function useCountUp(to: number, still: boolean, wait = 350, ms = 1100): number {
  const [n, setN] = useState(still ? to : Math.min(1, to));
  useEffect(() => {
    if (still) return;
    const t0 = Date.now() + wait;
    const id = setInterval(() => {
      const t = Math.min(1, Math.max(0, (Date.now() - t0) / ms));
      setN(Math.max(1, Math.round(to * (1 - Math.pow(1 - t, 3)))));
      if (t >= 1) clearInterval(id);
    }, 33);
    return () => clearInterval(id);
  }, [to, still, wait, ms]);
  return n;
}

export const WISHES = ["Reading", "Memorizing", "Arabic words", "Listening", "Just showing up"];
export const wish = (x: string) => {
  const { wishes } = useWrapped.getState();
  haptics.select();
  useWrapped.setState({ wishes: wishes.includes(x) ? wishes.filter((y) => y !== x) : WISHES.filter((y) => y === x || wishes.includes(y)) });
};
const list = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);
export const END_TITLE = `And that was only the first ${DAYS} days`;
export function endLine(wishes: string[]): string {
  if (wishes.length === 0) return "2027 is our first whole year together. We can't wait to see what it holds, in sha Allah.";
  if (wishes.length === 1 && wishes[0] === "Just showing up") return "2027 is our first whole year. Just show up, however small.";
  return `2027 is our first whole year. More ${list(wishes.map((x) => (x === "Arabic words" ? x : x.toLowerCase())))}, in sha Allah.`;
}

/* What may go on the picture: reading and learning, never prayers or other worship. */
export function pictureLines(f: Figures): string[] {
  return (["time", "ayahs", "words", "heart"] as const).flatMap((k) => {
    const x = factOf(k, f);
    return x ? [`${plainNumber(x.count)} ${k === "words" ? "words of the Quran I know" : x.unit}`] : [];
  });
}

/* Share and Done, and the picture itself: 360 by 640, `art` behind the words. */
export function Ending({ f, ink, bg, on, onDone, art, ground, words, title, name }: { f: Figures; ink: string; bg: string; on: { bg: string; ink: string }; onDone: () => void; art: ReactNode; ground: string; words: string; /* On the picture, in place of "My first days". */ title?: string; name: string }) {
  const [numbers, setNumbers] = useState(false);
  const [sharing, setSharing] = useState(false);
  const lines = pictureLines(f);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  return (
    <>
      {lines.length > 0 ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.25) }}>
          <Text variant="label" style={{ color: ink }}>
            Put my reading numbers on the picture
          </Text>
          <Switch accessibilityLabel="Put my reading numbers on the picture" value={numbers} onValueChange={setNumbers} />
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: space(1.25), justifyContent: "center" }}>
        <Pill label={sharing ? "Making it" : "Share"} bg={bg} ink={ink} onPress={() => setSharing(true)} />
        <Pill label="Done" bg={on.bg} ink={on.ink} onPress={onDone} />
      </View>
      {sharing ? (
        <Picture
          width={360}
          height={640}
          ground={ground}
          name={name}
          art={art}
          onDone={(ok) => {
            if (alive.current) setSharing(false);
            if (ok) tally("wrapped:shared");
          }}
        >
          <PictureWords lines={numbers ? lines : []} color={words} title={title} />
        </Picture>
      ) : null}
    </>
  );
}

export function PictureWords({ lines, color, title = "My first days\nwith Durus" }: { lines: string[]; color: string; title?: string }) {
  return (
    <View style={{ alignItems: "center", paddingTop: 52, paddingHorizontal: 28, gap: 10 }}>
      <Text allowFontScaling={false} style={{ fontFamily: FONTS.uiMedium, fontSize: 34, lineHeight: 40, color, textAlign: "center" }}>
        {title}
      </Text>
      {(lines.length > 0 ? lines : ["Here from the very beginning"]).map((x) => (
        <Text key={x} allowFontScaling={false} style={{ fontSize: 17, lineHeight: 23, color, textAlign: "center" }}>
          {x}
        </Text>
      ))}
      <Text allowFontScaling={false} style={{ fontSize: 14, lineHeight: 20, color, textAlign: "center", paddingTop: 2 }}>
        December 2026
      </Text>
    </View>
  );
}
