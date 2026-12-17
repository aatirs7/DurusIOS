import { useRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import type { QfAyah } from "@/quran/qf";
import { FONTS } from "@/theme/typography";
import { MARGIN, space } from "@/theme/layout";

/*
  The layers Quran Foundation content adds to an ayah: a translation under it
  (with footnote marks you can tap), a transliteration under it, or a word by
  word grid that replaces the line with each word over its meaning or reading.

  Text is rendered as delivered: never machine translated, never edited. The
  word grid shows Quran Foundation's own word text, so each word sits exactly
  over its own meaning.
*/

type Colors = { ink: string; soft: string; rule: string; accent: string };

export function TranslationLine({ ayah, colors, onFootnote }: { ayah: QfAyah; colors: Colors; onFootnote: (note: FootnoteRef) => void }) {
  if (!ayah.translation) return null;
  return (
    <Text style={{ color: colors.ink, fontSize: 16, lineHeight: 25, paddingTop: space(1) }}>
      {ayah.translation.map((p, i) =>
        "text" in p ? (
          <Text key={i} style={{ color: colors.ink }}>
            {p.text}
          </Text>
        ) : (
          <Text
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Footnote ${p.mark}`}
            onPress={() => onFootnote({ id: p.footnote, mark: p.mark, key: ayah.key })}
            style={{ color: colors.accent, fontSize: 11, lineHeight: 16, fontFamily: FONTS.uiMedium }}
          >
            {` ${p.mark} `}
          </Text>
        ),
      )}
    </Text>
  );
}

export function TransliterationLine({ ayah, colors }: { ayah: QfAyah; colors: Colors }) {
  const t = ayah.words.map((w) => w.translit).filter(Boolean).join(" ");
  if (!t) return null;
  return <Text style={{ color: colors.soft, fontSize: 15, lineHeight: 23, fontStyle: "italic", paddingTop: space(1) }}>{t}</Text>;
}

export function WordGrid({
  ayah,
  under,
  colors,
  quran,
}: {
  ayah: QfAyah;
  /* The meaning, the reading, or both, the meaning first. */
  under: ("meaning" | "translit")[];
  colors: Colors;
  quran: { fontFamily: string; fontSize: number; lineHeight: number };
}) {
  const size = Math.round(quran.fontSize * 0.92);
  return (
    <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: space(1.25), rowGap: space(1.5) }}>
      {ayah.words.map((w) => (
        <View key={w.position} style={{ alignItems: "center", maxWidth: 140 }}>
          <Text selectable={false} style={{ fontFamily: quran.fontFamily, fontSize: size, lineHeight: Math.round(size * 1.9), color: colors.ink }}>
            {w.text}
          </Text>
          {under.map((u) => (
            <Text
              key={u}
              style={{
                color: colors.soft,
                fontSize: 12,
                lineHeight: 16,
                textAlign: "center",
                fontStyle: u === "translit" ? "italic" : "normal",
              }}
            >
              {(u === "meaning" ? w.meaning : w.translit) ?? ""}
            </Text>
          ))}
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
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: MARGIN, paddingTop: space(2), paddingBottom: space(2), gap: space(1.75) }}>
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
