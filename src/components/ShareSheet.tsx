import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Share, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Glass, GlassButton } from "@/components/Glass";
import { useQuranType } from "@/components/QuranSheets";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { translationName, type TranslationPart } from "@/quran/qf";
import { loadVerseTranslations, quranApiConfigured } from "@/quran/remote";
import { DEFAULT_SHARE_PARTS, composeShare, effectiveParts, hasTranslation, plainTranslation, shareReference, type ShareParts } from "@/quran/share";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, globalIndex } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Share an ayah, or a run of ayahs, as a text message (the owner, 14 Dec
  2026). A small sheet: a preview bubble of exactly what will be sent, three
  chips for what goes in it (Arabic, Translation, Reference), and Share,
  which opens the iOS share sheet with that text. The last pick is kept.

  The bubble is content, so it is a solid panel; only the chips and the Share
  button are glass, and the sheet moves by translateY, never by fading. The
  Arabic sits in its own text node in the Quran face, never selectable, and
  never shares a node with English. The text itself comes from
  src/quran/share.ts, the same parts the bubble draws.
*/

const useStyles = makeStyles((t) => ({
  head: { flexDirection: "row", alignItems: "center", gap: space(2), paddingHorizontal: MARGIN, paddingBottom: space(1.5) },
  body: { paddingHorizontal: MARGIN, paddingTop: space(0.5), paddingBottom: space(2) },
  bubble: {
    alignSelf: "flex-end",
    maxWidth: "92%",
    backgroundColor: t.colors.lapis,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingVertical: space(1.5),
    paddingHorizontal: space(1.75),
    gap: space(1.25),
  },
  chips: { flexDirection: "row", justifyContent: "center", gap: space(1), paddingHorizontal: MARGIN, paddingTop: space(1.5), paddingBottom: space(2) },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: RADIUS.pill, paddingVertical: space(1), paddingHorizontal: space(1.5), overflow: "hidden" },
  action: { paddingHorizontal: MARGIN },
}));

const KEYS: { key: keyof ShareParts; label: string }[] = [
  { key: "arabic", label: "Arabic" },
  { key: "translation", label: "Translation" },
  { key: "reference", label: "Reference" },
];

export function ShareSheet({
  visible,
  onClose,
  surah,
  from,
  to = from,
  translations,
}: {
  visible: boolean;
  onClose: () => void;
  surah: number;
  from: number;
  to?: number;
  /* The translation the screen already holds for these ayahs, in order, if any. */
  translations?: (TranslationPart[] | null)[] | null;
}) {
  const s = useStyles();
  const theme = useTheme();
  const quran = useQuranType(22);
  const translationId = usePrefs((st) => st.translationId) ?? 20;
  /* The stored object, merged outside the selector (a new object per call re-renders forever). */
  const stored = usePrefs((st) => st.shareParts);
  const setShareParts = usePrefs((st) => st.setShareParts);
  const parts: ShareParts = { ...DEFAULT_SHARE_PARTS, ...stored };

  const meta = SURAHS[surah - 1];
  const last = Math.max(from, Math.min(to, meta.ayahs));
  const arabic = useMemo(() => {
    const out: string[] = [];
    for (let a = from; a <= last; a += 1) out.push(ayahForDisplay(globalIndex(surah, a)));
    return out;
  }, [surah, from, last]);

  /* The translation the screen gave, else the learner's chosen one from the server or the phone. */
  const given = useMemo(() => {
    if (!translations) return null;
    const out = arabic.map((_, k) => plainTranslation(translations[k]));
    return out.every(Boolean) ? out : null;
  }, [translations, arabic]);
  const [fetched, setFetched] = useState<{ key: string; lines: (string | null)[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const want = `${translationId}/${surah}:${from}-${last}`;
  useEffect(() => {
    if (!visible || given || fetched?.key === want) return;
    let alive = true;
    const keys = arabic.map((_, k) => `${surah}:${from + k}`);
    setLoading(true);
    loadVerseTranslations(keys, translationId)
      .then((cache) => {
        if (alive) setFetched({ key: want, lines: keys.map((k) => plainTranslation(cache[k] ? [{ text: cache[k] }] : null)) });
      })
      .catch(() => undefined)
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [visible, given, fetched?.key, want, arabic, surah, from, translationId]);
  const translation = given ?? (fetched?.key === want ? fetched.lines : null);

  const input = { surahName: meta.en, surah, from, to: last, arabic, translation, translationName: translationName(translationId), parts };
  const eff = effectiveParts(input, parts);
  const { blocks, message } = composeShare(input);
  const canTranslate = hasTranslation(input);

  const toggle = (k: keyof ShareParts) => {
    const next = { ...parts, [k]: !eff[k] };
    /* At least one part stays on. */
    if (!next.arabic && !(next.translation && canTranslate) && !next.reference) return;
    haptics.select();
    setShareParts(next);
  };

  const share = async () => {
    try {
      const r = await Share.share({ message });
      if (r.action === Share.sharedAction) onClose();
    } catch {
      /* The share sheet did not open; the sheet stays so they can try again. */
    }
  };

  const translationLine = canTranslate ? null : loading ? "Loading the translation" : quranApiConfigured() ? "Translation needs a connection" : "Translation not available yet";

  const head = (
    <View style={s.head}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 17 }}>Share</Text>
        <Text variant="label" color="inkSoft">
          {shareReference({ surahName: meta.en, surah, from, to: last })}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12}>
        <Svg width={16} height={16} viewBox="0 0 24 24">
          <Path d="M6 6l12 12M18 6L6 18" stroke={theme.colors.inkSoft} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>
    </View>
  );

  return (
    <Sheet visible={visible} onClose={onClose} head={head} background={theme.colors.paper} maxHeight={0.8} accessibilityLabel="Share">
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View style={s.bubble} accessible accessibilityLabel={`Message preview: ${message}`}>
          {blocks.map((b) =>
            b.kind === "arabic" ? (
              <Text
                key={b.kind}
                selectable={false}
                style={{ fontFamily: quran.fontFamily, fontSize: quran.fontSize, lineHeight: Math.round(quran.fontSize * 1.9), color: theme.colors.paper, writingDirection: "rtl", textAlign: "right" }}
              >
                {b.text}
              </Text>
            ) : (
              <Text key={b.kind} color="paper" style={b.kind === "link" ? { fontSize: 13, opacity: 0.7, marginTop: -space(0.75) } : b.kind === "reference" ? { fontSize: 14 } : null}>
                {b.text}
              </Text>
            ),
          )}
        </View>
      </ScrollView>

      <View style={s.chips}>
        {KEYS.map(({ key, label }) => {
          const off = key === "translation" && !canTranslate;
          const on = eff[key];
          return (
            <Pressable
              key={key}
              accessibilityRole="switch"
              accessibilityLabel={label}
              accessibilityHint={off ? (translationLine ?? undefined) : undefined}
              accessibilityState={{ checked: on, disabled: off }}
              disabled={off}
              onPress={() => toggle(key)}
            >
              <Glass interactive={!off} tint={on ? theme.colors.lapisWash : undefined} style={s.chip}>
                {on ? (
                  <Svg width={14} height={14} viewBox="0 0 24 24">
                    <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={theme.colors.lapis} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Svg>
                ) : null}
                <Text variant="label" color={off ? "inkFaint" : on ? "lapis" : "inkSoft"}>
                  {label}
                </Text>
              </Glass>
            </Pressable>
          );
        })}
      </View>
      {translationLine ? (
        <Text variant="label" color="inkFaint" style={{ textAlign: "center", marginTop: -space(1), paddingBottom: space(1.5) }}>
          {translationLine}
        </Text>
      ) : null}

      <View style={s.action}>
        <GlassButton label="Share" primary onPress={() => void share()} />
      </View>
    </Sheet>
  );
}
