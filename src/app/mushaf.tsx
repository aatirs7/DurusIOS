import { useLocalSearchParams, useRouter } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, FlatList, Pressable, ScrollView, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type TextStyle, type ViewToken } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { AlongBar, EYE_OFF, MIC } from "@/components/AlongBar";
import { AyahCard } from "@/components/AyahCard";
import { Glass } from "@/components/Glass";
import { ListenPill } from "@/components/ListenPill";
import { Picture } from "@/components/Picture";
import { juzOf, useQuranType, useReaderColors } from "@/components/QuranSheets";
import { TajweedCard, TajweedDots, TajweedUnfold } from "@/components/TajweedRules";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { getRecitation, stopRecitation, useRecitation, watchRecitedWord } from "@/lib/recitation";
import { useReadingTime } from "@/lib/timeSpent";
import { count } from "@/lib/usage";
import { canListen, hearAyah, listen, prepareListen } from "@/quran/listen";
import { useVoiceChange } from "@/quran/useVoiceChange";
import { FOOT, HEAD, LINES, lineFont, pageSize, type PageSize } from "@/quran/mushafFit";
import { setAlongLook, useWordState, type WordState } from "@/quran/mushafAlong";
import { blocksOf, FlowingWords, ZOOM, ZoomPage, zoomTo } from "@/quran/MushafZoom";
import { BASMALA, mushafRows, plain, runs, type MushafRow, type MushafWord } from "@/quran/mushafPage";
import { leavingMushaf, setMushafReturn, takeMushafReturn } from "@/quran/mushafReturn";
import { useMushafLines } from "@/quran/mushafText";
import { PAGES, pageContent, pageOf, pageRange, pageTitle, type PagePiece } from "@/quran/pages";
import { SURAHS } from "@/quran/tanzil";
import { rulesOf } from "@/quran/tajweedAt";
import { TAJWEED_RULES, type RuleCard } from "@/quran/tajweedRules";
import { refOf } from "@/quran/text";
import type { Passage } from "@/recite/engine";
import { canRecite } from "@/recite/native";
import { useAlong } from "@/recite/useAlong";
import { useTranslationId } from "@/quran/written";
import { usePrefs } from "@/state/prefs";
import { useStatusMaps } from "@/state/quranStatus";
import { useFontsReady } from "@/theme/lazyFonts";
import { MARGIN, space } from "@/theme/layout";
import { heardLook } from "@/theme/heardLook";
import { TAJWEED } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  The mushaf (owner, 16 and 17 Dec). The Madani print line for line: the same
  604 pages, each with its 15 lines, in the King Fahd Complex's own typeface.
  Pages turn sideways like the book, the next one to the left; the flowing
  page is the one that scrolls (owner, 17 Dec). A page fits the screen and
  does not move at all until it is pinched; zoomed in, it moves freely, and
  the pages do not turn until it is back to its own size. Nothing rebounds at
  an edge. The dots beside the page button turn the tajweed colours on, with a pill of
  the rules' names. Long press an ayah for its card. Recite and Reveal work as
  in the reader, word by word, and the page turns with you.

  iOS will not stretch a single line of text, so a line is a row of words
  with the space shared between them, sized from its measured width
  (src/quran/mushafFit.ts) so it can never wrap.

  The magnifying glass is the other zoom (owner, 27 Dec): the words resize and
  wrap to the screen instead (src/quran/MushafZoom.tsx).

  The lines come from the phone (src/quran/mushafText.ts), all fetched soon
  after install. Until then, or offline before that, a page shows its ayahs in
  the reader's typeface, with the right page breaks but not the printed lines.
*/

const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
const HARAKAT = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const NO_MARKS: ReadonlySet<string> = new Set();
const PAGE_LIST = Array.from({ length: PAGES }, (_, i) => i + 1);

function Icon({ d, color }: { d: string; color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

const useStyles = makeStyles((t) => ({
  topBar: { position: "absolute", left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: MARGIN },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pill: { height: 44, borderRadius: 22, paddingHorizontal: space(2.25), alignItems: "center", justifyContent: "center", overflow: "hidden" },
  head: { height: HEAD, alignItems: "center", justifyContent: "center" },
  foot: { height: FOOT, flexDirection: "row", alignItems: "center", gap: space(1.5) },
  rule: { flex: 1, height: 1 },
  row: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
  centred: { justifyContent: "center" },
  title: { alignItems: "center", justifyContent: "center", borderTopWidth: 1, borderBottomWidth: 1 },
  gap: { width: 44 },
  pair: { flexDirection: "row", gap: space(0.75) },
  bottomBtn: { position: "absolute", left: MARGIN, right: MARGIN + 8, flexDirection: "row", alignItems: "center", gap: space(1) },
  alongBar: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: space(1) },
  lit: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  surahName: { fontFamily: FONTS.quran, color: t.colors.ink, textAlign: "center" },
}));

type Look = { ink: string; soft: string; rule: string; dark: boolean; tajweed: (typeof TAJWEED)["light"] | null; /* A picture of the page: nothing lit, hidden or marked. */ still?: boolean; /* A coloured word tapped, and which coloured piece of it (null: beside them). */ onRule?: (word: MushafWord, run: number | null) => void };
type Hold = (ayah: number) => void;

/* Looks while reciting along (src/quran/mushafAlong.ts). */
function lookOf(state: WordState, theme: ReturnType<typeof useTheme>, dark: boolean): TextStyle | null {
  if (state === "hidden") return { color: "transparent" };
  if (state === "now") return heardLook(dark);
  if (state === "check") return { color: theme.colors.clay, textDecorationLine: "underline", textDecorationColor: theme.colors.clay };
  if (state === "vowel") return { color: theme.colors.saffron };
  return null;
}

/*
  One word. Its box is taller and a little wider than the space it is given,
  so no mark above, below or beside the letters is cut off at the edge.
*/
function Word({ word, font, look, endColor, onHold }: { word: MushafWord; font: number; look: Look; endColor?: string; onHold: Hold }) {
  const tall = Math.round(font * 2.9);
  const theme = useTheme();
  const { surah, ayah } = refOf(word.ayah);
  const said = useWordState(word.ayah, `${surah}:${ayah}`, word.end ? 0 : word.n);
  const state = look.still ? null : said;
  const along = lookOf(state, theme, look.dark);
  const ask = look.tajweed && !look.still && !word.end && !along && word.text.includes("{") ? look.onRule : undefined;
  return (
    <Text
      testID={state ? `word-${state}` : undefined}
      selectable={false}
      suppressHighlighting
      allowFontScaling={false}
      numberOfLines={1}
      ellipsizeMode="clip"
      onLongPress={() => onHold(word.ayah)}
      onPress={ask ? () => ask(word, null) : undefined}
      style={[
        {
          fontFamily: FONTS.mushaf,
          fontSize: font,
          lineHeight: tall,
          height: tall,
          color: endColor ?? look.ink,
          writingDirection: "rtl",
          paddingHorizontal: 4,
          marginHorizontal: -4,
          flexShrink: 0,
        },
        along,
      ]}
    >
      {look.tajweed && !word.end && !along
        ? runs(word.text).map((r, i) =>
            r.rule ? (
              /* The letter touched names its own rule; held, it is the ayah's card as anywhere on the word. */
              <Text key={i} selectable={false} allowFontScaling={false} suppressHighlighting onPress={ask ? () => ask(word, i) : undefined} onLongPress={() => onHold(word.ayah)} style={{ fontFamily: FONTS.mushaf, fontSize: font, lineHeight: tall, color: look.tajweed![r.rule] }}>
                {r.text}
              </Text>
            ) : (
              r.text
            ),
          )
        : plain(word.text)}
    </Text>
  );
}

/* The basmala over a surah is recited as its ayah 0 (src/lib/recitation.ts). */
function BasmalaWord({ text, surah, n, look, font }: { text: string; surah: number; n: number; look: Look; font: number }) {
  const now = useWordState(-1, `${surah}:0`, n) === "now" && !look.still;
  return now ? (
    <Text selectable={false} allowFontScaling={false} style={[{ fontFamily: FONTS.mushaf, fontSize: font, lineHeight: Math.round(font * 2.9) }, heardLook(look.dark)]}>
      {text}
    </Text>
  ) : (
    text
  );
}

function Row({ row, size, look, markColor, onHold }: { row: MushafRow; size: PageSize; look: Look; markColor: (g: number) => string; onHold: Hold }) {
  const s = useStyles();
  if (row.kind === "blank") return <View style={{ height: size.line }} />;
  if (row.kind === "title")
    return (
      <View style={{ height: size.line, justifyContent: "center" }}>
        <View style={[s.title, { height: size.line - 6, borderColor: look.rule }]}>
          <Text selectable={false} allowFontScaling={false} style={[s.surahName, { color: look.ink, fontSize: size.font * 0.85, lineHeight: Math.round(size.font * 2.1), height: Math.round(size.font * 2.1), flexShrink: 0 }]}>
            {`سورة ${SURAHS[row.surah - 1].ar}`}
          </Text>
        </View>
      </View>
    );
  if (row.kind === "basmala")
    return (
      <View style={{ height: size.line, alignItems: "center", justifyContent: "center" }}>
        <Text selectable={false} allowFontScaling={false} numberOfLines={1} style={{ fontFamily: FONTS.mushaf, fontSize: size.font, lineHeight: Math.round(size.font * 2.9), height: Math.round(size.font * 2.9), flexShrink: 0, color: look.ink, writingDirection: "rtl", paddingHorizontal: 4 }}>
          {BASMALA.split(" ").map((w, i) => (
            <BasmalaWord key={i} text={i > 0 ? ` ${w}` : w} surah={row.surah} n={i + 1} look={look} font={size.font} />
          ))}
        </Text>
      </View>
    );
  const font = lineFont(size, row.ems, row.words.length);
  return (
    <View style={[s.row, { height: size.line }, row.centred && [s.centred, { gap: font * 0.36 }]]}>
      {row.words.map((w, i) => (
        <Word key={i} word={w} font={font} look={look} endColor={w.end ? markColor(w.ayah) : undefined} onHold={onHold} />
      ))}
    </View>
  );
}

/* A word of the plain page: as it is, except while reciting along. */
function PlainWord({ text, g, ayah, n, look, style }: { text: string; g: number; ayah: string; n: number; look: Look; style: TextStyle }) {
  const theme = useTheme();
  const said = useWordState(g, ayah, n);
  const along = lookOf(look.still ? null : said, theme, look.dark);
  return along ? (
    <Text selectable={false} style={[style, along]}>
      {text}
    </Text>
  ) : (
    text
  );
}

/* A size that fills the page for the plain version: about how many letters fit, harakat left out since they take no width. */
function fitSize(pieces: PagePiece[], width: number, height: number): number {
  let letters = 0;
  let heads = 0;
  for (const p of pieces) {
    if (p.kind === "ayah") letters += p.text.replace(HARAKAT, "").length + 4;
    else heads += p.basmala ? 2 : 1;
  }
  const room = Math.max(1, height - heads * 80);
  return Math.max(14, Math.min(28, Math.floor(Math.sqrt((width * room) / Math.max(1, letters)) * 0.96)));
}

/* Without the printed lines: the page's ayahs run on in the reader's typeface. Scrolls inside its box if it is too long for it. */
function PlainPage({ page, size, z, look, markColor, onHold }: { page: number; size: PageSize; /* Zoomed: this many times its size, as long as it needs. */ z?: number; look: Look; markColor: (g: number) => string; onHold: Hold }) {
  const s = useStyles();
  const type = useQuranType();
  const pieces = useMemo(() => pageContent(page), [page]);
  const box = size.line * LINES;
  const px = fitSize(pieces, size.text, box) * (z ?? 1);
  const quran = { fontFamily: type.fontFamily, fontSize: px, lineHeight: Math.round(px * 1.95), color: look.ink, textAlign: "justify" as const, writingDirection: "rtl" as const };
  /* Ayahs between surah titles run on as one paragraph. */
  const blocks: ({ kind: "head"; piece: PagePiece & { kind: "surah" } } | { kind: "text"; ayahs: (PagePiece & { kind: "ayah" })[] })[] = [];
  for (const p of pieces) {
    const last = blocks[blocks.length - 1];
    if (p.kind === "surah") blocks.push({ kind: "head", piece: p });
    else if (last?.kind === "text") last.ayahs.push(p);
    else blocks.push({ kind: "text", ayahs: [p] });
  }
  const body = blocks.map((b, k) =>
        b.kind === "head" ? (
          <View key={`h${k}`}>
            <View style={[s.title, { borderColor: look.rule, marginVertical: space(0.5) }]}>
              <Text selectable={false} style={[s.surahName, { color: look.ink, fontSize: 20, lineHeight: 40 }]}>
                {`سورة ${SURAHS[b.piece.surah - 1].ar}`}
              </Text>
            </View>
            {b.piece.basmala ? (
              <Text selectable={false} style={[quran, { textAlign: "center" }]}>
                {b.piece.basmala}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text key={`t${k}`} selectable={false} style={quran}>
            {b.ayahs.map((a) => (
              <Text key={a.index} selectable={false} suppressHighlighting onLongPress={() => onHold(a.index)}>
                {a.text.split(" ").map((w, i) => (
                  <PlainWord key={i} text={i > 0 ? ` ${w}` : w} g={a.index} ayah={`${a.surah}:${a.ayah}`} n={i + 1} look={look} style={quran} />
                ))}
                <Text selectable={false} style={{ color: markColor(a.index) }}>{` ﴿${toArabicDigits(a.ayah)}﴾ `}</Text>
              </Text>
            ))}
          </Text>
        ),
      );
  if (z) return <View>{body}</View>;
  return (
    <ScrollView style={{ height: box }} contentContainerStyle={{ minHeight: box, justifyContent: "center" }} bounces={false} nestedScrollEnabled showsVerticalScrollIndicator={false}>
      {body}
    </ScrollView>
  );
}

/* A pinch let go a hair above full size still counts as not zoomed, so the pages never seem stuck. */
const ZOOMED = 1.04;
type Frame = { width: number; height: number; top: number; bottom: number };

/* The page itself: its heading, its lines and its number. */
function PageBody({ page, size, z, look, markColor, onHold }: { page: number; size: PageSize; /* The words this many times the printed size, wrapped to the page. */ z?: number; look: Look; markColor: (g: number) => string; onHold: Hold }) {
  const s = useStyles();
  const lines = useMushafLines(page);
  const fontReady = useFontsReady([FONTS.mushaf]);
  const rows = useMemo(() => (lines ? mushafRows(page, lines) : []), [lines, page]);
  const [from, to] = pageRange(page);
  const surahs = [...new Set(Array.from({ length: to - from }, (_, i) => refOf(from + i).surah))];
  /* If the typeface cannot be loaded, the plain page shows after a moment instead of an empty one. */
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (fontReady) return;
    const id = setTimeout(() => setGaveUp(true), 2500);
    return () => clearTimeout(id);
  }, [fontReady]);
  const printed = rows.length > 0 && fontReady;
  const theme = useTheme();
  const blocks = useMemo(() => (z ? blocksOf(rows) : []), [z === undefined, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const flow = useMemo(() => ({ ink: look.ink, tajweed: look.tajweed }), [look.ink, look.tajweed]);
  const lookFor = useCallback((_: MushafWord, state: WordState) => lookOf(state, theme, look.dark), [theme, look.dark]);
  const waiting = !printed && !gaveUp && (lines === undefined || rows.length > 0);
  return (
    <View style={{ width: size.text }}>
      <View style={s.head}>
        <Text variant="label" numberOfLines={1} maxFontSizeMultiplier={1} style={{ color: look.soft, fontSize: 12 }}>
          {/* The shared picture has a title of its own above this. */}
          {look.still ? `Juz ${juzOf(from)}` : `${surahs.map((n) => SURAHS[n - 1].en).join(", ")} · Juz ${juzOf(from)}`}
        </Text>
      </View>
      <View style={z ? { minHeight: size.line * LINES, justifyContent: "center" } : { height: size.line * LINES, justifyContent: "center" }}>
        {waiting ? null : printed && z ? (
          blocks.map((b, i) =>
            b.kind === "text" ? (
              <FlowingWords key={i} words={b.words} centred={b.centred} full={z < 1.8} px={size.font * z} colors={flow} lookFor={lookFor} markColor={markColor} onHold={onHold} onRule={look.onRule} />
            ) : (
              <Row key={i} row={b} size={b.kind === "title" ? size : { ...size, font: Math.min(size.font * z, size.text / 11), line: size.line * Math.min(z, 1.6) }} look={look} markColor={markColor} onHold={onHold} />
            ),
          )
        ) : printed ? (
          rows.map((r, i) => <Row key={i} row={r} size={size} look={look} markColor={markColor} onHold={onHold} />)
        ) : (
          <PlainPage page={page} size={size} z={z} look={look} markColor={markColor} onHold={onHold} />
        )}
      </View>
      {/* Where one page ends and the next begins. */}
      <View style={s.foot}>
        <View style={[s.rule, { backgroundColor: look.rule }]} />
        <Text variant="label" maxFontSizeMultiplier={1} style={{ color: look.soft }}>
          {toArabicDigits(page)}
        </Text>
        <View style={[s.rule, { backgroundColor: look.rule }]} />
      </View>
    </View>
  );
}

const Page = memo(function Page({ page, size, frame, look, onHold, onZoom, z, onSize, onPinching }: { page: number; size: PageSize; frame: Frame; look: Look; onHold: Hold; onZoom: (page: number, zoomed: boolean) => void; z?: number; onSize: (z: number) => void; onPinching: (on: boolean) => void }) {
  const theme = useTheme();
  const maps = useStatusMaps();
  const markColor = useCallback((g: number) => (maps.understood[g] ? theme.colors.verdigris : maps.memorized[g] ? theme.colors.saffron : look.soft), [maps, theme, look.soft]);
  if (z)
    return (
      <ZoomPage page={page} frame={frame} width={size.text} z={z} onSize={onSize} onPinching={onPinching}>
        {(now) => <PageBody page={page} size={size} z={now} look={look} markColor={markColor} onHold={onHold} />}
      </ZoomPage>
    );
  const zoom = (e: NativeSyntheticEvent<NativeScrollEvent>) => onZoom(page, e.nativeEvent.zoomScale > ZOOMED);

  return (
    <ScrollView
      testID={`mushaf-page-${page}`}
      accessibilityLabel={`Page ${page}`}
      style={{ width: frame.width, height: frame.height }}
      /* Exactly the screen, so there is nothing to scroll until it is zoomed. */
      contentContainerStyle={{ width: frame.width, height: frame.height, paddingTop: frame.top, paddingBottom: frame.bottom, alignItems: "center", justifyContent: "center" }}
      maximumZoomScale={3}
      minimumZoomScale={1}
      bouncesZoom={false}
      bounces={false}
      alwaysBounceVertical={false}
      alwaysBounceHorizontal={false}
      contentInsetAdjustmentBehavior="never"
      scrollsToTop={false}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      /* iOS reports a pinch as a scroll, then as the end of a drag. */
      onScroll={zoom}
      onScrollEndDrag={zoom}
      onMomentumScrollEnd={zoom}
      scrollEventThrottle={16}
    >
      <PageBody page={page} size={size} look={look} markColor={markColor} onHold={onHold} />
    </ScrollView>
  );
});

/* Room around a shared page, its title (what is on it, in English) and its one line at the foot. */
const PICTURE = { side: 26, top: 22, title: 56, foot: 34 };
const nothing = () => {};

/* The page as a picture: as it is on screen, colours and all, without the learner's own marks. */
function PagePicture({ page, size, look, ground, onDone }: { page: number; size: PageSize; look: Look; ground: string; onDone: (ok: boolean) => void }) {
  const still = useMemo<Look>(() => ({ ...look, still: true }), [look]);
  const title = pageTitle(page);
  return (
    <Picture width={size.text + PICTURE.side * 2} height={size.height + PICTURE.top + PICTURE.title + PICTURE.foot} ground={ground} name={`Quran page ${page}`} onDone={onDone}>
      <View style={{ alignItems: "center", paddingTop: PICTURE.top }}>
        <View style={{ height: PICTURE.title, width: size.text, alignItems: "center" }}>
          <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={{ color: look.ink, fontFamily: FONTS.uiMedium, fontSize: 17, lineHeight: 23 }}>
            {title.name}
          </Text>
          <Text numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={{ color: look.soft, fontSize: 12, lineHeight: 18 }}>
            {title.ayahs}
          </Text>
        </View>
        <PageBody page={page} size={size} look={still} markColor={() => look.soft} onHold={nothing} />
        <Text variant="label" allowFontScaling={false} style={{ color: look.soft, fontSize: 11, lineHeight: 16 }}>
          Durus
        </Text>
      </View>
    </Picture>
  );
}

function afterSurah(p: Passage): Passage | null {
  return p.surah < 114 ? { surah: p.surah + 1, fromAyah: 1, toAyah: SURAHS[p.surah].ayahs } : null;
}

export default function Mushaf() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useReaderColors();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ page?: string; surah?: string }>();
  const start = Math.min(PAGES, Math.max(1, Number(params.page) || 1));
  const [page, setPage] = useState(start);
  const pageRef = useRef(page);
  pageRef.current = page;
  const setLastRead = usePrefs((st) => st.setLastRead);
  const setReader = usePrefs((st) => st.setReader);
  const tajweed = usePrefs((st) => st.mushafTajweed) === true;
  const setTajweed = usePrefs((st) => st.setMushafTajweed);
  const palette = TAJWEED[colors.dark ? "dark" : "light"];
  /* A coloured word tapped: its rule's card, and the names of any others in it (owner, 17 Dec). */
  const [rule, setRule] = useState<RuleCard | null>(null);
  const [also, setAlso] = useState<RuleCard[]>([]);
  const covered = useRef(false);
  const onRule = useCallback((word: MushafWord, run: number | null) => {
    if (covered.current) return;
    const cards = rulesOf(word, run).flatMap((name) => TAJWEED_RULES.find((r) => r.name === name) ?? []);
    if (cards.length === 0) return;
    haptics.select();
    count("mushaf:rule");
    setAlso(cards);
    setRule(cards[0]);
  }, []);
  const nameTapped = (r: RuleCard) => {
    setAlso([]);
    setRule(r);
  };
  const look = useMemo<Look>(() => ({ ink: colors.ink, soft: colors.soft, rule: colors.rule, dark: colors.dark, tajweed: tajweed ? palette : null, onRule }), [colors.ink, colors.soft, colors.rule, colors.dark, tajweed, palette, onRule]);

  /* The page turns into the mushaf and back where it is (owner, 17 Dec): only the text fades, never the glass. */
  const fade = useSharedValue(0);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  useEffect(() => {
    fade.value = withTiming(1, { duration: 280 });
  }, [fade]);
  const leave = (go: () => void) => {
    fade.value = withTiming(0, { duration: 150 });
    leavingMushaf();
    setTimeout(go, 150);
  };

  /* The same page button as the reader's bar, in the same place: the flowing page, then this, then ayah by ayah again (owner, 17 Dec). */
  const toAyahs = () => {
    haptics.select();
    setReader({ layout: "ayah" });
    const { surah, ayah } = refOf(pageRange(pageRef.current)[0]);
    leave(() => {
      if (router.canGoBack()) {
        /* Still on the page it opened at: the reader keeps the ayah it was on. */
        if (pageRef.current !== start) setMushafReturn({ surah, ayah });
        router.back();
      } else router.replace(`/surah/${surah}?ayah=${ayah}&top=1&stay=1`);
    });
  };
  const counted = useRef(false);
  if (!counted.current) {
    counted.current = true;
    count("mushaf:open");
  }

  /* The ayah's card, right here. */
  const [held, setHeld] = useState<number | null>(null);
  const onHold = useCallback((g: number) => {
    /* The card would show what is hidden. */
    if (covered.current) return;
    haptics.hold();
    setHeld(g);
  }, []);

  /* The rules' names, open with the colours; the dots again put both away, and the cross only the names. */
  const [names, setNames] = useState(false);
  const tapTajweed = () => {
    haptics.select();
    const off = tajweed && names;
    if (!tajweed) count("mushaf:tajweed");
    /* The colours settle in on the page rather than switching. */
    if (off || !tajweed) {
      fade.value = 0.35;
      fade.value = withTiming(1, { duration: 420 });
    }
    setTajweed(!off);
    setNames(!off);
  };

  /* Reciting along from this page, on into the next surah when one ends. */
  const along = useAlong(false, afterSurah);
  const { r, passage, past, leave: leaveAlong, move } = along;
  covered.current = along.on && along.hide;
  const [hideFrom, setHideFrom] = useState(0);
  const recite = (hide: boolean) => {
    const g = pageRange(pageRef.current)[0];
    const { surah, ayah } = refOf(g);
    const to = SURAHS[surah - 1].ayahs;
    /* No model yet: the recite screen offers the download. */
    if (r.model.kind !== "ready") return router.push(`/recite?surah=${surah}&from=${ayah}&to=${Math.min(to, ayah + 4)}${hide ? "" : "&hide=0"}`);
    haptics.hold();
    count(hide ? "mushaf:reveal" : "mushaf:recite");
    setHideFrom(g);
    along.start({ surah, fromAyah: ayah, toAyah: to }, hide);
  };
  useEffect(() => {
    /* Not reciting: the word being listened to, if any. */
    if (!along.on && !along.review)
      return watchRecitedWord((rec, word) => setAlongLook(rec && word !== undefined ? { hideFrom: null, heard: {}, marks: NO_MARKS, now: `${rec.surah}:${rec.ayah}:${word}` } : null));
    const at = along.on ? r.word : null;
    const shown = [...past.marks, ...r.shownMarks];
    const keys = (vowel: boolean) => new Set(shown.filter((m) => (m.kind === "tajweed") === vowel).map((m) => `${m.at.surah}:${m.at.ayah}:${m.at.word}`));
    setAlongLook({
      hideFrom: along.on && along.hide ? hideFrom : null,
      heard: { ...past.heard, ...along.seen },
      now: at ? `${at.surah}:${at.ayah}:${at.word}` : null,
      marks: keys(false),
      vowels: keys(true),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [along.on, along.review, along.hide, hideFrom, past, along.seen, r.word, r.marks]);
  useEffect(
    () => () => {
      leaveAlong();
      setAlongLook(null);
    },
    [leaveAlong],
  );
  /* Another surah on this page was begun: follow it there. */
  const place = r.place;
  useEffect(() => {
    if (!passage || !place || place.surah === passage.surah) return;
    const g = SURAHS[place.surah - 1].start + place.ayah - 1;
    const [from, to] = pageRange(pageRef.current);
    if (g < from || g >= to) return;
    /* Held for a moment: a line two surahs share can look like the other one. */
    const id = setTimeout(() => void move({ surah: place.surah, fromAyah: place.ayah, toAyah: SURAHS[place.surah - 1].ayahs }), 700);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place?.surah, passage, move]);
  /* The page turns with the reciter. */
  const list = useRef<FlatList<number>>(null);
  const onPage = along.on && r.word && Object.keys(r.heard).length > 0 ? pageOf(SURAHS[r.word.surah - 1].start + r.word.ayah - 1) : null;
  useEffect(() => {
    if (onPage !== null && onPage !== pageRef.current) list.current?.scrollToIndex({ index: onPage - 1, animated: true });
  }, [onPage]);

  /* An ayah asked for with Next ayah may be over the page. */
  const { looking } = along;
  useEffect(() => {
    const to = looking && pageOf(SURAHS[looking.surah - 1].start + looking.ayah - 1);
    if (to && to !== pageRef.current) list.current?.scrollToIndex({ index: to - 1, animated: true });
  }, [looking]);

  /*
    Listening (owner, 17 Dec): from the top of this page on, into the next
    surah when one ends, with the page turning along. One begun in the reader
    goes on here.
  */
  const translationId = useTranslationId();
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const rec = useRecitation();
  const listening = rec && rec.mode !== "ayah" ? rec : null;
  const listenFrom = (surah: number, ayah: number) =>
    listen("surah", surah, ayah, SURAHS[surah - 1].ayahs, { translationId, reciterId, onDone: () => surah < 114 && alive.current && listenFrom(surah + 1, 1) });
  const alive = useRef(true);
  useVoiceChange((at) => (at.mode === "ayah" ? hearAyah(at.surah, at.ayah, { translationId, reciterId }) : at.mode === "loop" ? listen("loop", at.surah, at.from, at.last, { translationId, reciterId }) : listenFrom(at.surah, Math.max(1, at.ayah))));
  const play = () => {
    haptics.select();
    count("mushaf:listen");
    const { surah, ayah } = refOf(pageRange(pageRef.current)[0]);
    listenFrom(surah, ayah);
  };
  const first = refOf(pageRange(page)[0]).surah;
  useEffect(() => prepareListen(first, translationId, reciterId), [first, translationId, reciterId]);
  const heardPage = listening ? pageOf(SURAHS[listening.surah - 1].start + Math.max(1, listening.ayah) - 1) : null;
  const heardWas = useRef<number | null>(null);
  const toHeard = () => heardPage !== null && heardPage !== pageRef.current && list.current?.scrollToIndex({ index: heardPage - 1, animated: true });
  useEffect(() => {
    /* Only turned for someone still on the page it was on: another page turned to by hand stays. */
    if (heardWas.current !== null && heardWas.current === pageRef.current) toHeard();
    heardWas.current = heardPage;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heardPage]);
  /* Leaving stops it, except back to the reader that is on the same surah. */
  const under = Number(params.surah) || 0;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const at = getRecitation();
      if (at && at.surah !== under) stopRecitation();
    };
  }, [under]);

  useReadingTime(page);
  /* The page as a picture, to share. */
  const [picture, setPicture] = useState<number | null>(null);
  const share = () => {
    if (picture !== null) return;
    haptics.select();
    count("mushaf:share");
    setPicture(pageRef.current);
  };
  const shared = useCallback((ok: boolean) => {
    setPicture(null);
    if (!ok) Alert.alert("Could not make the picture", "Try again in a moment.");
  }, []);

  const top = insets.top + 44 + space(1.5);
  /* Room for the page button, so it never covers the text. */
  const bottom = insets.bottom + space(1.5) + 44 + space(1);
  const size = useMemo(() => pageSize(width, height - top - bottom), [width, height, top, bottom]);
  const frame = useMemo<Frame>(() => ({ width, height, top, bottom }), [width, height, top, bottom]);
  /* The page zoomed in on, if any: the pages do not turn while there is one. */
  const [zoomedPage, setZoomedPage] = useState<number | null>(null);
  /* A new width draws the pages afresh, at their own size. */
  useEffect(() => setZoomedPage(null), [width]);
  const onZoom = useCallback((p: number, zoomed: boolean) => setZoomedPage((now) => (zoomed ? p : now === p ? null : now)), []);
  /* The magnifying glass: the words resized and wrapped, at the size they were last left. */
  const [larger, setLarger] = useState(false);
  const [pinching, setPinching] = useState(false);
  const setKept = usePrefs((st) => st.setMushafZoom);
  const kept = usePrefs((st) => st.mushafZoom) ?? ZOOM.first;
  const z = larger ? zoomTo(kept) : undefined;
  const tapLarger = () => {
    haptics.select();
    if (!larger) count("mushaf:zoom");
    /* Left at the printed size last time, it would open looking as if nothing had happened. */
    if (!larger && kept < 1.15) setKept(ZOOM.first);
    setZoomedPage(null);
    setPinching(false);
    fade.value = 0.35;
    fade.value = withTiming(1, { duration: 300 });
    setLarger(!larger);
  };
  const renderItem = useCallback(({ item }: { item: number }) => <Page page={item} size={size} frame={frame} look={look} onHold={onHold} onZoom={onZoom} z={z} onSize={setKept} onPinching={setPinching} />, [size, frame, look, onHold, onZoom, z, setKept]);
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken<number>[] }) => {
    const p = viewableItems[0]?.item;
    if (typeof p === "number") setPage(p);
  }).current;

  /* Turned to another page and stayed: that is where reading is, and where the reader goes on coming back. */
  useEffect(() => {
    /* Back on the page it opened at: the reader keeps the ayah it was on. */
    if (page === start) return void takeMushafReturn();
    const at = refOf(pageRange(page)[0]);
    setMushafReturn(at);
    const id = setTimeout(() => setLastRead(at), 500);
    return () => clearTimeout(id);
  }, [page, start, setLastRead]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      {/* A new page width (a turned or resized iPad) starts the list again at the page being read; kept, its place would point at another page. */}
      <Animated.View style={[{ flex: 1 }, fadeStyle]}>
      <FlatList
        ref={list}
        key={width}
        testID="mushaf-list"
        data={PAGE_LIST}
        keyExtractor={String}
        horizontal
        inverted
        pagingEnabled
        bounces={false}
        scrollEnabled={zoomedPage === null && !pinching}
        renderItem={renderItem}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        initialScrollIndex={pageRef.current - 1}
        initialNumToRender={1}
        windowSize={3}
        maxToRenderPerBatch={2}
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
      />
      </Animated.View>
      <View style={[s.topBar, { top: insets.top + space(1) }]} pointerEvents="box-none">
        <View style={s.pair}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => leave(() => (router.canGoBack() ? router.back() : router.replace("/read")))}>
          <Glass interactive style={s.round}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d="M15 6l-6 6 6 6" stroke={theme.colors.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Glass>
        </Pressable>
        <View style={s.gap} />
        </View>
        <Glass style={s.pill}>
          <Text variant="label">{`Page ${page} of ${PAGES}`}</Text>
        </Glass>
        <View style={s.pair}>
        <Pressable accessibilityRole="switch" accessibilityLabel="Larger words" accessibilityHint="Pinch to resize them" accessibilityState={{ checked: larger }} onPress={tapLarger}>
          <Glass interactive style={s.round}>
            <View style={[s.lit, larger && { backgroundColor: theme.colors.lapisWash }]}>
              <Icon d="M11 4.5a6.5 6.5 0 1 1 0 13a6.5 6.5 0 0 1 0-13zM15.8 15.8L20 20M11 8.4v5.2M8.4 11h5.2" color={larger ? theme.colors.lapis : theme.colors.ink} />
            </View>
          </Glass>
        </Pressable>
        {/* As many on each side, so the page number sits in the middle. Nothing to share while the page is hidden. */}
        {along.on ? (
          <View style={s.gap} />
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Share this page as a picture" accessibilityState={{ busy: picture !== null }} onPress={share}>
            <Glass interactive style={s.round}>
              <Icon d="M12 15V4M8.5 7.5L12 4l3.5 3.5M6 11v7.5h12V11" color={picture !== null ? theme.colors.inkFaint : theme.colors.ink} />
            </Glass>
          </Pressable>
        )}
        </View>
      </View>
      {along.on || along.review ? (
        <View style={[s.alongBar, { bottom: insets.bottom + space(1.5) }]} pointerEvents="box-none">
          <AlongBar along={along} />
        </View>
      ) : (
      <View style={[s.bottomBtn, { bottom: insets.bottom + space(1.5) }]} pointerEvents="box-none">
        <TajweedUnfold open={tajweed && names} palette={palette} onRule={nameTapped} onClose={() => setNames(false)}>
        {listening ? (
          <>
            <ListenPill at={listening} onPlace={toHeard} />
            <View style={{ flex: 1 }} pointerEvents="none" />
          </>
        ) : (
          <>
            {canListen() ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Listen from this page" onPress={play}>
                <Glass interactive style={s.round}>
                  <Icon d="M8.5 5.5v13l10-6.5z" color={theme.colors.lapis} />
                </Glass>
              </Pressable>
            ) : null}
            {canRecite() ? (
              <>
                <Pressable accessibilityRole="button" accessibilityLabel="Recite along" onPress={() => recite(false)}>
                  <Glass interactive style={s.round}>
                    <Icon d={MIC} color={theme.colors.lapis} />
                  </Glass>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Reveal: recite with the page hidden" onPress={() => recite(true)}>
                  <Glass interactive style={[s.pill, { flexDirection: "row", gap: 7, paddingHorizontal: space(1.75) }]}>
                    <Icon d={EYE_OFF} color={theme.colors.lapis} />
                    {width >= 390 || !canListen() ? <Text variant="label">Reveal</Text> : null}
                  </Glass>
                </Pressable>
              </>
            ) : null}
            <View style={{ flex: 1 }} pointerEvents="none" />
          </>
        )}
        </TajweedUnfold>
        <Pressable accessibilityRole="switch" accessibilityLabel="Tajweed colors" accessibilityState={{ checked: tajweed }} onPress={tapTajweed}>
          <Glass interactive style={s.round}>
            <TajweedDots on={tajweed} palette={palette} />
          </Glass>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Mushaf pages. Tap for ayah by ayah" onPress={toAyahs}>
          <Glass interactive style={s.round}>
            <View style={[s.lit, { backgroundColor: theme.colors.lapisWash }]}>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path d="M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h4" stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            </View>
          </Glass>
        </Pressable>
      </View>
      )}
      {picture !== null ? <PagePicture page={picture} size={size} look={look} ground={colors.page} onDone={shared} /> : null}
      <TajweedCard rule={rule} palette={palette} onClose={() => setRule(null)} also={also} onRule={setRule} />
      <AyahCard g={held} onClose={() => setHeld(null)} />
    </View>
  );
}
