import { memo, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { ScrollView, View, type TextStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { Text } from "@/components/Text";
import { useWordState } from "@/quran/mushafAlong";
import { plain, runs, type MushafRow, type MushafWord } from "@/quran/mushafPage";
import { refOf } from "@/quran/text";
import { FONTS } from "@/theme/typography";

/*
  The mushaf page with its words resized (owner, 27 Dec). The page's own
  pinch enlarges it like a photograph; here the letters themselves grow and
  the lines wrap again to the width of the screen, so nothing is off to the
  side. The magnifying glass on the page turns it on and off.

  The words are one paragraph. Each is given the size outright: the app's Text
  gives every text a size of its own, so none is taken from the paragraph.
*/

/* Times the printed size: from the print's own to where a long word still fits a phone. */
export const ZOOM = { least: 1, most: 3.2, first: 1.5 };
export const zoomTo = (z: number) => Math.min(ZOOM.most, Math.max(ZOOM.least, z));

type WordLook = (word: MushafWord, state: ReturnType<typeof useWordState>) => TextStyle | null;
type Colors = { ink: string; tajweed: Record<string, string> | null };

const Flowing = memo(function Flowing({ word, px, colors, lookFor, endColor, onHold, onRule }: { word: MushafWord; px: number; colors: Colors; lookFor: WordLook; endColor?: string; onHold: (ayah: number) => void; onRule?: (word: MushafWord, run: number | null) => void }) {
  const { surah, ayah } = refOf(word.ayah);
  const state = useWordState(word.ayah, `${surah}:${ayah}`, word.end ? 0 : word.n);
  const along = lookFor(word, state);
  const sized = sizeOf(px);
  const coloured = colors.tajweed && !word.end && !along ? colors.tajweed : null;
  const ask = coloured && word.text.includes("{") ? onRule : undefined;
  return (
    <Text selectable={false} allowFontScaling={false} suppressHighlighting onLongPress={() => onHold(word.ayah)} onPress={ask ? () => ask(word, null) : undefined} style={[sized, { color: endColor ?? colors.ink }, along]}>
      {coloured
        ? runs(word.text).map((r, i) =>
            r.rule ? (
              <Text key={i} selectable={false} allowFontScaling={false} suppressHighlighting onPress={ask ? () => ask(word, i) : undefined} onLongPress={() => onHold(word.ayah)} style={[sized, { color: coloured[r.rule] }]}>
                {r.text}
              </Text>
            ) : (
              r.text
            ),
          )
        : plain(word.text)}
    </Text>
  );
});
const sizeOf = (px: number): TextStyle => ({ fontFamily: FONTS.mushaf, fontSize: px, lineHeight: Math.round(px * 2.4) });

export type Block = { kind: "text"; words: MushafWord[]; centred: boolean } | { kind: "title" | "basmala"; surah: number };

/* The printed rows as paragraphs: the lines between two titles run on. */
export function blocksOf(rows: readonly MushafRow[]): Block[] {
  const out: Block[] = [];
  for (const r of rows) {
    if (r.kind === "blank") continue;
    if (r.kind !== "line") {
      out.push({ kind: r.kind, surah: r.surah });
      continue;
    }
    const last = out[out.length - 1];
    if (last?.kind === "text") {
      last.words.push(...r.words);
      last.centred = last.centred && r.centred;
    } else out.push({ kind: "text", words: [...r.words], centred: r.centred });
  }
  return out;
}

/* `full`: lines stretched to both edges, as printed. With only a few words on a line that leaves holes. */
export function FlowingWords({ words, centred, full, px, ...rest }: { words: MushafWord[]; centred: boolean; full: boolean; px: number; colors: Colors; lookFor: WordLook; markColor: (ayah: number) => string; onHold: (ayah: number) => void; onRule?: (word: MushafWord, run: number | null) => void }) {
  const { colors, lookFor, markColor, onHold, onRule } = rest;
  /* An ayah's number stays with its last word. */
  const inside = useMemo(
    () =>
      words.flatMap((w, i) => [
        i === 0 ? null : w.end ? "\u00a0" : " ",
        <Flowing key={i} word={w} px={px} colors={colors} lookFor={lookFor} endColor={w.end ? markColor(w.ayah) : undefined} onHold={onHold} onRule={onRule} />,
      ]),
    [words, px, colors, lookFor, markColor, onHold, onRule],
  );
  return (
    <Text selectable={false} allowFontScaling={false} style={{ ...sizeOf(px), color: colors.ink, writingDirection: "rtl", textAlign: centred ? "center" : full ? "justify" : "right", paddingVertical: Math.round(px * 0.3) }}>
      {inside}
    </Text>
  );
}

type Frame = { width: number; height: number; top: number; bottom: number };

/*
  The page that is pinched. While two fingers are down nothing scrolls, and
  the words under them stay under them as the page grows longer. `z` is the
  size kept between pages; this page's own follows the fingers.
*/
export function ZoomPage({ page, frame, width, z, onSize, onPinching, children }: { page: number; frame: Frame; width: number; z: number; onSize: (z: number) => void; onPinching: (on: boolean) => void; children: (z: number) => ReactNode }) {
  const [live, setLive] = useState<number | null>(null);
  const now = live ?? z;
  const scroll = useRef<ScrollView>(null);
  const at = useRef({ y: 0, tall: 0, from: z, z, held: null as { share: number; y: number } | null });
  at.current.z = now;
  const start = useCallback(
    (y: number) => {
      const a = at.current;
      a.from = a.z;
      a.held = a.tall > 0 ? { share: (a.y + y) / a.tall, y } : null;
      setLive(a.z);
      onPinching(true);
    },
    [onPinching],
  );
  /* In steps of a twentieth: finer than the eye, and far fewer layouts. */
  const move = useCallback((scale: number) => setLive(zoomTo(Math.round(at.current.from * scale * 20) / 20)), []);
  const end = useCallback(() => {
    onSize(at.current.z);
    setLive(null);
    onPinching(false);
    /* The last size is still being laid out. */
    setTimeout(() => {
      at.current.held = null;
    }, 300);
  }, [onSize, onPinching]);
  const gesture = useMemo(
    () =>
      Gesture.Simultaneous(
        Gesture.Pinch()
          .runOnJS(true)
          .onStart((e) => start(e.focalY))
          .onUpdate((e) => move(e.scale))
          .onEnd(end),
        Gesture.Native(),
      ),
    [start, move, end],
  );
  return (
    <GestureDetector gesture={gesture}>
      <ScrollView
        ref={scroll}
        testID={`mushaf-zoom-${page}`}
        accessibilityLabel={`Page ${page}, larger words`}
        style={{ width: frame.width, height: frame.height }}
        contentContainerStyle={{ minHeight: frame.height, paddingTop: frame.top, paddingBottom: frame.bottom, alignItems: "center", justifyContent: "center" }}
        scrollEnabled={live === null}
        contentInsetAdjustmentBehavior="never"
        scrollsToTop={false}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(e) => {
          at.current.y = e.nativeEvent.contentOffset.y;
        }}
        onContentSizeChange={(_, tall) => {
          const a = at.current;
          a.tall = tall;
          if (a.held && tall > 0) {
            a.y = Math.min(Math.max(0, tall - frame.height), Math.max(0, a.held.share * tall - a.held.y));
            scroll.current?.scrollTo({ y: a.y, animated: false });
          }
        }}
      >
        <View style={{ width }}>{children(now)}</View>
      </ScrollView>
    </GestureDetector>
  );
}
