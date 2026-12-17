import { useLocalSearchParams, useRouter } from "expo-router";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, ScrollView, View, useWindowDimensions, type ViewToken } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { juzOf, useQuranType, useReaderColors } from "@/components/QuranSheets";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { count } from "@/lib/usage";
import { setMushafReturn } from "@/quran/mushafReturn";
import { PAGES, pageContent, pageRange, type PagePiece } from "@/quran/pages";
import { foldStatus } from "@/quran/status";
import { SURAHS } from "@/quran/tanzil";
import { refOf } from "@/quran/text";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { FONTS } from "@/theme/typography";
import { MARGIN, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Mushaf pages (owner, 16 Dec, item 4: a friend reads in a page view). One
  page of the Madani mushaf per screen, swiped like a book: the next page is
  to the left. Pinch to zoom (the page's own iOS scroll view), and a page
  that does not fit scrolls. Long press an ayah to open it in the reader.

  First cut: the page breaks are the mushaf's, but the text is Tanzil's laid
  out to fit the screen, not the printed 15 lines (that needs line data or
  page fonts). Only one page and its neighbours are ever drawn.
*/

const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
const HARAKAT = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const PAGE_LIST = Array.from({ length: PAGES }, (_, i) => i + 1);

const useStyles = makeStyles((t) => ({
  topBar: { position: "absolute", left: 0, right: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: MARGIN },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pill: { height: 44, borderRadius: 22, paddingHorizontal: space(2.25), alignItems: "center", justifyContent: "center", overflow: "hidden" },
  band: { alignItems: "center", paddingVertical: space(0.75), marginVertical: space(1), borderTopWidth: 1, borderBottomWidth: 1 },
  bottomBtn: { position: "absolute", right: MARGIN + 8 },
  lit: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  surahName: { fontFamily: FONTS.quran, fontSize: 24, lineHeight: 44, color: t.colors.ink, textAlign: "center" },
}));

/* A size that fills the page: about how many letters fit, harakat left out since they take no width. */
function fitSize(pieces: PagePiece[], width: number, height: number): number {
  let letters = 0;
  let heads = 0;
  for (const p of pieces) {
    if (p.kind === "ayah") letters += p.text.replace(HARAKAT, "").length + 4;
    else heads += p.basmala ? 2 : 1;
  }
  const room = Math.max(1, height - heads * 96);
  const size = Math.sqrt((width * room) / Math.max(1, letters * 0.5 * 2.0));
  return Math.max(15, Math.min(30, Math.floor(size)));
}

const Page = memo(function Page({ page, width, height, top, bottom }: { page: number; width: number; height: number; top: number; bottom: number }) {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const colors = useReaderColors();
  const type = useQuranType();
  const events = useQuranStatus((st) => st.events);
  const maps = useMemo(() => foldStatus(events), [events]);
  const pieces = useMemo(() => pageContent(page), [page]);
  const pad = MARGIN;
  const size = fitSize(pieces, width - pad * 2, height - top - bottom - space(6));
  const quran = { fontFamily: type.fontFamily, fontSize: size, lineHeight: Math.round(size * 1.95), color: colors.ink, textAlign: "justify" as const, writingDirection: "rtl" as const };
  const first = pieces.find((x) => x.kind === "ayah");
  const juz = first && first.kind === "ayah" ? juzOf(first.index) : 1;
  const surahs = [...new Set(pieces.filter((x) => x.kind === "ayah").map((x) => (x.kind === "ayah" ? x.surah : 0)))];
  const markColor = (g: number) => (maps.understood[g] ? theme.colors.verdigris : maps.memorized[g] ? theme.colors.saffron : colors.soft);

  /* Ayahs between surah titles run on as one paragraph. */
  const blocks: ({ kind: "head"; piece: PagePiece & { kind: "surah" } } | { kind: "text"; ayahs: (PagePiece & { kind: "ayah" })[] })[] = [];
  for (const p of pieces) {
    if (p.kind === "surah") blocks.push({ kind: "head", piece: p });
    else {
      const last = blocks[blocks.length - 1];
      if (last?.kind === "text") last.ayahs.push(p);
      else blocks.push({ kind: "text", ayahs: [p] });
    }
  }

  return (
    <ScrollView
      style={{ width, height }}
      contentContainerStyle={{ minHeight: height, paddingTop: top, paddingBottom: bottom, paddingHorizontal: pad, justifyContent: "center" }}
      maximumZoomScale={3}
      minimumZoomScale={1}
      bouncesZoom
      showsVerticalScrollIndicator={false}
      accessibilityLabel={`Page ${page}`}
    >
      <Text variant="label" style={{ color: colors.soft, textAlign: "center", marginBottom: space(1) }}>
        {`${surahs.map((n) => SURAHS[n - 1].en).join(", ")} · Juz ${juz}`}
      </Text>
      {blocks.map((b, k) =>
        b.kind === "head" ? (
          <View key={`h${k}`}>
            <View style={[s.band, { borderColor: colors.rule }]}>
              <Text selectable={false} style={[s.surahName, { color: colors.ink }]}>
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
              <Text
                key={a.index}
                selectable={false}
                /* No grey box while a finger is down (iOS draws one on pressable text). */
                suppressHighlighting
                onLongPress={() => {
                  haptics.hold();
                  /* Back to the reader, which goes to this ayah (src/quran/mushafReturn.ts). */
                  setMushafReturn({ surah: a.surah, ayah: a.ayah });
                  if (router.canGoBack()) router.back();
                  else router.replace(`/surah/${a.surah}?ayah=${a.ayah}`);
                }}
              >
                {a.text}
                <Text selectable={false} style={{ color: markColor(a.index) }}>{` ﴿${toArabicDigits(a.ayah)}﴾ `}</Text>
              </Text>
            ))}
          </Text>
        ),
      )}
      <Text variant="label" style={{ color: colors.soft, textAlign: "center", marginTop: space(1.5) }}>
        {toArabicDigits(page)}
      </Text>
    </ScrollView>
  );
});

export default function Mushaf() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useReaderColors();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ page?: string }>();
  const start = Math.min(PAGES, Math.max(1, Number(params.page) || 1));
  const [page, setPage] = useState(start);
  const pageRef = useRef(page);
  pageRef.current = page;
  const setLastRead = usePrefs((st) => st.setLastRead);
  const setReader = usePrefs((st) => st.setReader);
  /* The same page button as the reader's bar, in the same place: the next tap is the flowing page (owner, 17 Dec). */
  const toFlow = () => {
    haptics.select();
    /* A translation or word layer needs one ayah per row: with one on, this goes back to it as it was. */
    if (usePrefs.getState().readerView === "arabic") setReader({ layout: "flow" });
    const { surah, ayah } = refOf(pageRange(pageRef.current)[0]);
    if (router.canGoBack()) {
      /* Not turned a page: the reader keeps the ayah it was on. */
      if (pageRef.current !== start) setMushafReturn({ surah, ayah });
      router.back();
    } else router.replace(`/surah/${surah}?ayah=${ayah}`);
  };
  const counted = useRef(false);
  if (!counted.current) {
    counted.current = true;
    count("mushaf:open");
  }

  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken<number>[] }) => {
    const v = viewableItems[0]?.item;
    if (typeof v === "number") {
      setPage(v);
      /* A page turned to: the reader goes to its first ayah on coming back. */
      if (v === start) return;
      const { surah, ayah } = refOf(pageRange(v)[0]);
      setMushafReturn({ surah, ayah });
      setLastRead({ surah, ayah });
    }
  }).current;

  const top = insets.top + 44 + space(2);
  /* Room for the page button, so it never covers the text. */
  const bottom = insets.bottom + space(1.5) + 44 + space(1);
  const renderItem = useCallback(({ item }: { item: number }) => <Page page={item} width={width} height={height} top={top} bottom={bottom} />, [width, height, top, bottom]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <FlatList
        data={PAGE_LIST}
        keyExtractor={String}
        horizontal
        inverted
        pagingEnabled
        renderItem={renderItem}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        initialScrollIndex={start - 1}
        initialNumToRender={1}
        windowSize={3}
        maxToRenderPerBatch={1}
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
      />
      <View style={[s.topBar, { top: insets.top + space(1) }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/read"))}>
          <Glass interactive style={s.round}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Path d="M15 6l-6 6 6 6" stroke={theme.colors.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </Glass>
        </Pressable>
        <Glass style={s.pill}>
          <Text variant="label">{`Page ${page} of ${PAGES}`}</Text>
        </Glass>
        <View style={{ width: 44 }} />
      </View>
      <View style={[s.bottomBtn, { bottom: insets.bottom + space(1.5) }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="Mushaf pages. Tap for the flowing page" onPress={toFlow}>
          <Glass interactive style={s.round}>
            <View style={[s.lit, { backgroundColor: theme.colors.lapisWash }]}>
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path d="M6 3.5h12v17H6zM9 8h6M9 12h6M9 16h4" stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
              </Svg>
            </View>
          </Glass>
        </Pressable>
      </View>
    </View>
  );
}
