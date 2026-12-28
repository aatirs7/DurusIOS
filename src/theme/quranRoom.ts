import { PixelRatio, Platform, StyleSheet, type StyleProp, type TextStyle } from "react-native";

import { FONTS, QURAN_FONTS } from "@/theme/typography";

/*
  Both phones cut text off at the edge of its box. Amiri
  Quran sits low in its line (1.815 em above the line it stands on, 0.634 em
  below), so with the line heights used here the tail of a last meem, the
  kasras under it and the top of a pause sign were sliced off. This gives the
  box room above and below and takes the same back from its margins, so
  nothing on the page moves. Null on the web, which lets text hang over.

  The two share a tight line out differently. Android takes what is missing
  from both ends of the letters. iPhone stands them on the foot of the line and
  takes it all from the top, which cut the pause signs on an ayah's first line
  in half (seen at 13:28 on the owner's phone, 28 Dec).
*/
type Face = {
  /* The face's own measures, in em: they say where the letters land in the line. */
  above: number;
  below: number;
  /* What its highest and lowest marks need, in em. */
  top: number;
  foot: number;
};
const face = (above: number, below: number, top = above + 0.1, foot = below + 0.1): Face => ({ above, below, top, foot });

const FACES: Record<string, Face> = {
  [FONTS.quran]: face(1.815, 0.634, 2, 0.91),
  [FONTS.arabicRegular]: face(1.124, 0.634, 1.85, 0.91),
  [FONTS.mushaf]: face(1.172, 0.586),
  [QURAN_FONTS.indopak.family]: face(1.318, 0.72),
  [QURAN_FONTS.scheherazade.family]: face(1.343, 0.697),
  [QURAN_FONTS.naskh.family]: face(1.069, 0.634),
  [QURAN_FONTS.lateef.family]: face(0.946, 0.5),
};

/* Whole pixels, so that what is given and what is taken back are the same. */
const whole = (dp: number) => Math.ceil(dp * PixelRatio.get() - 0.001) / PixelRatio.get();

const first = (...v: unknown[]) => v.find((x) => x !== undefined && x !== null) ?? 0;

/*
  `foot` is the height of an empty last line the caller adds inside the text
  (src/components/QuranFoot.tsx). Padding below is not to be relied on: React
  Native rounds it down and the box up, and wherever the two land a pixel apart
  Android cuts at the padding after all. Above, padding is always kept.
  iPhone draws over its padding, so there it is padding on both sides.
  A text held to a number of lines has no line to spare, so it gets padding.
*/
export function quranRoom(style: StyleProp<TextStyle>, clamped = false): { style: TextStyle; foot: number } | null {
  const ios = Platform.OS === "ios";
  if (!ios && Platform.OS !== "android") return null;
  const s = StyleSheet.flatten(style);
  const f = s?.fontFamily ? FACES[s.fontFamily] : undefined;
  if (!f || !s.fontSize || !s.lineHeight || s.height !== undefined) return null;
  const spare = (s.lineHeight - (f.above + f.below) * s.fontSize) / 2;
  /* What the line leaves over at each end; less than nothing when it is tighter than the face. */
  const [over, under] = ios && spare < 0 ? [spare * 2, 0] : [spare, spare];
  /* Larger Text can grow the letters by up to 1.3. */
  const room = (need: number, own: number, left: number) => whole(Math.max(0, ((need - own) * s.fontSize! - left) * 1.3));
  const up = room(f.top, f.above, over);
  const down = room(f.foot, f.below, under);
  if (!up && !down) return null;
  const v = [
    first(s.paddingTop, s.paddingVertical, s.padding),
    first(s.paddingBottom, s.paddingVertical, s.padding),
    first(s.marginTop, s.marginVertical, s.margin),
    first(s.marginBottom, s.marginVertical, s.margin),
  ];
  if (!v.every((x): x is number => typeof x === "number")) return null;
  const padded = clamped || ios;
  return {
    style: { paddingTop: v[0] + up, marginTop: v[2] - up, marginBottom: v[3] - down, ...(padded ? { paddingBottom: v[1] + down } : null) },
    foot: padded ? 0 : down,
  };
}
