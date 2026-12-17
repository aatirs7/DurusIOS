import { Fragment, useEffect, useRef, useState } from "react";
import { StyleSheet, type TextStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { Text } from "@/components/Text";
import type { Mark } from "@/recite/useRecite";
import { heardLook } from "@/theme/heardLook";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

/*
  One ayah drawn word by word as it is recited: the word being said lit
  (src/theme/heardLook.ts), words marked to check in clay, softly lit and underlined (a tajweed
  note, such as a vowel to check: in saffron and nothing more, so it reads
  apart from a slip of memory). A marked word always shows, even hidden. For practice from
  memory, words not yet said kept fully hidden (the word itself, in clear
  ink, so it holds its place and appears right there when said; the owner,
  14 Dec 2026: a faint ghost could still be read).

  The word being said glows (the owner, 14 Dec 2026: no square highlight),
  with a soft halo, which brightens on the new word as it
  fades from the last, over a fifth of a second. Words inside one line of
  text cannot each run on the UI thread, so the step is a short JS tween of
  this one ayah; under Reduce Motion the glow simply moves.

  `words` is the ayah as the reader shows it, split on spaces; word numbers
  are 1-based and match Tilawa's.
*/

const GLOW_MS = 220;

export function RecitedAyah({
  words,
  style,
  hide = false,
  heard = 0,
  current = null,
  marks = [],
  blanks = [],
  holdUnsettled = false,
  dark,
}: {
  words: string[];
  style: TextStyle;
  /* Whether the page it is on is dark, when that is not the app's own (the reader's tones). */
  dark?: boolean;
  /* Hide words not yet said. */
  hide?: boolean;
  /* Words said so far in this ayah (999 when it was said through). */
  heard?: number;
  /* The word being said now, if in this ayah. */
  current?: number | null;
  /* Marks in this ayah. */
  marks?: Mark[];
  /* Words to show as a red blank: still hidden, lit in clay (the memorization test: the word you should be on, when you went off track). */
  blanks?: number[];
  /* The memorization test (owner, 15 Dec): a slip not yet settled stays a red blank to try again; only a settled one shows the word, in clay. */
  holdUnsettled?: boolean;
}) {
  const theme = useTheme();
  const still = useReducedMotion();
  /* The glow's step from the last word to this one: 0 just moved, 1 settled. */
  const [step, setStep] = useState<{ from: number | null; t: number }>({ from: null, t: 1 });
  const last = useRef(current);
  useEffect(() => {
    const from = last.current;
    last.current = current;
    if (from === current) return;
    if (still) return setStep({ from: null, t: 1 });
    const t0 = Date.now();
    let id = 0;
    const tick = () => {
      const k = Math.min(1, (Date.now() - t0) / GLOW_MS);
      setStep({ from: k < 1 ? from : null, t: k });
      if (k < 1) id = requestAnimationFrame(tick);
    };
    setStep({ from, t: 0 });
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [current, still]);
  const ease = 1 - (1 - step.t) * (1 - step.t);
  const now = (strength: number) => heardLook(dark ?? theme.dark, strength);
  /* A memorization mark wins over a tajweed note on the same word. */
  const markAt = new Map<number, Mark>();
  for (const m of marks) if (!markAt.has(m.at.word) || markAt.get(m.at.word)!.kind === "tajweed") markAt.set(m.at.word, m);
  return (
    <Text selectable={false} style={style}>
      {words.map((w, i) => {
        const n = i + 1;
        const mark = markAt.get(n);
        const redBlank = hide && n > heard && (blanks.includes(n) || (holdUnsettled && !!mark && mark.kind !== "tajweed" && !mark.final));
        const hidden = hide && n > heard && (!mark || redBlank);
        /* Strong enough to see at a glance in light and dark (the owner, 13 Dec 2026). */
        const look: TextStyle | undefined = redBlank
          ? /* Still hidden, underlined in clay: a word to try again (owner, 15 Dec: no block). */
            { color: "transparent", textDecorationLine: "underline", textDecorationStyle: "solid", textDecorationColor: theme.colors.clay }
          : hidden
          ? /* Not there at all until you say it; the space it takes stays, so nothing moves when it appears. */
            { color: "transparent" }
          : mark?.kind === "tajweed"
            ? { color: theme.colors.saffron }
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
                ? now(ease)
                : n === step.from
                  ? /* The word just said, its glow fading out. */
                    { ...now(1 - ease), color: style.color }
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

/* On iOS the first letters set the height of the whole line: both parts have the Arabic's, or the tops are cut off (a friend's screenshot, 17 Dec). */
const NOTE_LINE = 40;
const s = StyleSheet.create({
  note: { textAlign: "center", lineHeight: NOTE_LINE },
  noteWord: { fontFamily: FONTS.quran, fontSize: 19, lineHeight: NOTE_LINE },
});

/* Under an ayah: each word whose vowel sounded wrong, with the one written and the one heard. A hint, so it says "heard as". */
export function VowelNotes({ marks, words }: { marks: Mark[]; words: string[] }) {
  const theme = useTheme();
  const seen = new Set<number>();
  const notes = marks.filter((m) => m.kind === "tajweed" && m.note && words[m.at.word - 1] && !seen.has(m.at.word) && seen.add(m.at.word));
  if (notes.length === 0) return null;
  return (
    <>
      {notes.map((m) => (
        <Text key={m.id} variant="label" color="saffron" style={s.note}>
          {/* English first, so the line reads left to right. */}
          {`${m.note![0].toUpperCase()}${m.note!.slice(1)}: `}
          <Text style={[s.noteWord, { color: theme.colors.saffron }]}>{words[m.at.word - 1]}</Text>
        </Text>
      ))}
    </>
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
