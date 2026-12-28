import { Platform, StyleSheet, type StyleProp, type TextStyle } from "react-native";

import { FONTS } from "@/theme/typography";

/*
  Android cuts text off at the edge of its box; iOS lets it hang over. Amiri
  Quran sits low in its line (1.815 em above the line it stands on, 0.634 em
  below), so with the line heights used here the tail of a last meem, and the
  dots and kasras under it, were sliced off. This gives the box room below and
  takes the same back from its margin, so nothing on the page moves.
  Android only: null everywhere else, and for every other face.
*/
const ABOVE = 1.815;
const BELOW = 0.634;
/* What the lowest marks need under the line, in em. */
const NEEDED = 0.85;

const first = (...v: unknown[]) => v.find((x) => x !== undefined && x !== null) ?? 0;

export function quranRoom(style: StyleProp<TextStyle>): TextStyle | null {
  if (Platform.OS !== "android") return null;
  const s = StyleSheet.flatten(style);
  if (!s || s.fontFamily !== FONTS.quran || !s.fontSize || !s.lineHeight || s.height !== undefined) return null;
  const has = BELOW * s.fontSize + (s.lineHeight - (ABOVE + BELOW) * s.fontSize) / 2;
  /* Larger Text can grow the letters by up to 1.3. */
  const room = Math.ceil((NEEDED * s.fontSize - has) * 1.3);
  if (room <= 0) return null;
  const pad = first(s.paddingBottom, s.paddingVertical, s.padding);
  const margin = first(s.marginBottom, s.marginVertical, s.margin);
  if (typeof pad !== "number" || typeof margin !== "number") return null;
  return { paddingBottom: pad + room, marginBottom: margin - room };
}
