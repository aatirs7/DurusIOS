import { PixelRatio, Platform, StyleSheet, type StyleProp, type TextStyle } from "react-native";

import { FONTS, QURAN_FONTS } from "@/theme/typography";

/*
  Android cuts text off at the edge of its box; iOS lets it hang over. Amiri
  Quran sits low in its line (1.815 em above the line it stands on, 0.634 em
  below), so with the line heights used here the tail of a last meem, the
  kasras under it and the top of a pause sign were sliced off. This gives the
  box room above and below and takes the same back from its margins, so
  nothing on the page moves. Android only: null everywhere else.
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

/*
  Whole pixels only. React Native rounds a text's padding down and its box up,
  and when the two are a pixel apart Android cuts at the padding after all, as
  if there were no room. The sliver keeps the rounding down from losing one.
*/
const SLIVER = 0.00002;
const whole = (dp: number) => (Math.ceil(dp * PixelRatio.get() - 0.001) + SLIVER) / PixelRatio.get();

const first = (...v: unknown[]) => v.find((x) => x !== undefined && x !== null) ?? 0;

export function quranRoom(style: StyleProp<TextStyle>): TextStyle | null {
  if (Platform.OS !== "android") return null;
  const s = StyleSheet.flatten(style);
  const f = s?.fontFamily ? FACES[s.fontFamily] : undefined;
  if (!f || !s.fontSize || !s.lineHeight || s.height !== undefined) return null;
  const spare = (s.lineHeight - (f.above + f.below) * s.fontSize) / 2;
  /* Larger Text can grow the letters by up to 1.3. */
  const room = (need: number, own: number) => Math.max(0, Math.ceil(((need - own) * s.fontSize! - spare) * 1.3));
  const up = room(f.top, f.above);
  const down = room(f.foot, f.below);
  if (!up && !down) return null;
  const v = [
    first(s.paddingTop, s.paddingVertical, s.padding),
    first(s.paddingBottom, s.paddingVertical, s.padding),
    first(s.marginTop, s.marginVertical, s.margin),
    first(s.marginBottom, s.marginVertical, s.margin),
  ];
  if (!v.every((x): x is number => typeof x === "number")) return null;
  const top = whole(v[0] + up);
  const foot = whole(v[1] + down);
  return { paddingTop: top, paddingBottom: foot, marginTop: v[2] + v[0] - top, marginBottom: v[3] + v[1] - foot };
}
