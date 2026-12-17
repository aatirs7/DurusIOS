import { Fragment, useMemo, useRef } from "react";
import { Pressable, ScrollView, View, type TextStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useRecitedWord } from "@/lib/recitation";
import { englishWords, followOf, litFor } from "@/quran/follow";
import type { QfAyah, TranslationPart } from "@/quran/qf";
import { FONTS } from "@/theme/typography";
import { MARGIN, space } from "@/theme/layout";

/*
  The layers Quran Foundation content adds to an ayah: a translation under it
  (with footnote marks you can tap), and the reading or meaning under each word.

  Text is rendered as delivered: never machine translated, never edited.
*/

type Colors = { ink: string; soft: string; rule: string; accent: string };

export function TranslationLine(p: LineProps & { heard?: Heard | null }) {
  if (!p.ayah.translation) return null;
  return p.heard ? <HeardTranslation {...p} heard={p.heard} /> : <Line {...p} />;
}

/* Being recited: whose words to light, how, and (the basmala) which ayah's recitation to follow when not its own. */
type Heard = { translationId: number; lit: TextStyle; at?: [surah: number, ayah: number] };
type LineProps = { ayah: QfAyah; colors: Colors; onFootnote: (note: FootnoteRef) => void; centred?: boolean };

/* The line while its ayah is recited: the English of the word being said is lit with it (src/quran/follow.ts). Only this line is drawn again at each word. */
function HeardTranslation({ heard, ...p }: LineProps & { heard: Heard }) {
  const [surah, n] = p.ayah.key.split(":").map(Number);
  const said = useRecitedWord(...(heard.at ?? ([surah, n] as [number, number])));
  const follow = useMemo(
    () => followOf(heard.translationId, surah, n, (p.ayah.translation ?? []).reduce((k, x) => k + ("text" in x ? englishWords(x.text).length : 0), 0)),
    [heard.translationId, surah, n, p.ayah.translation],
  );
  const on = follow && said ? litFor(follow, said) : 0;
  return <Line {...p} lit={on ? { style: heard.lit, is: (i) => follow![i] === on } : undefined} />;
}

function Line({ ayah, colors, onFootnote, centred, lit }: LineProps & { lit?: { style: TextStyle; is: (word: number) => boolean } }) {
  if (!ayah.translation) return null;
  /* English words counted across the pieces, as follow.ts counts them. */
  let word = 0;
  const said = (text: string) => {
    const first = word;
    word += englishWords(text).length;
    if (!lit) return text;
    const runs: { text: string; on: boolean }[] = [];
    let i = first;
    for (const bit of text.match(/\s+|\S+/g) ?? []) {
      const space = !bit.trim();
      const on = space ? i > first && lit.is(i - 1) && i < word && lit.is(i) : lit.is(i++);
      const last = runs[runs.length - 1];
      if (last?.on === on) last.text += bit;
      else runs.push({ text: bit, on });
    }
    return runs.map((r, k) =>
      r.on ? (
        <Text key={k} testID="heard-english" style={lit.style}>
          {r.text}
        </Text>
      ) : (
        <Fragment key={k}>{r.text}</Fragment>
      ),
    );
  };
  return (
    <Text style={{ color: colors.ink, fontSize: 16, lineHeight: 25, paddingTop: space(1), textAlign: centred ? "center" : undefined }}>
      {footnoted(ayah.translation).map((p, i) =>
        "note" in p ? (
          <Text
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Footnote ${p.mark}`}
            suppressHighlighting
            onPress={() => onFootnote({ id: p.note, mark: p.mark, key: ayah.key })}
            style={{ color: colors.accent }}
          >
            {said(p.text)}
            <Text style={{ color: colors.accent, fontFamily: FONTS.uiMedium }}>{superscript(p.mark)}</Text>
          </Text>
        ) : (
          <Text key={i} style={{ color: colors.ink }}>
            {said(p.text)}
          </Text>
        ),
      )}
    </Text>
  );
}

/*
  A footnote's number sits raised against the word it belongs to, and the word
  itself is the button (owner, 17 Dec: a loose number broke up the sentence
  and was too small to tap), in the accent colour and nothing more (owner,
  17 Dec: no dotted line). The word is at least five letters of text, so
  "We" takes the word before it along. The words are never changed.
*/
type Noted = { text: string } | { text: string; note: number; mark: string };
export function footnoted(parts: TranslationPart[]): Noted[] {
  const out: Noted[] = [];
  for (const p of parts) {
    if ("text" in p) {
      out.push({ text: p.text });
      continue;
    }
    const before = out[out.length - 1];
    let word = "";
    if (before && !("note" in before)) {
      word = before.text.match(/\S+\s*$/)?.[0] ?? "";
      if (word.replace(/[^\p{L}]/gu, "").length < 5) word = before.text.match(/\S+\s+\S+\s*$/)?.[0] ?? word;
      before.text = before.text.slice(0, before.text.length - word.length);
      if (!before.text) out.pop();
    }
    out.push({ text: word.trimEnd(), note: p.footnote, mark: p.mark });
    const gap = word.slice(word.trimEnd().length);
    if (gap) out.push({ text: gap });
  }
  return out;
}
const RAISED = "\u2070\u00B9\u00B2\u00B3\u2074\u2075\u2076\u2077\u2078\u2079";
export const superscript = (mark: string) => mark.replace(/\d/g, (d) => RAISED[Number(d)]);

/*
  The ayah as a row of words, each with its reading or its meaning under it
  (owner, 17 Dec: transliteration is always word by word). The Arabic is the
  page's own, word for word; in the four ayahs where Quran Foundation counts
  the words differently, it is theirs. `heard`: this ayah is being recited,
  and the word being said is lit (the whole ayah when there are no word times).
*/
export function WordGrid({
  ayah,
  arabic,
  under,
  quran,
  soft,
  centred,
  heard,
  lit,
  known,
}: {
  ayah: QfAyah;
  arabic: string;
  under: "translit" | "meaning";
  quran: TextStyle;
  soft: string;
  centred: boolean;
  heard: boolean;
  lit: TextStyle;
  known?: (i: number) => TextStyle | null;
}) {
  const [surah, n] = ayah.key.split(":").map(Number);
  const said = useRecitedWord(surah, n);
  const own = arabic.split(" ");
  const same = own.length === ayah.words.length;
  return (
    <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: centred ? "center" : "flex-start", columnGap: space(1.75), rowGap: space(1) }}>
      {ayah.words.map((w, i) => (
        <View key={w.position} style={{ alignItems: "center", maxWidth: 150 }}>
          <Text selectable={false} testID={heard && said === w.position ? "heard-word" : undefined} style={[quran, { textAlign: "center" }, same && known?.(i), heard && (said === undefined || said === w.position) && lit]}>
            {same ? own[i] : w.text}
          </Text>
          {/* What the word being recited means (or how it reads) lights with it (owner, 17 Dec). */}
          <Text selectable={false} style={{ color: heard && said === w.position ? lit.color : soft, fontSize: 13, lineHeight: 18, textAlign: "center" }}>
            {(under === "translit" ? w.translit : w.meaning) ?? " "}
          </Text>
        </View>
      ))}
    </View>
  );
}

/*
  A footnote, on its own sheet (the owner, 14 Dec 2026: the boxed card over
  the page was hard to read). The page dims behind it; tap outside, swipe the
  top down, or tap the cross to close. The header says which footnote and
  which ayah; the note itself is set for reading, at body size with room
  between lines, and scrolls when it is long.

  The words are Quran Foundation's, as delivered. They are only split into
  paragraphs where the text already has line breaks, so nothing is added,
  removed or reworded.
*/
export type FootnoteRef = { id: number; mark: string; key: string };

export function footnoteParagraphs(text: string): string[] {
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function FootnoteSheet({
  note,
  text,
  where,
  onClose,
  colors,
}: {
  note: FootnoteRef | null;
  text: string | null;
  /* The ayah the mark is in, for the header: "Al-Faatiha 1:7". */
  where: string;
  onClose: () => void;
  colors: Colors & { page: string };
}) {
  /* Kept while the sheet slides away, so it leaves with its words on. */
  const last = useRef<{ note: FootnoteRef; text: string; where: string } | null>(null);
  if (note && text) last.current = { note, text, where };
  const shown = last.current;
  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(2), paddingHorizontal: MARGIN, paddingBottom: space(1.5) }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.ink, fontSize: 17 }}>{shown ? `Footnote ${shown.note.mark}` : "Footnote"}</Text>
        {shown ? (
          <Text variant="label" style={{ color: colors.soft }}>
            {shown.where}
          </Text>
        ) : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the footnote" onPress={onClose} hitSlop={12}>
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Path d="M6 6l12 12M18 6L6 18" stroke={colors.soft} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>
    </View>
  );
  return (
    <Sheet visible={!!(note && text)} onClose={onClose} head={head} background={colors.page} handle={colors.rule} maxHeight={0.7} accessibilityLabel="Footnote">
      <View style={{ height: 1, backgroundColor: colors.rule, marginHorizontal: MARGIN }} />
      <ScrollView showsVerticalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: MARGIN, paddingTop: space(2), paddingBottom: space(2), gap: space(1.75) }}>
        {shown
          ? footnoteParagraphs(shown.text).map((p, i) => (
              <Text key={i} selectable style={{ color: colors.ink, fontSize: 17, lineHeight: 28, maxWidth: 620 }}>
                {p}
              </Text>
            ))
          : null}
      </ScrollView>
    </Sheet>
  );
}
