import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Fragment, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { ActionSheetIOS, Alert, FlatList, Platform, Pressable, View, useWindowDimensions, type ViewToken } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { arabicLine } from "@/lib/arabicLine";
import { AyahPlay } from "@/components/AyahPlay";
import { AyahZoom, BULB } from "@/components/AyahZoom";
import { VowelNotes, RecitedAyah } from "@/components/RecitedAyah";
import { ShareSheet } from "@/components/ShareSheet";
import { GuideButton, PageTip } from "@/components/PageTip";
import { Glass } from "@/components/Glass";
import { AlongBar } from "@/components/AlongBar";
import { QuickBar } from "@/components/QuickBar";
import { ColouredAyah, HeardColouredAyah } from "@/components/ColouredAyah";
import { TajweedCard } from "@/components/TajweedRules";
import { plain } from "@/quran/mushafPage";
import type { RuleCard } from "@/quran/tajweedRules";
import { useFontsReady } from "@/theme/lazyFonts";
import { HeardAyah } from "@/components/HeardAyah";
import { RepeatPicker } from "@/components/RepeatPicker";
import { AboutSurah } from "@/components/AboutSurah";
import { FootnoteSheet, TranslationLine, WordGrid, type FootnoteRef } from "@/components/QuranLayers";
import { NavigateSheet, ViewSheet, juzOf, useQuranType, useReaderColors } from "@/components/QuranSheets";
import { spot } from "@/lib/guide";
import { ReaderRow, type RowItem } from "@/components/ReaderRow";
import { SpeedButton } from "@/components/SpeedButton";
import { SpokenButton } from "@/components/SpokenButton";
import { haptics } from "@/lib/haptics";
import { PinGlyph } from "@/components/PinGlyph";
import { getRecitation, pauseRecitation, resumeRecitation, stopRecitation, useRecitation } from "@/lib/recitation";
import { Text } from "@/components/Text";
import { WORDS_MAP_ATTRIBUTION, wordsMap } from "@/data/wordsMap";
import { translationName, type QfChapter } from "@/quran/qf";
import { surahDownload, useRecitationDownloads } from "@/quran/offlineAudio";
import { follow as followNote, type Followed } from "@/quran/footnotes";
import { chapterFromDisk, loadChapter, loadVerseTranslations, prefetchChapters, quranApiConfigured } from "@/quran/remote";
import { reciterName } from "@/quran/reciters";
import { ReciterSheet } from "@/settings/ReciterPicker";
import { askKeepSurah, askRemoveSurah } from "@/settings/surahDownload";
import { canListen, listen, prepareListen } from "@/quran/listen";
import { onMushafLeave, takeMushafReturn } from "@/quran/mushafReturn";
import { useSurahWords, warmMushaf } from "@/quran/mushafText";
import { PAGE_START_SET, pageOf } from "@/quran/pages";
import { SURAHS } from "@/quran/tanzil";
import { useVoiceChange } from "@/quran/useVoiceChange";
import { useIndopak, withScript, wordsIn } from "@/quran/indopak";
import { withStops } from "@/quran/stops";
import { surahForDisplay } from "@/quran/text";
import { localToday } from "@/state/barakah";
import { AyahPicker } from "@/components/AyahPicker";
import { useTranslationId } from "@/quran/written";
import { nextStep, readerStep, usePrefs, type ReaderStep } from "@/state/prefs";
import { MemorizeTestSheet, type TestRange } from "@/components/MemorizeTest";
import { CelebrationReplay } from "@/components/ReplayCelebration";
import { useMarkMemorized } from "@/quran/useMarkMemorized";
import { passedAndGood, useQuranStatus, useStatusMaps } from "@/state/quranStatus";
import { useWordsCoverage } from "@/state/wordsKnown";
import { canRecite } from "@/recite/native";
import { ayahKey } from "@/recite/marks";
import { useAlong } from "@/recite/useAlong";
import { passageFrom } from "@/state/revision";
import { heardLook } from "@/theme/heardLook";
import { TAJWEED, withAlpha } from "@/theme/tokens";
import { FONTS, QURAN_FONTS } from "@/theme/typography";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { useReadingTime } from "@/lib/timeSpent";
import { count } from "@/lib/usage";

/*
  The reader.

  A root stack screen rather than one nested in the Read tab, so Back returns
  to wherever it was opened from: the surah list, search, or the Map.

  The Arabic is the Tanzil Uthmani text, verbatim (owner approved for Read
  until Quran Foundation sync). It is always shown with its harakat, in the
  Quran face, never through the harakat setting, and never selectable. There
  is no English yet: The Clear Quran only comes through Quran Foundation, and
  Tanzil's translations are licensed for non-commercial use only.

  Tap an ayah and a Liquid Glass bar floats up from the bottom: memorized,
  understood, bookmark, share. The page itself follows the reading view: the
  script, size, spacing, tone (app, paper, sepia, night), ayah by ayah or a
  flowing page, alignment, and whether numbers and marks show. The surah and juz pill at the top opens the navigator; Aa opens the
  reading view. The controls float on glass over the page and never hold the
  text itself. Statuses live in the device event log (src/state/quranStatus).
  Everything here is on the phone, so it works offline.

  Listen (the owner, 14 Dec 2026): the whole surah recited, ayah after ayah,
  from the top (Listen under the title) or from any ayah (long press it,
  then Listen from here). The word being recited is lit and its ayah kept in view,
  and a small player at the bottom pauses or stops it. A downloaded surah
  plays from the phone; otherwise it streams. One recitation at a time for
  the whole app (src/lib/recitation.ts); reciting along ends it, and leaving
  the reader stops it.

  Once the learner has started Quranic Words, each ayah says how many of its
  words they know, and the known words carry a faint teal underline (the
  ayah by ayah layout with the plain Arabic only; the flowing page and the
  word grid stay as they are). Worked out once per surah and knowledge
  change, never per render of an ayah.
*/

type AyahWords = { known: number; total: number; tokens: { text: string; known: boolean }[] | null };

const FLOW_CHUNK = 8;

const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.paper },
  topBar: { position: "absolute", left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: space(0.5), paddingHorizontal: MARGIN },
  topSide: { flexGrow: 1, flexBasis: 2 * TOP_BUTTON + 6 },
  round: { width: TOP_BUTTON, height: TOP_BUTTON, borderRadius: TOP_BUTTON / 2, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pill: { height: 40, borderRadius: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pillName: { flexShrink: 1, height: 40, justifyContent: "center" },
  step: { width: STEP, height: 40, alignItems: "center", justifyContent: "center" },
  toolbar: { flexDirection: "row", alignItems: "center", alignSelf: "center", borderRadius: RADIUS.pill, padding: 4, gap: 2, overflow: "hidden" },
  toolLabel: { paddingHorizontal: space(1.25) },
  bottomBar: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: space(1) },
  tool: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: space(1), paddingHorizontal: space(1.5), borderRadius: RADIUS.pill },
  /* May narrow a little: the ayah bar is about 360 points, the room on a 375 wide phone is 359, and less with larger text, where the cross at its end was cut. */
  iconTool: { width: 38, height: 42, flexShrink: 1, alignItems: "center", justifyContent: "center", borderRadius: RADIUS.pill },
  named: { width: 64, height: 42, alignItems: "center", justifyContent: "center", gap: 1, borderRadius: RADIUS.pill },
  name: { fontSize: 10, lineHeight: 13 },
  head: { alignItems: "center", gap: space(0.5), paddingTop: space(1), paddingBottom: space(3) },
  surahAr: { fontFamily: FONTS.quran, fontSize: 40, lineHeight: 76, color: t.colors.ink, textAlign: "center" },
  headTight: { paddingTop: 0, paddingBottom: 0 },
  surahTight: { lineHeight: 60 },
  footTight: { paddingVertical: 0, paddingTop: space(1), gap: space(1) },
  /* Room under the line for the dots of its last letter, which iOS cut off; the space below stays as it was. */
  basmala: { paddingTop: space(2), paddingBottom: 14, marginBottom: -14 },
  ayah: {
    paddingVertical: space(2),
    paddingHorizontal: space(1),
    borderRadius: RADIUS.card,
    gap: space(1),
  },
  /* The status line sits centred, small and faint under the ayah; the number keeps the right edge (the owner, 13 Dec 2026). */
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 30 },
  chips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", flexShrink: 1, gap: space(0.75), opacity: 0.5, paddingHorizontal: 64 },
  chip: { flexDirection: "row", alignItems: "center", gap: 3 },
  chipText: { fontSize: 10.5, lineHeight: 14, letterSpacing: 0.2 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  loop: { position: "absolute", left: 0, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  marker: {
    position: "absolute",
    right: 0,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: t.colors.saffron,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  rule: { height: 1, backgroundColor: t.colors.rule, marginHorizontal: space(1) },
  foot: { alignItems: "center", gap: space(1.5), paddingVertical: space(4) },
  next: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: t.colors.rule,
    backgroundColor: t.colors.surface,
    paddingVertical: space(1.25),
    paddingHorizontal: space(3),
  },
}));

/* Text that takes the place of the same text in other colours: it settles in rather than switching (owner, 17 Dec). */
function Softly({ on, children }: { on: boolean; children: ReactNode }) {
  const o = useSharedValue(on ? 0.3 : 1);
  useEffect(() => {
    o.value = withTiming(1, { duration: 420 });
  }, [o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function Icon({ d, color, size = 18 }: { d: string; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/* An arrow in the top pill, to the surah before or after. At either end of the Quran it stays, dim, so the name keeps its place. */
function SurahStep({ to, back = false, color, onGo }: { to: number; back?: boolean; color: `#${string}`; onGo: (surah: number) => void }) {
  const s = useStyles();
  const surah = SURAHS[to - 1];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={surah ? `${back ? "Previous" : "Next"} surah, ${surah.en}` : `No ${back ? "previous" : "next"} surah`}
      accessibilityState={{ disabled: !surah }}
      disabled={!surah}
      hitSlop={{ top: 6, bottom: 6, [back ? "left" : "right"]: 4 }}
      onPress={() => onGo(to)}
      style={s.step}
    >
      <Icon d={back ? "M14.5 7l-5 5 5 5" : "M9.5 7l5 5-5 5"} color={surah ? color : withAlpha(color, 0.25)} size={20} />
    </Pressable>
  );
}

/* The name and juz as they fit between the arrows: a little smaller for a long name, and on a narrow phone the name alone rather than a cut line. */
function pillTitle(name: string, juz: number, width: number, fontScale: number): { text: string; size?: number } {
  const room = width - 2 * MARGIN - 2 * (2 * TOP_BUTTON + 6) - 2 * space(0.5) - 2 * STEP;
  const full = `${name}, Juz ${juz}`;
  const fits = (text: string, size: number) => text.length * size * 0.52 * fontScale <= room;
  if (fits(full, 13)) return { text: full };
  if (fits(full, 12)) return { text: full, size: 12 };
  return fits(name, 13) ? { text: name } : { text: name, size: 12 };
}

/* Two arrows chasing each other: repeat. */
const LOOP = "M17 2.5l3.5 3.5L17 9.5M3.5 11.5V10a4 4 0 0 1 4-4h13M7 21.5L3.5 18 7 14.5M20.5 12.5V14a4 4 0 0 1-4 4h-13";

const TOP_BAR = 44;
/* What a short surah's page gives up in empty space to fit the screen (headTight, surahTight, footTight). */
const TIGHT = space(4) + 16 + space(7.5);
/* So few ayahs that the list always holds them all. */
const FEW = 10;
/* The round buttons at the top. */
const TOP_BUTTON = 38;
/* The arrows in the top pill. */
const STEP = 26;
/* How many ayahs are above one that opens in the middle. */
const ABOVE = 3;
/* The bottom bar's height (QuickBar's bubble and padding), for the listening player above it. */
const BAR_H = 48;

/* An ayah of the flowing page in the IndoPak script: the sign that ends it takes the colour our own number has in the other scripts. */
function EndedAyah({ text, color }: { text: string; color?: string }) {
  const at = text.lastIndexOf(" \u06df");
  if (at < 0 || !color) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <Text selectable={false} style={{ color, fontFamily: QURAN_FONTS.indopak.family }}>
        {text.slice(at)}
      </Text>
    </>
  );
}

/* Where a surah was left: a pinned place first, then the last one read, else its top. */
function leftAt(n: number): number | null {
  const { pins, surahPos } = usePrefs.getState();
  const pinned = pins?.[n];
  if (pinned && pinned >= 1 && pinned <= SURAHS[n - 1].ayahs) return pinned;
  const left = surahPos?.[n];
  return left && left > 1 && left <= SURAHS[n - 1].ayahs ? left : null;
}

/* A step to the next surah waits this long at most for its translation, so the page is drawn once and not twice. */
const STEP_WAIT_MS = 350;

export default function SurahReader() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ n: string; ayah?: string; top?: string; stay?: string }>();
  /*
    Every opening of the Quran starts on the Arabic with its translation,
    ayah by ayah (owner, 20 Dec: "always. as default"). `stay` is a move
    within the reader (the next surah, back from the mushaf pages), which
    keeps what the reader chose.
  */
  const [fresh] = useState(() => params.stay !== "1");
  useLayoutEffect(() => {
    if (!fresh) return;
    const st = usePrefs.getState();
    if (st.readerView !== "translation" || st.readerWords) st.setReaderView("translation");
    if (st.reader?.layout === "flow") st.setReader({ layout: "ayah" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const n = Math.min(114, Math.max(1, Number(params.n) || 1));
  const targetAyah = params.ayah ? Number(params.ayah) : null;
  /* Where to open: the ayah asked for, else where this surah was left, else
     the top. Read once, on opening. */
  const [startAyah, setStartAyah] = useState<number | null>(() => targetAyah || leftAt(n));
  const meta = SURAHS[n - 1];
  /* Opened at an ayah asked for by itself, not where you left off (`top`). Read once, on opening. */
  const [centred, setCentred] = useState(() => targetAyah !== null && targetAyah >= 1 && targetAyah <= meta.ayahs && !params.top && (fresh || usePrefs.getState().reader?.layout !== "flow"));

  /* The chosen script: the IndoPak text once it is on the phone, else the Uthmani. */
  const { script } = useIndopak(n, usePrefs((st) => st.reader)?.font === "indopak");
  const { basmala, ayahs } = useMemo(() => script ?? surahForDisplay(n), [script, n]);
  /* Each ayah's words as shown: with the stop signs of the printed mushaf after them (a friend's ask, 28 Dec). The IndoPak text has its own. */
  const shown = useMemo(() => ayahs.map((text, i) => (script ? wordsIn(text) : withStops(wordsIn(text), meta.start + i))), [script, ayahs, meta.start]);
  const coverage = useWordsCoverage();
  const ayahWords = useMemo<(AyahWords | null)[] | null>(() => {
    const p = coverage ? wordsMap() : null;
    if (!coverage || !p) return null;
    return ayahs.map((text, i) => {
      const g = meta.start + i;
      const a = p.ayahStart[g];
      const total = p.ayahStart[g + 1] - a;
      /* Only where the table's words are the reader's words, one to one. */
      if (!p.aligned[g]) return null;
      const parts = wordsIn(text);
      if (parts.length !== total) return null;
      const known = coverage.ayahKnown[g];
      return {
        known,
        total,
        tokens: known > 0 ? shown[i].map((t, j) => ({ text: t, known: coverage.words[a + j] === 1 })) : null,
      };
    });
  }, [coverage, ayahs, shown, meta.start]);
  const setAyah = useQuranStatus((st) => st.setAyah);
  const setSurah = useQuranStatus((st) => st.setSurah);
  const markMemorized = useMarkMemorized();
  /* The memorization test, on its own sheet over the reader (owner, 15 Dec). */
  const [test, setTest] = useState<TestRange | null>(null);
  const [replay, setReplay] = useState(false);
  const setLastRead = usePrefs((st) => st.setLastRead);
  const pin = usePrefs((st) => st.pins?.[n]);
  const setPin = usePrefs((st) => st.setPin);
  const bookmarks = usePrefs((st) => st.bookmarks);
  const toggleBookmark = usePrefs((st) => st.toggleBookmark);
  const logRead = usePrefs((st) => st.logRead);
  const maps = useStatusMaps();
  const colors = useReaderColors();
  const type = useQuranType(undefined, !!script);
  const look = type.look;
  /* The bar shows the choice at once; the page follows after a short fade (see below). */
  const readerView = usePrefs(readerStep);
  /* What the page shows, as one string: "flow" (the flowing page, always Arabic alone), "arabic",
     or one of the Translate button's steps. */
  const chosenView = look.layout === "flow" ? "flow" : readerView;
  const [view, setShownView] = useState<"flow" | ReaderStep>(fresh ? "translation" : chosenView);
  const setReaderView = usePrefs((st) => st.setReaderView);
  const setReader = usePrefs((st) => st.setReader);
  const barHidden = usePrefs((st) => st.readerBarHidden) === true;
  const setBarHidden = usePrefs((st) => st.setReaderBarHidden);
  const translationId = useTranslationId();
  const ownTranslation = usePrefs((st) => st.translationId) ?? 20;
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  /* Offline recitation for this surah, if the learner downloaded it. */
  useRecitationDownloads();
  const dl = surahDownload(n, reciterId, meta.ayahs);
  const keepsAll = usePrefs((st) => st.offlineAudio) === true;

  /* Layers from Quran Foundation, loaded per surah and kept offline. */
  const wantsLayers = view !== "arabic" && view !== "flow" && quranApiConfigured();
  /* With the surah it belongs to: stepping to the next one never shows the last one's. */
  const [loadedQf, setLoadedQf] = useState<{ n: number; c: QfChapter } | null>(null);
  const qf = loadedQf?.n === n ? loadedQf.c : null;
  const [qfState, setQfState] = useState<"idle" | "loading" | "error">("idle");
  const [footnote, setFootnote] = useState<FootnoteRef | null>(null);
  /* About this surah, open in the header. It folds open and shut in place (src/components/Fold.tsx). */
  const [aboutOf, setAbout] = useState<number | null>(null);
  const about = aboutOf === n;
  const [reciters, setReciters] = useState(false);
  const toggleAbout = () => {
    setAbout(about ? null : n);
  };
  /* Where a note that only points elsewhere points to. */
  const [followed, setFollowed] = useState<Followed[] | undefined>();
  useEffect(() => {
    setFollowed(undefined);
    const text = footnote && qf?.footnotes[footnote.id];
    if (!footnote || !text) return;
    let on = true;
    followNote(footnote, text, (s) => chapterFromDisk(s, translationId, reciterId)).then(
      (f) => on && setFollowed(f),
      () => undefined,
    );
    return () => {
      on = false;
    };
  }, [footnote, qf, translationId, reciterId]);
  /* The long-press zoom, and whether its layers are loading. */
  const [zoom, setZoom] = useState<number | null>(null);
  /* The ayah whose number was tapped: the way to another opens on it. */
  const [picking, setPicking] = useState<number | null>(null);
  /* The share sheet: which ayah, kept while it slides away, and whether it is up. */
  const [shareAt, setShareAt] = useState(1);
  const [sharing, setSharing] = useState(false);
  /* Tapping an ayah steps that ayah on as the Translate button steps the
     page, until it is back to what the page shows. The layers are
     loaded with the surah, whatever the view, so a tap never waits, and the
     next surah is fetched behind it. */
  const reciting = useRef(false);
  const [reveal, setReveal] = useState<Record<number, ReaderStep>>({});
  const cycle = (ayah: number) => {
    /* Reciting: the page is Arabic, or Arabic and translation, from the bar alone. */
    if (reciting.current) return;
    setReveal((r) => {
      const next = { ...r };
      const page = view === "flow" ? "arabic" : view;
      const to = nextStep(r[ayah] ?? page);
      if (to === page) delete next[ayah];
      else next[ayah] = to;
      return next;
    });
  };
  useEffect(() => setReveal({}), [n, view]);
  /* A tapped ayah's translation on its own, fetched at once while the whole
     surah (words, transliteration, audio) is still on its way. A long surah
     takes seconds; one ayah takes a moment, and is kept on the phone. */
  const [quick, setQuick] = useState<Record<string, string>>({});
  useEffect(() => {
    if (qf || !quranApiConfigured()) return;
    const keys = Object.keys(reveal).map((a) => `${n}:${a}`).filter((k) => quick[k] === undefined);
    if (keys.length === 0) return;
    let alive = true;
    loadVerseTranslations(keys, translationId).then((c) => {
      if (alive) setQuick((q) => ({ ...q, ...Object.fromEntries(keys.filter((k) => c[k]).map((k) => [k, c[k]])) }));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal, qf, n, translationId]);
  const [openings, setOpening] = useState<{ id: number; text: string } | null>(null);
  const opening = openings?.id === translationId ? openings : null;
  useEffect(() => {
    if (!basmala || !wantsLayers) return;
    let alive = true;
    void loadVerseTranslations(["1:1"], translationId).then((c) => {
      if (alive && c["1:1"]) setOpening({ id: translationId, text: c["1:1"] });
    });
    return () => {
      alive = false;
    };
  }, [basmala, wantsLayers, translationId]);
  const needLayers = quranApiConfigured();
  useEffect(() => {
    if (!needLayers) return;
    let alive = true;
    setQfState("loading");
    loadChapter(n, translationId, reciterId)
      .then((c) => {
        if (!alive) return;
        setLoadedQf({ n, c });
        setQfState("idle");
        void prefetchChapters([n + 1, n - 1], translationId, reciterId);
      })
      .catch(() => alive && setQfState("error"));
    return () => {
      alive = false;
    };
  }, [needLayers, n, translationId, reciterId]);

  /* Listening: the surah recited from an ayah to the end. */
  const listens = canListen();
  const rec = useRecitation();
  const listening = rec && rec.mode !== "ayah" && rec.surah === n ? rec : null;
  /* What the player below is for: that, or one ayah played by itself (owner, 28 Dec), except from the card over the page, which has its own. */
  const bar = listening ?? (rec && rec.surah === n && zoom === null ? rec : null);
  /* 0 is the basmala before ayah 1, which is lit in the header. */
  const listenAyah = listening?.ayah ?? null;
  /* The ayah lit: the one the surah is on, or one played alone from its own play button. */
  const heardAyah = listenAyah ?? (rec && rec.mode === "ayah" && rec.surah === n ? rec.ayah : null);
  const repeat = listening?.mode === "loop" ? { from: listening.from, to: listening.last } : null;
  const repeats = (ayah: number) => repeat !== null && ayah >= repeat.from && ayah <= repeat.to;
  const [repeatOpen, setRepeatOpen] = useState(false);
  if (repeatOpen && !repeat) setRepeatOpen(false);
  const listenAt = bar ? (bar.ayah === 0 ? "" : repeat && repeat.to > repeat.from ? `${n}:${repeat.from}-${repeat.to}` : `${n}:${bar.ayah}`) : "";
  /* Asked for on opening, so Listen starts at once (src/quran/listen.ts). */
  useEffect(() => prepareListen(n, translationId, reciterId), [n, translationId, reciterId]);
  const repeatRange = (from: number, to: number) => {
    count("reader:loop");
    listen("loop", n, from, to, { translationId, reciterId });
  };
  /* One ayah over and over (owner, 17 Dec: a loop button on each ayah); the same button stops it. The player's pill picks a longer run. */
  const loopOne = (ayah: number) => {
    haptics.select();
    if (repeats(ayah)) return stopRecitation();
    repeatRange(ayah, ayah);
  };
  const listenFrom = (ayah: number) => {
    haptics.select();
    setSelected(null);
    listen("surah", n, ayah, meta.ayahs, { translationId, reciterId });
  };
  useVoiceChange((at) => {
    if (at.surah !== n) return;
    if (at.mode === "loop") listen("loop", n, at.from, at.last, { translationId, reciterId });
    else listen("surah", n, Math.max(1, at.ayah), meta.ayahs, { translationId, reciterId });
  });
  /* A new surah, or leaving the reader, stops it. */
  useEffect(
    () => () => {
      const at = getRecitation();
      /* An ayah played from this page stops with it too; one from elsewhere is not this page's to stop. */
      if (at && (at.mode !== "ayah" || at.surah === n)) stopRecitation();
    },
    [n],
  );

  const flow = view === "flow";

  /* Flowing layout groups ayahs into paragraphs so a long surah stays one
     scrollable list rather than one enormous text node. */
  const rows = useMemo(() => ayahs.map((_, i) => i), [ayahs]);
  const chunks = useMemo(() => {
    const out: number[][] = [];
    /* A new paragraph where a mushaf page begins; a page's ayahs split evenly, so none is left over alone. */
    for (let from = 0; from < ayahs.length; ) {
      let to = from + 1;
      while (to < ayahs.length && !PAGE_START_SET.has(meta.start + to)) to++;
      const parts = Math.ceil((to - from) / FLOW_CHUNK);
      for (let p = 0; p < parts; p++) {
        const a = from + Math.round(((to - from) * p) / parts);
        const b = from + Math.round(((to - from) * (p + 1)) / parts);
        out.push(Array.from({ length: b - a }, (_, k) => a + k));
      }
      from = to;
    }
    return out;
  }, [ayahs.length, meta.start]);
  const chunkOf = useMemo(() => {
    const at: number[] = [];
    chunks.forEach((c, k) => c.forEach((i) => (at[i] = k)));
    return at;
  }, [chunks]);
  const rowOf = (ayah: number) => (flow ? (chunkOf[ayah - 1] ?? 0) : ayah - 1);

  /*
    Opening a long surah at an ayah (a search result, or where you left off):
    the list begins at that ayah, so it is at the top with nothing scrolled,
    and earlier ones are added above it only once a finger moves the page
    (maintainVisibleContentPosition keeps it still), then more as you go up. It used to begin
    three ayahs up and scroll down while more were being added above and the
    translations came in, and 59:10 opened at 59:6 (owner, 17 Dec).
    fromAyah is the first ayah the list holds; list indexes are rows from
    there. scrollRow takes a row of the whole surah and widens the list first
    if that row is above it.
  */
  const [fromAyah, setFromAyah] = useState(() => (meta.ayahs <= FEW ? 1 : Math.max(1, (startAyah ?? 1) - (centred ? ABOVE : 0))));
  /*
    An ayah asked for by itself (today's ayah, a search result) sits in the
    middle of the page with the ones around it (owner, 17 Dec); where you left
    off still opens at the top. It is put back in the middle each time a row
    changes height (its translation arriving), until a finger moves the page.
  */
  const focus = useRef<number | null>(centred ? targetAyah : null);
  const focusH = useRef(0);
  const missed = useRef(false);
  const centre = () => {
    const a = focus.current;
    if (a === null || moved.current || focusH.current === 0 || a < fromRef.current + 1) return;
    if (!stillRef.current) {
      const from = insets.top + TOP_BAR + space(1);
      const room = screenH - (insets.bottom + space(1.5) + BAR_H) - from;
      missed.current = false;
      list.current?.scrollToIndex({ index: a - 1 - fromRef.current, viewPosition: 0, viewOffset: from + Math.max(0, (room - focusH.current) / 2), animated: false });
      /* The rows above are not measured yet: tried again below, still out of sight. */
      if (missed.current) return;
    }
    if (hidden.current) {
      hidden.current = false;
      fade.value = withDelay(60, withTiming(1, { duration: 280 }));
    }
  };
  const fromRow = rowOf(fromAyah);
  const allRows = flow ? chunks : rows;
  const data = useMemo(() => (fromRow > 0 ? allRows.slice(fromRow) : allRows), [allRows, fromRow]);
  const fromRef = useRef(fromRow);
  fromRef.current = fromRow;
  const rowOfRef = useRef(rowOf);
  rowOfRef.current = rowOf;
  const chunksRef = useRef(chunks);
  chunksRef.current = chunks;
  const waiting = useRef<{ row: number; viewPosition: number; animated: boolean; viewOffset?: number } | null>(null);
  /*
    A surah that fits the screen stays still (owner, 17 Dec: Al-Faatiha is
    one page, nothing to scroll). Its empty space is tightened a little if
    that is what it takes. Measured without the room left under the list, so
    neither change feeds back into it. The player may cover the footer, never
    an ayah: then it scrolls.
  */
  const { height: screenH, width, fontScale } = useWindowDimensions();
  const [measured, setMeasured] = useState({ n: 0, core: Infinity });
  const core = measured.n === n ? measured.core : Infinity;
  const [footH, setFootH] = useState(0);
  const clear = insets.bottom + space(1.5) + BAR_H;
  const room = screenH - clear;
  const tight = core > room && core - TIGHT <= room;
  const shownCore = tight ? core - TIGHT : core;
  const still = fromRow === 0 && shownCore <= room && (!bar || shownCore - footH <= room - BAR_H - space(1));
  const bottomPad = still ? clear : insets.bottom + space(14) + (bar ? BAR_H + space(1) : 0);
  const laid = useRef({ pad: bottomPad, tight });
  laid.current = { pad: bottomPad, tight };
  const stillRef = useRef(still);
  stillRef.current = still;
  useEffect(() => {
    if (still) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [still]);
  const scrollRow = (row: number, o: { viewPosition: number; animated: boolean; viewOffset?: number }) => {
    if (stillRef.current) return;
    if (row < fromRef.current) {
      waiting.current = { row, ...o };
      setFromAyah(1);
      return;
    }
    list.current?.scrollToIndex({ index: row - fromRef.current, ...o });
  };
  useEffect(() => {
    const w = waiting.current;
    if (!w || fromRow !== 0) return;
    waiting.current = null;
    const id = requestAnimationFrame(() => list.current?.scrollToIndex({ index: w.row, viewPosition: w.viewPosition, viewOffset: w.viewOffset, animated: w.animated }));
    return () => cancelAnimationFrame(id);
  }, [fromRow]);
  /* Whether a finger has moved this list yet. Until then nothing goes above the ayah it opened at. */
  const moved = useRef(false);
  const earlier = () => {
    if (!moved.current || fromRef.current <= 0) return;
    const row = Math.max(0, fromRef.current - (flow ? 3 : 15));
    setFromAyah(flow ? (chunksRef.current[row]?.[0] ?? 0) + 1 : row + 1);
  };

  const list = useRef<FlatList<number | number[]>>(null);
  const [highlight, setHighlight] = useState<number | null>(targetAyah);
  const [selected, setSelected] = useState<number | null>(null);
  const [lastVisible, setVisibleAyah] = useState(startAyah ?? 1);
  /* Never past the end, for the one draw between a new surah and its own place. */
  const visibleAyah = Math.min(lastVisible, meta.ayahs);
  const [navOpen, setNavOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);

  /*
    Recite along: the reader follows your recitation from the ayah on screen
    to the end of the surah, the word you are on in lapis, anything to check
    underlined in clay, scrolling as you go. Heard on the phone.
  */
  const reciteReady = canRecite();
  const along = useAlong();
  const { r: follow, on: following, review, hide: followHide, start: startAlong, leave: leaveAlong } = along;
  reciting.current = following || review;
  /* While reciting, and checking it after: with the translation or without (owner, 17 Dec). It starts as the page was. */
  const [withTranslation, setWithTranslation] = useState<boolean | null>(null);
  useEffect(() => {
    if (!following && !review) setWithTranslation(null);
  }, [following, review]);
  const translated = withTranslation ?? view !== "arabic";
  const followFrom = along.passage?.fromAyah ?? null;
  const toggleFollow = (hide = false) => {
    if (following) return void along.stop();
    /* No model yet: the recite screen offers the download. */
    if (follow.model.kind !== "ready")
      return router.push(`/recite?surah=${n}&from=${visibleAyah}&to=${Math.min(meta.ayahs, visibleAyah + 4)}${hide ? "" : "&hide=0"}`);
    haptics.hold();
    setSelected(null);
    startAlong({ surah: n, fromAyah: visibleAyah, toAyah: meta.ayahs }, hide);
  };
  /* A new surah, or leaving the reader, ends reciting along. */
  useEffect(() => leaveAlong, [n, leaveAlong]);
  const followAyah = following && follow.word && follow.word.surah === n ? follow.word.ayah : null;
  /* Ayahs drawn word by word while reciting along (from where you started on), and afterwards the ones with words to check. */
  const marksIn = (ayah: number) => follow.shownMarks.filter((m) => ayahKey(m.at) === `${n}:${ayah}`);
  const recited = (ayah: number) => (following ? followFrom !== null && ayah >= followFrom : review && marksIn(ayah).length > 0);
  const recitedProps = (ayah: number) => ({
    words: shown[ayah - 1],
    current: followAyah === ayah ? (follow.word?.word ?? null) : null,
    marks: marksIn(ayah),
    hide: following && followHide,
    heard: along.seen[`${n}:${ayah}`] ?? 0,
  });
  /* "2 words to check" under an ayah: slips of memory. A vowel heard wrong is named, in its own line. */
  const checkLine = (ayah: number) => {
    if (!recited(ayah)) return null;
    const k = new Set(marksIn(ayah).filter((m) => m.kind !== "tajweed").map((m) => m.at.word)).size;
    return k > 0 ? `${k} ${k === 1 ? "word" : "words"} to check` : null;
  };

  /* Jump to the ayah search or the Map asked for. Heights vary, so this asks
     FlatList and retries once its estimate has laid out. */
  useEffect(() => {
    if (!startAyah || startAyah < 1 || startAyah > meta.ayahs) {
      /* A surah not read before opens at its very top. */
      const top0 = setTimeout(() => list.current?.scrollToOffset({ offset: 0, animated: false }), 60);
      return () => clearTimeout(top0);
    }
    /* A longer surah already begins at it. */
    const id = meta.ayahs > FEW || centred ? undefined : setTimeout(() => scrollRow(rowOf(startAyah), { viewPosition: 0.2, animated: false }), 60);
    const fade = setTimeout(() => setHighlight(null), 4000);
    return () => {
      clearTimeout(id);
      clearTimeout(fade);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startAyah, meta.ayahs]);

  const flowRef = useRef(flow);
  flowRef.current = flow;
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken<number | number[]>[] }) => {
    const first = viewableItems.find((v) => v.index !== null);
    if (first?.index == null) return;
    /* An ayah opened in the middle is the one you are on, not the first on the page. */
    if (focus.current !== null && !moved.current) return;
    const row = first.index + fromRef.current;
    setVisibleAyah(flowRef.current ? (chunksRef.current[row]?.[0] ?? 0) + 1 : row + 1);
  }).current;

  /*
    Changing layers is a fade (the owner, 13 Dec 2026: slow and abrupt): the
    page fades out, the new layer is drawn as a low-priority update, and the
    page fades back in. A layer still downloading for a new surah is waited
    for first, so the page changes once, not twice.
  */
  /*
    Switching layers keeps the ayah you were on in place (FlatList
    maintainVisibleContentPosition below). The flowing page and the rows are
    different lists, so that switch, and coming back from the mushaf at
    another page, lays out a new list that begins at the ayah itself: nothing
    is scrolled, so nothing is seen passing (owner, 17 Dec: it ran down from
    the top to where you were). Earlier ayahs are added above as usual.
  */
  const visibleRef = useRef(visibleAyah);
  visibleRef.current = visibleAyah;
  const [jump, setJump] = useState(0);
  /* The ayah the mushaf pages were left on, for a switch still under way. */
  const landing = useRef<number | null>(null);
  const switching = useRef(false);
  switching.current = chosenView !== view;
  /* Out of sight until the ayah asked for is in the middle. */
  const hidden = useRef(centred);
  const fade = useSharedValue(centred ? 0 : 1);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  useEffect(() => {
    if (chosenView === view) return;
    focus.current = null;
    const needs = chosenView !== "arabic" && chosenView !== "flow" && quranApiConfigured();
    if (needs && !qf && qfState === "loading") return;
    fade.value = withTiming(0, { duration: 150 });
    const id = setTimeout(() => 
      startTransition(() => {
        if ((chosenView === "flow") !== (view === "flow")) {
          /* While listening, the ayah being recited; else the one in front of you. */
          moved.current = false;
          setFromAyah(landing.current ?? (getRecitation()?.mode !== "ayah" && getRecitation()?.surah === n && getRecitation()?.ayah ? getRecitation()!.ayah : visibleRef.current));
          if (meta.ayahs <= FEW) setFromAyah(1);
          setJump((j) => j + 1);
          landing.current = null;
        }
        setShownView(chosenView);
      }), 150);
    return () => clearTimeout(id);
  }, [chosenView, view, qf, qfState, fade, n, meta.ayahs]);
  useEffect(() => {
    if (!hidden.current) return void (fade.value = withTiming(1, { duration: 280 }));
    const id = setTimeout(() => {
      /* Never placed: it opens at the top, as where you left off does. */
      if (hidden.current && !stillRef.current && targetAyah) {
        focus.current = null;
        setFromAyah(targetAyah);
      }
      hidden.current = false;
      fade.value = withTiming(1, { duration: 280 });
    }, 900);
    return () => clearTimeout(id);
  }, [view, fade]);
  /*
    The next surah, or the one before, in this same page (owner, 31 Dec: the
    whole page sliding in "like a swipe" was too much). The buttons stay where
    they are; only the text fades out, and the new surah fades in at its place,
    with its translation already there. `aim` is where quick taps have got to.
  */
  const placed = useRef(Date.now());
  const aim = useRef(n);
  const stepping = useRef(0);
  const stepTo = (surah: number) => {
    const to = Math.min(114, Math.max(1, aim.current + surah - n));
    if (to === aim.current) return;
    aim.current = to;
    const mine = ++stepping.current;
    fade.value = withTiming(0, { duration: 140 });
    const load = quranApiConfigured() ? loadChapter(to, translationId, reciterId).then((c) => ({ n: to, c }), () => null) : Promise.resolve(null);
    const wait = new Promise<null>((r) => setTimeout(() => r(null), STEP_WAIT_MS));
    void Promise.all([Promise.race([load, wait]), new Promise((r) => setTimeout(r, 150))]).then(([c]) => {
      if (mine !== stepping.current) return;
      if (c) setLoadedQf(c);
      /* `ayah` and `top` were how the last surah was opened. */
      router.setParams({ n: String(to), ayah: undefined, top: undefined, stay: "1" });
      /* Should the page ever not follow, its text comes back rather than staying out of sight. */
      setTimeout(() => {
        if (mine === stepping.current && fade.value < 0.05) fade.value = withTiming(1, { duration: 200 });
      }, 700);
    });
  };
  /* Leaving the page calls off a step still on its way. */
  useEffect(() => () => void stepping.current++, []);
  const drawnN = useRef(n);
  useLayoutEffect(() => {
    aim.current = n;
    if (drawnN.current === n) return;
    drawnN.current = n;
    const at = leftAt(n);
    moved.current = false;
    focus.current = null;
    hidden.current = false;
    waiting.current = null;
    landing.current = null;
    placed.current = Date.now();
    setCentred(false);
    setStartAyah(at);
    setFromAyah(meta.ayahs <= FEW ? 1 : (at ?? 1));
    setVisibleAyah(at ?? 1);
    setHighlight(null);
    setSelected(null);
    setZoom(null);
    /* A new list, so it begins at its place with nothing scrolled past. */
    setJump((j) => j + 1);
    fade.value = withDelay(60, withTiming(1, { duration: 260 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  /* Listening or reciting moves the page by itself from here on. */
  useEffect(() => {
    if (listening || following) focus.current = null;
  }, [listening, following]);
  /* A short surah scrolls to the ayah asked for; its translations arriving make the rows above it taller, so once more then. */
  const loaded = !!qf;
  useEffect(() => {
    if (!loaded || centred || !startAyah || startAyah < 2 || meta.ayahs > FEW || Date.now() - placed.current > 4000) return;
    const id = setTimeout(() => scrollRowRef.current(rowOfRef.current(startAyah), { viewPosition: 0.2, animated: false }), 80);
    return () => clearTimeout(id);
  }, [loaded, startAyah, meta.ayahs]);

  /* From "What's inside" to its ayahs: the page fades and begins there, with nothing scrolled past. */
  const goTo = (ayah: number) => {
    focus.current = null;
    if (meta.ayahs <= FEW) return scrollRow(rowOf(ayah), { viewPosition: 0, viewOffset: insets.top + TOP_BAR + space(1), animated: true });
    fade.value = withTiming(0, { duration: 150 });
    setTimeout(() => {
      moved.current = false;
      setAbout(null);
      setFromAyah(ayah);
      setVisibleAyah(ayah);
      setJump((j) => j + 1);
      fade.value = withDelay(120, withTiming(1, { duration: 280 }));
    }, 160);
  };
  const scrollRowRef = useRef(scrollRow);
  scrollRowRef.current = scrollRow;
  /* The reading position is saved a moment after scrolling settles, not on
     every ayah that passes. */
  useEffect(() => {
    const id = setTimeout(() => {
      /* The mushaf page for this place, ready in case the page button is tapped. */
      warmMushaf(pageOf(meta.start + visibleAyah - 1));
      setLastRead({ surah: n, ayah: visibleAyah });
      /* An ayah you stayed on counts as read, once per day. */
      logRead(localToday(), meta.start + visibleAyah - 1);
    }, 800);
    return () => clearTimeout(id);
  }, [n, visibleAyah, setLastRead, logRead, meta.start]);

  useReadingTime(visibleAyah);

  /* Listening: keep the ayah being recited in view, moving only when its row changes. */
  const listenRow = listenAyah === null ? null : listenAyah === 0 ? -1 : rowOf(listenAyah);
  const looping = repeat !== null && repeat.from === repeat.to;
  /* Started on this ayah by hand, so it is already in front of you. */
  const begun = listening?.mode === "surah" && listening.from === listenAyah && listening.from > 1;
  const listenFlow = useRef(flow);
  useEffect(() => {
    /* The flowing page and the rows count differently: a switch opens at this ayah by itself. */
    const switched = listenFlow.current !== flow;
    listenFlow.current = flow;
    /* An ayah put on repeat is already in front of you. */
    if (listenRow === null || looping || begun || switched) return;
    /* The basmala sits in the header, above the first row. */
    if (listenRow < 0) return void (fromRef.current === 0 && list.current?.scrollToOffset({ offset: 0, animated: true }));
    scrollRowRef.current(listenRow, { viewPosition: 0.25, animated: true });
  }, [listenRow, looping, begun, flow]);

  /* Following: keep the ayah being recited in view. */
  useEffect(() => {
    if (followAyah === null) return;
    scrollRow(rowOf(followAyah), { viewPosition: 0.25, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followAyah]);
  /* An ayah asked for with Next ayah comes into view too. */
  const { looking } = along;
  useEffect(() => {
    if (looking?.surah === n && looking.ayah !== followAyah) scrollRow(rowOf(looking.ayah), { viewPosition: 0.35, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [looking]);

  /* Back from the mushaf pages: go to where they were left (src/app/mushaf.tsx). */
  useFocusEffect(
    useCallback(() => {
      /* Put out of sight as the mushaf went; back once the page is at its place. */
      onMushafLeave(null);
      if (fade.value < 1) fade.value = withDelay(120, withTiming(1, { duration: 280 }));
      const to = takeMushafReturn();
      if (!to) return;
      if (to.surah !== n) {
        router.replace(`/surah/${to.surah}?ayah=${to.ayah}&top=1&stay=1`);
        return;
      }
      setHighlight(to.ayah);
      focus.current = null;
      /* The flowing page may still be changing back to rows, which then open at this ayah. */
      landing.current = to.ayah;
      setTimeout(() => {
        if (switching.current || landing.current === null) return;
        landing.current = null;
        moved.current = false;
        setFromAyah(SURAHS[to.surah - 1].ayahs <= FEW ? 1 : to.ayah);
        setJump((j) => j + 1);
      }, 60);
      setTimeout(() => {
        setHighlight(null);
        landing.current = null;
      }, 4000);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [n]),
  );

  const surahActions = useCallback(() => {
    let mAll = true;
    let uAll = true;
    for (let i = meta.start; i < meta.start + meta.ayahs; i++) {
      if (!maps.memorized[i]) mAll = false;
      if (!maps.understood[i]) uAll = false;
    }
    /* Android has no action sheet: the same choices in the system's own dialog. */
    if (Platform.OS === "android") {
      Alert.alert(
        meta.en,
        undefined,
        [
          { text: "Cancel", style: "cancel" },
          { text: uAll ? "Unmark surah understood" : "Mark whole surah understood", onPress: () => setSurah(n, "understood", !uAll) },
          {
            text: mAll ? "Unmark surah memorized" : "Mark whole surah memorized",
            onPress: () => {
              if (mAll) setSurah(n, "memorized", false);
              else setTest(markMemorized(n, 1, meta.ayahs));
            },
          },
        ],
        { cancelable: true },
      );
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(

      {
        options: [mAll ? "Unmark surah memorized" : "Mark whole surah memorized", uAll ? "Unmark surah understood" : "Mark whole surah understood", ...(mAll ? ["Replay celebration"] : []), "Cancel"],
        cancelButtonIndex: mAll ? 3 : 2,
        title: meta.en,
      },
      (i) => {
        if (i === 0) {
          if (mAll) setSurah(n, "memorized", false);
          else setTest(markMemorized(n, 1, meta.ayahs));
        }
        if (i === 1) setSurah(n, "understood", !uAll);
        if (i === 2 && mAll) setReplay(true);
      },
    );
  }, [maps, meta, n, setSurah, markMemorized]);

  /* Chosen in the sheet, acted on once the sheet has fully closed. */
  const pending = useRef<{ surah: number; ayah: number } | null>(null);
  const go = (surah: number, ayah: number) => {
    pending.current = { surah, ayah };
    setNavOpen(false);
    /* onDismiss is the right moment, but if it ever fails to fire the jump
       still happens once the sheet has had time to close. afterSheet runs once. */
    setTimeout(afterSheet, 650);
  };
  const afterSheet = () => {
    const to = pending.current;
    pending.current = null;
    if (!to) return;
    if (to.surah === n) {
      scrollRow(rowOf(to.ayah), { viewPosition: 0.2, animated: true });
      return;
    }
    router.replace(`/surah/${to.surah}?ayah=${to.ayah}&stay=1`);
  };

  const quran = { fontFamily: type.fontFamily, fontSize: type.fontSize, lineHeight: type.lineHeight, color: colors.ink, textAlign: look.align, writingDirection: "rtl" as const };
  const top = insets.top + space(1);
  const juz = juzOf(meta.start + visibleAyah - 1);
  const title = pillTitle(meta.en, juz, width, fontScale);
  const step = (surah: number) => {
    haptics.select();
    count("reader:step");
    stepTo(surah);
  };
  const selColor = colors.dark ? colors.rule : theme.colors.lapisWash;
  const knownLine = useMemo(
    () => ({
      textDecorationLine: "underline" as const,
      textDecorationColor: withAlpha(theme.colors.verdigris, 0.45),
    }),
    [theme.colors.verdigris],
  );
  /* The word being recited (src/theme/heardLook.ts). */
  const heard = heardLook(colors.dark);
  /* The flowing page in its tajweed colours, in the mushaf's own words and face. Not while reciting, which marks the words itself, nor in the IndoPak script. */
  const tajweedOn = usePrefs((st) => st.mushafTajweed) === true;
  const setTajweed = usePrefs((st) => st.setMushafTajweed);
  const palette = TAJWEED[colors.dark ? "dark" : "light"];
  const canColour = view === "flow" && !script && quranApiConfigured();
  const colouring = canColour && tajweedOn && !following && !review;
  const mushafWords = useSurahWords(n, colouring);
  const mushafFace = useFontsReady(colouring ? [FONTS.mushaf] : []);
  const coloured = colouring && mushafFace && Array.isArray(mushafWords) ? mushafWords : null;
  /* When the colours were last turned on or off: the text then comes in softly, and at no other time. */
  const toned = useRef(0);
  const [ruleNames, setRuleNames] = useState(false);
  const [rule, setRule] = useState<RuleCard | null>(null);
  const tapTajweed = () => {
    haptics.select();
    const off = tajweedOn && ruleNames;
    if (!tajweedOn) count("flow:tajweed");
    toned.current = Date.now();
    setTajweed(!off);
    setRuleNames(!off);
  };
  const namesOpen = canColour && tajweedOn && ruleNames;
  const markColor = (g: number) =>
    !look.marks ? colors.soft : maps.understood[g] ? theme.colors.verdigris : maps.memorized[g] ? theme.colors.saffron : colors.soft;

  const header = (
    <View style={[s.head, tight && s.headTight]}>
      <Text selectable={false} style={[s.surahAr, tight && s.surahTight, { color: colors.ink }]}>
        {arabicLine(meta.ar)}
      </Text>
      <Text variant="pageTitle" style={{ color: colors.ink }}>
        {meta.en}
      </Text>
      <Text variant="label" style={{ color: colors.soft }}>
        {`${meta.meaning}. ${meta.place}, ${meta.ayahs} ayahs, Juz ${juzOf(meta.start)}`}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(2.5), paddingTop: space(1) }}>
        {listens && !following ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={listening ? "Stop listening" : "Listen to the surah"}
            onPress={() => (listening ? stopRecitation() : listenFrom(1))}
            hitSlop={8}
            style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
          >
            <Icon d={listening ? "M7 7h10v10H7z" : "M8 5.5v13l10.5-6.5z"} color={colors.accent} size={14} />
            <Text variant="label" style={{ color: colors.accent }}>
              {listening ? "Stop" : "Listen"}
            </Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" onPress={surahActions} hitSlop={8}>
          <Text variant="label" style={{ color: colors.accent }}>
            Mark this surah
          </Text>
        </Pressable>
        {/* This surah's recitation on the phone (Samir and the owner, 17 Dec). Not shown when the whole Quran is kept. */}
        {listens && !following && !keepsAll ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dl.state === "done" ? "Downloaded. Remove from this phone" : dl.state === "none" ? "Download the recitation of this surah" : "Downloading. Stop"}
            onPress={() => (dl.state === "none" ? askKeepSurah(n) : askRemoveSurah(n, dl.state !== "done"))}
            hitSlop={8}
            style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
          >
            <Icon d={dl.state === "done" ? "M5 12.5l4.5 4.5L19 7.5" : "M12 4v11M7 10.5l5 5 5-5M5 20h14"} color={dl.state === "none" ? colors.accent : colors.soft} size={14} />
            <Text variant="label" style={{ color: dl.state === "none" ? colors.accent : colors.soft }}>
              {dl.state === "done" ? "Downloaded" : dl.state === "none" ? "Download" : "Downloading"}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {quranApiConfigured() ? <AboutSurah key={n} surah={n} colors={colors} wash={selColor} last={meta.ayahs} open={about} onToggle={toggleAbout} onAyah={goTo} /> : null}
      {/* Whoever is chosen, always named; a tap changes it (owner, 17 Dec: only a saved surah used to say). */}
      {listens ? (
        /* 44 points to tap, over what is around it: the basmala's text, just below, took part of the room (owner, 30 Dec: the name was hard to hit). The margins give the room back, so the line sits where it did. */
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: -5, marginBottom: -13, zIndex: 1 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Recitation by ${reciterName(reciterId)}. Change the reciter`}
          onPress={() => {
            haptics.select();
            setReciters(true);
          }}
          style={{ flexShrink: 1, minHeight: 44, justifyContent: "center", paddingLeft: space(2), paddingRight: 6 }}
        >
          {/* The name and the arrow never take the tap themselves: the button does. */}
          <View pointerEvents="none" style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 }}>
            <Text variant="label" numberOfLines={1} style={{ color: colors.soft, flexShrink: 1 }}>
              {`Recitation by ${reciterName(reciterId)}`}
            </Text>
            <Icon d="M6 9.5l6 6 6-6" color={colors.soft} size={12} />
          </View>
        </Pressable>
        <SpeedButton soft={colors.soft} on={colors.accent} slop={0} style={{ minHeight: 44, justifyContent: "center", paddingLeft: 6, paddingRight: space(2) }} />
        </View>
      ) : null}
      {basmala ? (
        listenAyah === 0 ? (
          <HeardAyah surah={n} ayah={0} words={basmala.split(" ")} style={{ ...quran, ...s.basmala, textAlign: "center" }} lit={heard} />
        ) : (
          <Text selectable={false} style={[quran, s.basmala, { textAlign: "center" }]}>
            {basmala}
          </Text>
        )
      ) : null}
      {/* The basmala in English with the translation on (owner, 17 Dec): Al-Faatiha's first ayah, from the same translator. */}
      {basmala && wantsLayers && opening ? (
        <View style={{ alignSelf: "stretch" }}>
          <TranslationLine
            ayah={{ key: "1:1", words: [], translation: [{ text: opening.text }], audio: null }}
            colors={colors}
            onFootnote={setFootnote}
            centred
            heard={listenAyah === 0 ? { translationId, lit: heard, at: [n, 0] } : null}
          />
        </View>
      ) : null}
      {/* No loading line here: it pushed the page down. The Arabic stays until the layer arrives, then fades over. */}
      {wantsLayers && qfState === "error" ? (
        <Text variant="label" style={{ color: colors.soft, paddingTop: space(1.5), textAlign: "center" }}>
          You are offline. The translation shows once you are connected.
        </Text>
      ) : null}
    </View>
  );

  const footer = (
    <View style={[s.foot, tight && s.footTight]} onLayout={(e) => setFootH(Math.round(e.nativeEvent.layout.height))}>
      <Text variant="label" style={{ textAlign: "center", color: colors.soft }}>
        {`${script ? "IndoPak text and typeface, translation" : "Arabic text from Tanzil. Translation"} and transliteration from Quran.com, provided by Quran Foundation.${ayahWords && !flow ? ` ${WORDS_MAP_ATTRIBUTION}.` : ""}`}
      </Text>
      {n < 114 ? (
        <Pressable accessibilityRole="button" onPress={() => stepTo(n + 1)} style={[s.next, { borderColor: colors.rule }]}>
          <Text style={{ color: colors.ink }}>{`Next: ${SURAHS[n].en}`}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  /* Rows call handlers through this, so a row skipped by its memo (ReaderRow) never holds a stale one. */
  const act = useRef({ cycle, loop: loopOne, select: (_: number) => {}, zoom: (_: number) => {}, pick: (_: number) => {} });
  act.current = {
    cycle,
    loop: loopOne,
    select: (ayah: number) => setSelected(selected === ayah ? null : ayah),
    pick: (ayah: number) => {
      haptics.select();
      setPicking(ayah);
    },
    zoom: (ayah: number) => {
      /* The card would show what is hidden. */
      if (following && followHide) return;
      haptics.hold();
      setSelected(null);
      setZoom(ayah);
    },
  };

  /* The IndoPak text ends each ayah with its own number (Al-Faatiha's run one lower there: that print does not count the basmala), so ours is not put beside it. */
  const numbered = look.numbers && !script;
  /* Ayah by ayah, the number in English at the bottom right (a friend, 28 Dec), beside the IndoPak text's own too; not in its Al-Faatiha, where the two would disagree. */
  const counted = look.numbers && !(script && n === 1);

  const renderAyah = (index: number) => {
    const ayah = index + 1;
    const g = meta.start + index;
    const m = look.marks && maps.memorized[g] === 1;
    const u = look.marks && maps.understood[g] === 1;
    const isSel = selected === ayah;
    const layer = qf ? qf.ayahs[index] : undefined;
    const step = following || review ? (translated ? "translation" : "arabic") : (reveal[ayah] ?? (view === "flow" ? "arabic" : view));
    /* With the page hidden, an ayah's translation comes with the ayah: it would give it away. Its room is kept, so nothing moves. */
    const veiled = recited(ayah) && following && followHide && (along.seen[`${n}:${ayah}`] ?? 0) === 0;
    const under = step === "transliteration" ? "translit" : step === "words" ? "meaning" : null;
    const aw = ayahWords?.[index] ?? null;
    return (
      <Pressable
        ref={ayah === visibleAyah ? spot("reader.ayah") : undefined}
        /* A tap changes nothing (owner, 25 Dec: only the toolbar changes the view); holding it zooms in. */
        onLongPress={() => act.current.zoom(ayah)}
        delayLongPress={320}
        accessibilityLabel={`Ayah ${ayah}`}
        accessibilityHint="Long press to zoom in, with its actions."
        style={[
          s.ayah,
          (highlight === ayah || isSel) && { backgroundColor: selColor },
        ]}
      >
        {pin === ayah ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 }} accessibilityLabel="Your pinned place">
            <PinGlyph color={theme.colors.lapis} filled />
            <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
              Your place
            </Text>
          </View>
        ) : null}
        {recited(ayah) ? (
          <>
            <RecitedAyah style={quran} dark={colors.dark} {...recitedProps(ayah)} />
            {checkLine(ayah) ? (
              <Text variant="label" color="clay" style={{ textAlign: "center" }}>
                {checkLine(ayah)}
              </Text>
            ) : null}
            <VowelNotes marks={marksIn(ayah)} words={surahForDisplay(n).ayahs[index].split(" ")} />
          </>
        ) : layer && layer.words.length > 0 && under ? (
          <WordGrid
            ayah={script ? withScript(layer, ayahs[index]) : layer}
            arabic={ayahs[index]}
            shown={shown[index]}
            under={under}
            quran={quran}
            soft={colors.soft}
            centred={look.align === "center"}
            heard={heardAyah === ayah}
            lit={heard}
            known={(i) => (aw?.tokens?.[i]?.known ? knownLine : null)}
          />
        ) : heardAyah === ayah ? (
          <HeardAyah surah={n} ayah={ayah} words={shown[index]} style={quran} lit={heard} known={(i) => (aw?.tokens?.[i]?.known ? knownLine : null)} />
        ) : (
          <Text selectable={false} style={quran}>
            {aw?.tokens
              ? aw.tokens.map((t, j) => (
                  <Fragment key={j}>
                    {j > 0 ? " " : null}
                    {t.known ? (
                      <Text selectable={false} testID="known-word" style={[quran, knownLine]}>
                        {t.text}
                      </Text>
                    ) : (
                      t.text
                    )}
                  </Fragment>
                ))
              : shown[index].join(" ")}
          </Text>
        )}
        <View style={veiled && { opacity: 0 }} accessibilityElementsHidden={veiled} pointerEvents={veiled ? "none" : "auto"}>
        {step === "translation" || step === "transliteration" || (step === "words" && !layer) ? (
          layer ? (
            <TranslationLine ayah={layer} colors={colors} onFootnote={setFootnote} heard={heardAyah === ayah ? { translationId, lit: heard } : null} />
          ) : quick[`${n}:${ayah}`] ? (
            <TranslationLine
              ayah={{ key: `${n}:${ayah}`, words: [], translation: [{ text: quick[`${n}:${ayah}`] }], audio: null }}
              colors={colors}
              onFootnote={setFootnote}
            />
          ) : reveal[ayah] && (qfState === "error" || !quranApiConfigured()) ? (
            <Text variant="label" style={{ color: colors.soft, paddingTop: space(1) }}>
              Translation needs a connection the first time.
            </Text>
          ) : null
        ) : null}
        </View>
        {counted || m || u || aw || listens || bookmarks.includes(g) ? (
          <View style={s.meta}>
            {listens ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={repeats(ayah) ? `Stop repeating ayah ${ayah}` : `Repeat ayah ${ayah}`}
                accessibilityState={{ selected: repeats(ayah) }}
                onPress={() => act.current.loop(ayah)}
                hitSlop={10}
                style={[s.loop, repeats(ayah) && { backgroundColor: theme.colors.lapisWash }]}
              >
                <Icon d={LOOP} color={repeats(ayah) ? theme.colors.lapis : colors.soft} size={15} />
              </Pressable>
            ) : null}
            {listens ? <AyahPlay surah={n} ayah={ayah} soft={colors.soft} style={[s.loop, { left: 32 }]} /> : null}
            {/* The bookmark, beside loop and play (owner, 18 Dec): hollow, or filled when the ayah is kept. */}
            {listens ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={bookmarks.includes(g) ? `Remove bookmark from ayah ${ayah}` : `Bookmark ayah ${ayah}`}
                accessibilityState={{ selected: bookmarks.includes(g) }}
                onPress={() => {
                  haptics.select();
                  toggleBookmark(g);
                }}
                hitSlop={{ top: 10, bottom: 10, left: 0, right: 10 }}
                style={[s.loop, { left: 64 }]}
              >
                <Svg width={15} height={15} viewBox="0 0 24 24">
                  <Path
                    d="M6.5 3.5h11v17l-5.5-4-5.5 4z"
                    stroke={bookmarks.includes(g) ? theme.colors.lapis : colors.soft}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill={bookmarks.includes(g) ? theme.colors.lapis : "none"}
                  />
                </Svg>
              </Pressable>
            ) : null}
            <View style={[s.chips, listens && { paddingLeft: 96 }]}>
              {m ? (
                <View style={s.chip}>
                  <View style={[s.dot, { backgroundColor: theme.colors.saffron }]} />
                  <Text variant="label" style={[s.chipText, { color: colors.soft }]}>
                    Memorized
                  </Text>
                </View>
              ) : null}
              {u ? (
                <View style={s.chip}>
                  <View style={[s.dot, { backgroundColor: theme.colors.verdigris }]} />
                  <Text variant="label" style={[s.chipText, { color: colors.soft }]}>
                    Understood
                  </Text>
                </View>
              ) : null}
              {bookmarks.includes(g) && !listens ? <Icon d="M6.5 3.5h11v17l-5.5-4-5.5 4z" color={theme.colors.lapis} size={14} /> : null}
              {aw ? (
                <Text variant="label" color="inkFaint" style={s.chipText}>
                  {`You know ${aw.known} of ${aw.total} ${aw.total === 1 ? "word" : "words"}`}
                </Text>
              ) : null}
            </View>
            {counted ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Ayah number ${ayah}. Go to another ayah`} hitSlop={{ top: 12, bottom: 12, left: 16, right: 10 }} onPress={() => act.current.pick(ayah)} style={s.marker}>
                <Text variant="label" color="saffron" maxFontSizeMultiplier={1.2} style={s.chipText}>
                  {ayah}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    );
  };

  /* One paragraph of the flowing layout: each ayah is its own pressable span,
     followed by its number in ornate brackets, tinted by its status. */
  const renderFlow = (indexes: number[]) => {
    const g0 = meta.start + indexes[0];
    const body = renderParagraph(indexes);
    if (indexes[0] === 0 || !PAGE_START_SET.has(g0)) return body;
    /* A mushaf page begins here: a hairline with its number (a friend's ask, 16 Dec). */
    return (
      <View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.5), paddingVertical: space(1) }} accessibilityLabel={`Page ${pageOf(g0)}`}>
          <View style={[s.rule, { flex: 1, backgroundColor: colors.rule }]} />
          <Text variant="label" style={{ color: colors.soft }}>
            {toArabicDigits(pageOf(g0))}
          </Text>
          <View style={[s.rule, { flex: 1, backgroundColor: colors.rule }]} />
        </View>
        {body}
      </View>
    );
  };
  const mushafText = { ...quran, fontFamily: FONTS.mushaf };
  const renderParagraph = (indexes: number[]) => (
    <Softly key={coloured ? "coloured" : "plain"} on={Date.now() - toned.current < 4000}>
    <Text selectable={false} style={[quran, { paddingVertical: space(1) }]}>
      {indexes.map((index) => {
        const ayah = index + 1;
        const g = meta.start + index;
        const lit = selected === ayah || highlight === ayah;
        return (
          <Text key={index} selectable={false}>
            <Text
              selectable={false}
              suppressHighlighting
              onPress={() => act.current.select(ayah)}
              onLongPress={() => act.current.zoom(ayah)}
              style={[quran, lit && { color: theme.colors.lapis }]}
            >
              {/* Reciting along: word by word, the word you are on lit (the owner, 13 Dec 2026: page view lit only the whole ayah). */}
              {recited(ayah) ? (
                <RecitedAyah style={quran} dark={colors.dark} {...recitedProps(ayah)} />
              ) : coloured && heardAyah === ayah ? (
                <HeardColouredAyah surah={n} ayah={ayah} words={coloured[index]} style={mushafText} palette={palette} lit={heard} />
              ) : coloured && !lit ? (
                <ColouredAyah words={coloured[index]} style={mushafText} palette={palette} />
              ) : coloured ? (
                <Text selectable={false} style={[mushafText, { color: theme.colors.lapis }]}>
                  {coloured[index].map(plain).join(" ")}
                </Text>
              ) : heardAyah === ayah ? (
                <HeardAyah surah={n} ayah={ayah} words={shown[index]} style={quran} lit={heard} />
              ) : script ? (
                <EndedAyah text={ayahs[index]} color={lit ? undefined : markColor(g)} />
              ) : (
                shown[index].join(" ")
              )}
            </Text>
            {numbered ? (
              <Text selectable={false} suppressHighlighting onPress={() => act.current.pick(ayah)} style={[quran, { color: markColor(g) }]}>{` ﴿${toArabicDigits(ayah)}﴾ `}</Text>
            ) : (
              <Text selectable={false} style={quran}>
                {"  "}
              </Text>
            )}
          </Text>
        );
      })}
    </Text>
    </Softly>
  );

  /*
    What a row shows, as a string: a row is drawn again only when its own
    changes (src/components/ReaderRow.tsx). pageSig covers what every row
    shares; the rarely changing objects (layers, word lists, quick
    translations) count as a version that moves when any of them is new.
  */
  const verRef = useRef<{ deps: unknown[]; n: number }>({ deps: [], n: 0 });
  const verDeps = [qf, ayahWords, quick, ayahs, coloured];
  if (verDeps.some((d, i) => d !== verRef.current.deps[i])) verRef.current = { deps: verDeps, n: verRef.current.n + 1 };
  const pageSig = JSON.stringify([quran, colors, selColor, view, look.marks, look.numbers, qfState, wantsLayers, theme.colors, verRef.current.n, n, following || review ? translated : null]);
  const ayahSig = (index: number) => {
    const ayah = index + 1;
    const g = meta.start + index;
    let rec = "";
    if (recited(ayah)) {
      const { words: _words, ...rest } = recitedProps(ayah);
      rec = JSON.stringify(rest);
    }
    return [maps.memorized[g], maps.understood[g], selected === ayah, highlight === ayah, heardAyah === ayah, repeats(ayah), bookmarks.includes(g), reveal[ayah] ?? "", ayah === visibleAyah, rec].join("|");
  };
  const draw = (item: RowItem) => (Array.isArray(item) ? renderFlow(item) : renderAyah(item));

  /* The long press card's words, in the script of the page. */
  const zoomLayer = zoom !== null ? (qf?.ayahs[zoom - 1] ?? null) : null;
  const zoomed = useMemo(() => (script && zoom !== null ? withScript(zoomLayer, ayahs[zoom - 1]) : zoomLayer), [script, zoomLayer, zoom, ayahs]);

  const sel = selected ? meta.start + selected - 1 : null;
  const selM = sel !== null && maps.memorized[sel] === 1;
  const selU = sel !== null && maps.understood[sel] === 1;
  const selB = sel !== null && bookmarks.includes(sel);

  return (
    <View style={[s.page, { backgroundColor: colors.page }]}>
      <Animated.View style={[{ flex: 1 }, fadeStyle]}>
      <FlatList<number | number[]>
        key={`${flow ? "flow" : "ayah"}${jump}`}
        ref={list}
        data={data}
        keyExtractor={(item) => (Array.isArray(item) ? `p${item[0]}` : String(item))}
        /* -1 is the header: while any of it is in sight it is what stays still, so
           what opens or closes inside it never moves the page. Never undefined: iOS
           would come back to a place it remembered from before and jump (owner, 17 Dec). */
        maintainVisibleContentPosition={{ minIndexForVisible: fromRow === 0 ? -1 : 0 }}
        ListHeaderComponent={fromRow === 0 ? header : null}
        onStartReached={earlier}
        onScrollBeginDrag={() => {
          if (moved.current) return;
          moved.current = true;
          earlier();
        }}
        onStartReachedThreshold={1.5}
        ListFooterComponent={footer}
        ItemSeparatorComponent={flow ? null : () => <View style={[s.rule, { backgroundColor: colors.rule }]} />}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 40 }}
        onScrollToIndexFailed={(info) => {
          if (focus.current !== null && !moved.current) {
            missed.current = true;
            setTimeout(centre, 50);
            return;
          }
          list.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index: info.index, viewPosition: 0.2, animated: false }), 120);
        }}
        initialNumToRender={jump > 0 ? 12 : Math.max(12, (startAyah ? rowOf(startAyah) - fromRow : 0) + 4)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: top + TOP_BAR + space(1), paddingHorizontal: MARGIN, paddingBottom: bottomPad }}
        testID="reader-list"
        scrollEnabled={!still}
        onContentSizeChange={(_, h) => {
          centre();
          setMeasured({ n, core: Math.round(h - laid.current.pad + (laid.current.tight ? TIGHT : 0)) });
        }}
        extraData={[selected, highlight, maps, type, bookmarks, pin, colors, qf, view, ayahWords, followAyah, follow.word, follow.shownMarks, along.seen, listenAyah, heardAyah, review, translated, coloured]}
        renderItem={({ item }) => {
          const row = <ReaderRow item={item} draw={draw} sig={`${pageSig}#${Array.isArray(item) ? item.map(ayahSig).join(",") : ayahSig(item)}`} />;
          return centred && item === targetAyah! - 1 ? (
            <View
              testID="asked-ayah"
              onLayout={(e) => {
                focusH.current = e.nativeEvent.layout.height;
                centre();
              }}
            >
              {row}
            </View>
          ) : (
            row
          );
        }}
        windowSize={9}
        maxToRenderPerBatch={6}
      />
      </Animated.View>

      {/* Chrome floats on glass above the page. */}
      <View style={[s.topBar, { top }]} pointerEvents="box-none">
        {/* Both sides take the same room, so the name sits in the middle of the page, over the surah's own (owner, 17 Dec). */}
        <View style={[s.topSide, { flexDirection: "row", gap: 6 }]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={6}
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/read"))}
            style={{ alignSelf: "flex-start" }}
          >
            <Glass interactive style={s.round}>
              <Icon d="M15 6l-6 6 6 6" color={theme.colors.ink} size={19} />
            </Glass>
          </Pressable>
          {/* Pin this place in the surah (owner, 25 Dec); it opens here next time. Again on the same ayah takes it off. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={pin === visibleAyah ? `Your place is pinned at ayah ${visibleAyah}. Tap to unpin` : `Pin your place at ayah ${visibleAyah}`}
            hitSlop={6}
            onPress={() => {
              haptics.select();
              setPin(n, pin === visibleAyah ? null : visibleAyah);
            }}
          >
            <Glass interactive style={s.round}>
              <PinGlyph color={pin !== undefined ? theme.colors.lapis : theme.colors.ink} filled={pin === visibleAyah} />
            </Glass>
          </Pressable>
        </View>
        {/* The surah before and after, either side of the name (a friend's ask, 31 Dec: going through a juz surah by surah). One pill, so all three stay readable over the page. */}
        <View ref={spot("reader.nav")} collapsable={false} style={{ flexShrink: 1 }}>
          <Glass interactive style={s.pill}>
            <SurahStep to={n - 1} back color={theme.colors.ink} onGo={step} />
            <Pressable style={s.pillName} hitSlop={{ top: 4, bottom: 4 }} accessibilityRole="button" accessibilityLabel="Go to a surah or juz" onPress={() => setNavOpen(true)}>
              <Text variant="label" numberOfLines={1} style={title.size ? { fontSize: title.size } : undefined}>
                {title.text}
              </Text>
            </Pressable>
            <SurahStep to={n + 1} color={theme.colors.ink} onGo={step} />
          </Glass>
        </View>
        <View style={[s.topSide, { flexDirection: "row", justifyContent: "flex-end", gap: 6 }]} pointerEvents="box-none">
          <GuideButton id="reader" round size={TOP_BUTTON} />
          <Pressable ref={spot("reader.view")} accessibilityRole="button" accessibilityLabel="Reading view" hitSlop={6} onPress={() => setViewOpen(true)}>
            <Glass interactive style={s.round}>
              <Text style={{ fontSize: 15, lineHeight: 20 }}>Aa</Text>
            </Glass>
          </Pressable>
        </View>
      </View>

      {/* Quick options (the owner, 13 Dec 2026: the reader's features were hard to find); see QuickBar. */}
      {!following && !review && !(selected && sel !== null) ? (
        <View ref={spot("reader.quick")} collapsable={false} style={[s.bottomBar, { bottom: insets.bottom + space(1.5), alignItems: "stretch", paddingHorizontal: 0 }]} pointerEvents="box-none">
          <QuickBar
            view={readerView}
            onView={(v) => {
              /* From the flowing page, Translate goes back to one ayah per row. */
              if (look.layout === "flow") setReader({ layout: "ayah" });
              setReaderView(v);
            }}
            showViews={quranApiConfigured()}
            flow={look.layout === "flow"}
            tajweed={canColour ? { on: tajweedOn, palette, onPress: tapTajweed, names: namesOpen, onRule: setRule, onCloseNames: () => setRuleNames(false) } : undefined}
            onFlow={() => {
              /* The page button cycles (owner, 17 Dec): ayah by ayah, the flowing page, the mushaf
                 pages (whose own button comes back here), then ayah by ayah again, as it was. */
              if (look.layout !== "flow") setReader({ layout: "flow" });
              else {
                /* The page turns into the mushaf where it is, as the other views do (owner, 17 Dec: it slid in as a new page). */
                fade.value = withTiming(0, { duration: 150 });
                setTimeout(() => router.push(`/mushaf?page=${pageOf(meta.start + visibleAyah - 1)}&surah=${n}` as Href), 150);
                /* Covered by now: showing again, in case of a swipe back. */
                setTimeout(() => (fade.value = 1), 700);
                onMushafLeave(() => (fade.value = 0));
              }
            }}
            onRecite={
              reciteReady
                ? () => {
                    count("reader:recite");
                    toggleFollow(false);
                  }
                : undefined
            }
            onReveal={
              reciteReady
                ? () => {
                    count("reader:reveal");
                    toggleFollow(true);
                  }
                : undefined
            }
            folded={barHidden}
            onFold={setBarHidden}
          />
        </View>
      ) : null}

      {/* While reciting along: where you are, what to check, and Stop. Mounted plainly, never faded. */}
      {following || review ? (
        <View style={[s.bottomBar, { bottom: insets.bottom + space(1.5) }]} pointerEvents="box-none">
          <AlongBar
            along={along}
            translation={view !== "flow" && quranApiConfigured() ? translated : undefined}
            onTranslation={() => setWithTranslation(!translated)}
          />
        </View>
      ) : null}

      <TajweedCard rule={rule} palette={palette} onClose={() => setRule(null)} />
      <ReciterSheet visible={reciters} onClose={() => setReciters(false)} />

      {/* Which ayahs to repeat: a small card over the player's pill. */}
      {repeat && repeatOpen && !following ? (
        <RepeatPicker
          ayahs={meta.ayahs}
          range={repeat}
          bottom={insets.bottom + space(1.5) + 2 * (BAR_H + space(1))}
          onClose={() => setRepeatOpen(false)}
          onRepeat={(r) => {
            setRepeatOpen(false);
            haptics.select();
            repeatRange(r.from, r.to);
          }}
        />
      ) : null}

      {/* Listening: where the recitation is, pause and stop, just above the bottom bar so the
          layers stay in reach. Mounted plainly, never faded. */}
      {bar && !following ? (
        <View style={[s.bottomBar, { bottom: insets.bottom + space(1.5) + BAR_H + space(1) }]} pointerEvents="box-none">
          <Glass interactive style={s.toolbar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={repeat ? "Choose the ayahs to repeat" : bar.ayah === 0 ? "Go to the basmala" : `Go to ayah ${bar.ayah}`}
              onPress={() => {
                if (!repeat) return scrollRow(rowOf(Math.max(1, bar.ayah)), { viewPosition: 0.25, animated: true });
                haptics.select();
                setRepeatOpen(!repeatOpen);
              }}
              style={[s.toolLabel, { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: space(1) }, repeat && { borderRadius: RADIUS.pill, backgroundColor: theme.colors.lapisWash, marginRight: 4 }]}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.lapis, opacity: bar.playing ? 1 : 0.35 }} />
              {/* On most phones: the ayahs alone, or the bar is wider than the phone. */}
              <Text variant="label">{listenAt && width < 430 ? listenAt : `${!bar.playing ? "Paused" : repeat ? "Repeating" : "Listening"}${listenAt && `, ${listenAt}`}`}</Text>
              {repeat ? <Icon d="M8 10l4 4 4-4" color={theme.colors.lapis} size={14} /> : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={bar.playing ? "Pause" : "Play"}
              onPress={() => (bar.playing ? pauseRecitation() : resumeRecitation())}
              style={[s.tool, { backgroundColor: theme.colors.lapisWash }]}
            >
              <Icon d={bar.playing ? "M9 6.5v11M15 6.5v11" : "M8 5.5v13l10.5-6.5z"} color={theme.colors.lapis} />
            </Pressable>
            <SpeedButton soft={theme.colors.inkSoft} on={theme.colors.lapis} style={[s.tool, { paddingHorizontal: space(0.75) }]} />
            <SpokenButton short={width < 430 && !!repeat && repeat.to > repeat.from} />
            <Pressable accessibilityRole="button" accessibilityLabel="Stop bar" onPress={stopRecitation} style={s.tool}>
              <Icon d="M6 6l12 12M18 6L6 18" color={theme.colors.inkSoft} size={16} />
            </Pressable>
          </Glass>
        </View>
      ) : null}

      {/* The ayah bar: floats on glass at the bottom while an ayah is chosen. The two marks are named in small
          under their icons (owner, 17 Dec: an eye did not say what it marks); words beside them made it wider
          than the phone. Mounted plainly, never faded. */}
      {selected && sel !== null && !following && !review ? (
        <View style={[s.bottomBar, { bottom: insets.bottom + space(1.5) }]} pointerEvents="box-none">
          <Glass interactive style={s.toolbar}>
            <View style={s.toolLabel}>
              <Text variant="label">{`${n}:${selected}`}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Memorized"
              accessibilityState={{ selected: selM }}
              onPress={() => (selM ? setAyah(sel, "memorized", false) : setTest(markMemorized(n, sel - meta.start + 1, sel - meta.start + 1)))}
              style={[s.named, selM && { backgroundColor: theme.colors.saffron }]}
            >
              <Icon d="M5 12.5l4.5 4.5L19 7.5" color={selM ? theme.colors.paper : theme.colors.saffron} />
              <Text variant="label" maxFontSizeMultiplier={1} style={[s.name, { color: selM ? theme.colors.paper : theme.colors.ink }]}>
                Memorized
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Understood"
              accessibilityState={{ selected: selU }}
              onPress={() => setAyah(sel, "understood", !selU)}
              style={[s.named, selU && { backgroundColor: theme.colors.verdigris }]}
            >
              <Icon d={BULB} color={selU ? theme.colors.paper : theme.colors.verdigris} />
              <Text variant="label" maxFontSizeMultiplier={1} style={[s.name, { color: selU ? theme.colors.paper : theme.colors.ink }]}>
                Understood
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selB ? "Remove bookmark" : "Bookmark"}
              accessibilityState={{ selected: selB }}
              onPress={() => toggleBookmark(sel)}
              style={[s.iconTool, selB && { backgroundColor: theme.colors.lapis }]}
            >
              <Icon d="M6.5 3.5h11v17l-5.5-4-5.5 4z" color={selB ? theme.colors.paper : theme.colors.lapis} />
            </Pressable>
            {reciteReady ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Recite from here"
                onPress={() => {
                  const p = passageFrom(n, selected, maps.memorized);
                  setSelected(null);
                  router.push(`/recite?surah=${n}&from=${p.from}&to=${p.to}`);
                }}
                style={s.iconTool}
              >
                <Icon d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5" color={theme.colors.lapis} />
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share"
              onPress={() => {
                setShareAt(selected);
                setSharing(true);
              }}
              style={s.iconTool}
            >
              <Icon d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5v6a2 2 0 002 2h10a2 2 0 002-2v-6" color={theme.colors.lapis} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setSelected(null)} style={s.iconTool}>
              <Icon d="M6 6l12 12M18 6L6 18" color={theme.colors.inkSoft} size={16} />
            </Pressable>
          </Glass>
        </View>
      ) : null}

      <FootnoteSheet
        note={footnote}
        text={footnote ? (qf?.footnotes[footnote.id] ?? null) : null}
        where={footnote ? `${meta.en} ${footnote.key}` : ""}
        followed={followed}
        onClose={() => setFootnote(null)}
        colors={colors}
      />

      <MemorizeTestSheet range={test} onClose={() => setTest(null)} />
      {replay ? <CelebrationReplay surah={n} onClose={() => setReplay(false)} /> : null}
      <ShareSheet
        visible={sharing}
        onClose={() => setSharing(false)}
        surah={n}
        from={shareAt}
        translations={qf && qf.translationId === ownTranslation ? [qf.ayahs[shareAt - 1]?.translation ?? null] : null}
      />

      {picking !== null ? (
        <AyahPicker
          surah={n}
          ayah={picking}
          onClose={() => setPicking(null)}
          onGo={(ayah) => {
            setPicking(null);
            if (ayah !== picking) goTo(ayah);
          }}
        />
      ) : null}

      <PageTip id="reader" />

      {zoom !== null ? (
        <AyahZoom
          visible
          onClose={() => setZoom(null)}
          title={`${meta.en} ${n}:${zoom}`}
          at={{ surah: n, ayah: zoom }}
          arabic={shown[zoom - 1].join(" ")}
          quran={{ fontFamily: type.fontFamily }}
          layer={zoomed}
          layerState={!quranApiConfigured() ? "unavailable" : qf ? "ready" : qfState === "error" ? "error" : "loading"}
          translationName={translationName(translationId)}
          memorized={maps.memorized[meta.start + zoom - 1] === 1}
          understood={maps.understood[meta.start + zoom - 1] === 1}
          bookmarked={bookmarks.includes(meta.start + zoom - 1)}
          onMemorized={() => {
            const g = meta.start + zoom - 1;
            if (maps.memorized[g] === 1) return setAyah(g, "memorized", false);
            if (passedAndGood().has(g)) return void markMemorized(n, zoom, zoom);
            /* The test is its own sheet: close the zoom first, or it cannot open over it. */
            const a = zoom;
            setZoom(null);
            setTimeout(() => setTest(markMemorized(n, a, a)), 400);
          }}
          onUnderstood={() => setAyah(meta.start + zoom - 1, "understood", maps.understood[meta.start + zoom - 1] !== 1)}
          onBookmark={() => toggleBookmark(meta.start + zoom - 1)}
          looping={repeats(zoom)}
          onLoop={listens ? () => loopOne(zoom) : undefined}
          onListenFrom={
            listens
              ? () => {
                  const from = zoom;
                  listenFrom(from);
                  setZoom(null);
                }
              : undefined
          }
          onRecite={
            reciteReady
              ? () => {
                  const p = passageFrom(n, zoom, maps.memorized);
                  setZoom(null);
                  router.push(`/recite?surah=${n}&from=${p.from}&to=${p.to}`);
                }
              : undefined
          }
        />
      ) : null}

      <NavigateSheet visible={navOpen} onClose={() => setNavOpen(false)} current={{ surah: n, juz }} onGo={go} onDismiss={afterSheet} />
      <ViewSheet visible={viewOpen} onClose={() => setViewOpen(false)} />
    </View>
  );
}
