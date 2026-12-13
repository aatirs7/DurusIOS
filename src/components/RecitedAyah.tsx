import { Fragment } from "react";
import type { TextStyle } from "react-native";

import { Text } from "@/components/Text";
import type { Mark } from "@/recite/useRecite";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  One ayah drawn word by word as it is recited: the word being said in
  lapis, words marked to check underlined in clay (a tajweed note: dotted,
  in saffron, so a memorization slip and a pronunciation note read apart), and, for practice from
  memory, words not yet said kept hidden as soft blanks the size of the word
  (the word itself, in transparent ink), revealed as they are said.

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
          ? /* A faint line where the word will appear, not a grey block (the owner, 13 Dec 2026). */
            { color: "transparent", textDecorationLine: "underline", textDecorationStyle: "solid", textDecorationColor: withAlpha(theme.colors.inkFaint, 0.55) }
          : mark?.kind === "tajweed"
            ? { backgroundColor: withAlpha(theme.colors.saffron, theme.dark ? 0.3 : 0.2), textDecorationLine: "underline", textDecorationStyle: "dotted", textDecorationColor: theme.colors.saffron }
            : mark
              ? { color: theme.colors.clay, backgroundColor: withAlpha(theme.colors.clay, theme.dark ? 0.28 : 0.16), textDecorationLine: "underline", textDecorationColor: theme.colors.clay }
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
