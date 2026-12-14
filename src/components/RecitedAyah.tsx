import { Fragment } from "react";
import type { TextStyle } from "react-native";

import { Text } from "@/components/Text";
import type { Mark } from "@/recite/useRecite";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  One ayah drawn word by word as it is recited: the word being said in
  lapis, words marked to check in clay, softly lit and underlined (a tajweed
  note: dotted, in saffron, so a memorization slip and a pronunciation note
  read apart). A marked word always shows, even hidden. For practice from
  memory, words not yet said kept fully hidden (the word itself, in clear
  ink, so it holds its place and appears right there when said; the owner,
  14 Dec 2026: a faint ghost could still be read).

  `words` is the ayah as the reader shows it, split on spaces; word numbers
  are 1-based and match Tilawa's.
*/

export function RecitedAyah({
  words,
  style,
  hide = false,
  heard = 0,
  current = null,
  marks = [],
}: {
  words: string[];
  style: TextStyle;
  /* Hide words not yet said. */
  hide?: boolean;
  /* Words said so far in this ayah (999 when it was said through). */
  heard?: number;
  /* The word being said now, if in this ayah. */
  current?: number | null;
  /* Marks in this ayah. */
  marks?: Mark[];
}) {
  const theme = useTheme();
  /* A memorization mark wins over a tajweed note on the same word. */
  const markAt = new Map<number, Mark>();
  for (const m of marks) if (!markAt.has(m.at.word) || markAt.get(m.at.word)!.kind === "tajweed") markAt.set(m.at.word, m);
  return (
    <Text selectable={false} style={style}>
      {words.map((w, i) => {
        const n = i + 1;
        const mark = markAt.get(n);
        const hidden = hide && n > heard && !mark;
        /* Strong enough to see at a glance in light and dark (the owner, 13 Dec 2026):
           the word being said sits on a lapis wash, a word to check on a clay one. */
        const look: TextStyle | undefined = hidden
          ? /* Not there at all until you say it; the space it takes stays, so nothing moves when it appears. */
            { color: "transparent" }
          : mark?.kind === "tajweed"
            ? { color: theme.colors.saffron, textDecorationLine: "underline", textDecorationStyle: "dotted", textDecorationColor: theme.colors.saffron }
            : mark
              ? /* A slip of memory: the word itself in clay, softly lit and underlined, never a box (the owner, 14 Dec 2026). */
                {
                  color: theme.colors.clay,
                  textDecorationLine: "underline",
                  textDecorationColor: theme.colors.clay,
                  textShadowColor: withAlpha(theme.colors.clay, theme.dark ? 0.6 : 0.4),
                  textShadowRadius: 8,
                  textShadowOffset: { width: 0, height: 0 },
                }
              : n === current
                ? { color: theme.colors.lapis, backgroundColor: withAlpha(theme.colors.lapis, theme.dark ? 0.38 : 0.18) }
                : undefined;
        return (
          <Fragment key={i}>
            {i > 0 ? " " : null}
            {look ? (
              <Text selectable={false} style={[style, look]}>
                {w}
              </Text>
            ) : (
              w
            )}
          </Fragment>
        );
      })}
    </Text>
  );
}

/* A mark in plain words, for the summary. */
export function markLine(m: Mark): string {
  const where = `${m.at.surah}:${m.at.ayah}`;
  switch (m.kind) {
    case "skipped":
      return `${where}: a passage may have been skipped`;
    case "missed":
      return `${where}, word ${m.at.word}: a word may have been left out`;
    case "added":
      return `${where}, word ${m.at.word}: a word may have been added`;
    case "tajweed":
      return `${where}, word ${m.at.word}: ${m.note ?? "check the tajweed"}`;
    default:
      return `${where}, word ${m.at.word}: check this word`;
  }
}
