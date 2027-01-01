import { NavigationContext } from "@react-navigation/native";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Alert, FlatList, Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import Animated, { Easing, FadeIn, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { arabicLine } from "@/lib/arabicLine";
import { AiNotice, AiOff } from "@/components/AiNotice";
import { LevelRing } from "@/components/LevelRing";
import { Arabic } from "@/components/Arabic";
import { Breath } from "@/components/Breath";
import { Rustle } from "@/components/FlowerGround";
import { Glyphs } from "@/components/Glyphs";
import { CrisisCard } from "@/components/CrisisCard";
import { Glass } from "@/components/Glass";
import { ReciteFind } from "@/components/ReciteFind";
import { ResultPreview, type Preview } from "@/components/ResultPreview";
import { Seeking } from "@/components/Seeking";
import { TabSafe, useTabTop } from "@/components/TabSafe";
import { Text } from "@/components/Text";
import { ChipGlitter } from "@/components/ChipGlitter";
import { TodayCard, type TodayAyah } from "@/components/TodayCard";
import { BookmarksButton } from "@/components/BookmarksButton";
import { TOP_BAR_HEIGHT, TopBar } from "@/components/TopBar";
import { Typewriter } from "@/components/Typewriter";
import { complete } from "@/quran/phrases";
import { localAudio } from "@/quran/offlineAudio";
import { correct } from "@/quran/spell";
import { reportSearchTiming } from "@/lib/searchTiming";
import { askFailureLine, worthRetry, type AskFailure } from "@/quran/askFailure";
import { askKey, askMore, askQuran, askQuranResult, askedBefore, warmAsked, ayahAudioUrl, flagAsk, loadVerseTranslations, quranApiConfigured, type AskAnswer } from "@/quran/remote";
import { ayahCut, standIn } from "@/quran/listen";
import { isCut } from "@/quran/reciters";
import { search } from "@/quran/search";
import { surahLine } from "@/quran/surahLines";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, refOf, searchKeys } from "@/quran/text";
import { todayPick } from "@/quran/todayPick";
import { spot } from "@/lib/guide";
import { soundsLikeCrisis } from "@/lib/crisis";
import { haptics } from "@/lib/haptics";
import { canRecite, canSpeak } from "@/recite/native";
import { startVoice, type Voice } from "@/recite/voice";
import { canPlayWordAudio, playThen, stopAudio } from "@/lib/wordAudio";
import { hijriDate } from "@/lib/time";
import { CHOSEN_GLOW } from "@/theme/tokens";
import { NameBehind } from "@/gift/NameBehind";
import { ayahToShow, CHOSEN_MS, useExtras } from "@/state/extras";
import { usePrefs } from "@/state/prefs";
import { RECAP_H, RecapPill, useRecap } from "@/wrapped/RecapPill";
import { FONTS } from "@/theme/typography";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { count } from "@/lib/usage";

/*
  Search: type anything, get ayahs and surahs. The app opens here: a centred
  bar over a slow breathing light, with example searches typing themselves
  into the bar instead of a list of suggestions.

  One clean list. Every result is either an ayah (the Arabic, its English
  underneath, and where it is from) or a surah. A feeling or topic expands
  into the ayahs it points to, so "i feel sad" shows ayahs, not a topic box.
  A single quiet line above the list says what you are looking at.

  The bar never moves: the head above it is a fixed height whether or not you
  are typing, and the list handles the keyboard with its own insets.

  Local search answers instantly. Anything typed in words is also asked of a
  free AI on the Durus server (server/ask.ts), whose picks lead the list with
  a line on why; the AI only names places, the text is always Tanzil's. The
  English comes from the Durus server and is kept on the phone once fetched.
*/


const MAX_RESULTS = 30;
/* Height of the mark and question above the bar, folded away while searching. */
const HEAD = 118;
/* Heights used to centre the idle search: the greeting row, the bar, and the
   room the floating tab bar takes at the bottom. */
const TOP_ROW = TOP_BAR_HEIGHT;
const BAR_H = 54;
/* Android's bar is solid and the page already ends above it, so no room is kept. */
const TAB_ROOM = Platform.OS === "android" ? 0 : 88;



/* `reason` is set on AI picks: one line on why this place answers the search.
   A passage is a run of ayahs (3:121 to 175, Uhud) shown as one card. */
/* `src`: the AI's own ref for this result, so a reader can flag it. */
type Item = ({ kind: "ayah"; index: number } | { kind: "surah"; n: number } | { kind: "passage"; surah: number; from: number; to: number }) & { reason?: string; src?: string; near?: string };

const itemId = (it: Item) => (it.kind === "ayah" ? `a${it.index}` : it.kind === "surah" ? `s${it.n}` : `p${it.surah}:${it.from}`);
/* Global index of a passage's first ayah. */
const passageStart = (it: { surah: number; from: number }) => SURAHS[it.surah - 1].start + it.from - 1;
/* An item as a ref the server reads: "36", "2:255" or "3:121-175". */
const itemRef = (it: Item) => {
  if (it.kind === "surah") return String(it.n);
  if (it.kind === "passage") return `${it.surah}:${it.from}-${it.to}`;
  const r = refOf(it.index);
  return `${r.surah}:${r.ayah}`;
};

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.colors.paper },
  body: { flex: 1, paddingHorizontal: MARGIN },
  pill: { flexDirection: "row", alignItems: "center", gap: space(1), alignSelf: "center", borderRadius: RADIUS.pill, paddingVertical: space(1.125), paddingHorizontal: space(2), overflow: "hidden" },
  head: { alignItems: "center", justifyContent: "flex-end", gap: space(0.75), paddingBottom: space(2.5), overflow: "hidden" },
  title: { fontSize: 24, lineHeight: 30, textAlign: "center" },
  bar: { flexDirection: "row", alignItems: "center", borderRadius: 28, minHeight: 54, paddingLeft: space(2), paddingRight: space(1), gap: space(1), overflow: "hidden" },
  input: { flex: 1, fontFamily: FONTS.uiRegular, fontSize: 17, color: t.colors.ink, paddingVertical: space(1.5) },
  caption: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(0.75), paddingTop: space(2), paddingBottom: space(0.5), paddingHorizontal: space(1) },
  item: { paddingVertical: space(2), gap: space(0.75) },
  rule: { height: 1, backgroundColor: t.colors.rule },
  foot: { flexDirection: "row", alignItems: "center", gap: space(1) },
  play: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  ayah: { fontFamily: FONTS.quran, fontSize: 22, lineHeight: 46, color: t.colors.ink, textAlign: "right", writingDirection: "rtl" },
  english: { fontSize: 15, lineHeight: 22, color: t.colors.inkSoft },
  ar: { fontFamily: FONTS.quran, fontSize: 22, lineHeight: 42, color: t.colors.ink, writingDirection: "rtl" },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1) },
  chip: { borderRadius: RADIUS.pill, backgroundColor: t.colors.surfaceSunk, paddingVertical: space(0.875), paddingHorizontal: space(1.5) },
  typeChips: { gap: space(1), paddingVertical: space(1), paddingHorizontal: space(0.5) },
  typeChip: { paddingVertical: space(0.75), paddingHorizontal: space(1.5), borderRadius: 999, backgroundColor: t.colors.lapisWash },
  more: { borderTopWidth: 1, borderTopColor: t.colors.rule, paddingTop: space(2.5), paddingBottom: space(1), alignItems: "center" },
  aiNote: { textAlign: "center", fontSize: 12, paddingTop: space(1.5), paddingBottom: space(1), paddingHorizontal: space(2) },
}));

/* The mic in the search bar: speak a search (voice search, December 2026 build). */
function MicButton({ on, level, color, onPress }: { on: boolean; level: SharedValue<number>; color: string; onPress: () => void }) {
  return (
    <Pressable ref={spot("search.mic")} accessibilityRole="button" accessibilityLabel={on ? "Stop listening" : "Search by voice"} onPress={onPress} hitSlop={8} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}>
      {on ? (
        <LevelRing level={level} style={{ position: "absolute", width: 34, height: 34, borderRadius: 17, backgroundColor: color }} base={0.14} gain={0.3} from={0.8} grow={0.35} />
      ) : null}
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z" stroke={color} strokeWidth={1.8} fill={on ? color : "none"} />
        <Path d="M6 11a6 6 0 0 0 12 0M12 17v3.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      </Svg>
    </Pressable>
  );
}

function SearchIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Circle cx={11} cy={11} r={6.5} stroke={color} strokeWidth={1.8} fill="none" />
      <Path d="M16 16l4.5 4.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

/* A reference as a result: "93" the surah, "13:28" the ayah, "2:155-157" one passage card. */
function expandRef(ref: string): Item[] {
  const [sn, range] = ref.split(":");
  const surah = SURAHS[Number(sn) - 1];
  if (!surah) return [];
  if (!range) return [{ kind: "surah", n: surah.n }];
  const [a, b] = range.split("-").map(Number);
  if (!(a >= 1 && a <= surah.ayahs)) return [];
  const to = Math.min(b || a, surah.ayahs);
  if (to > a) return [{ kind: "passage", surah: surah.n, from: a, to }];
  return [{ kind: "ayah", index: surah.start + a - 1 }];
}

function PlayButton({ on, color, label, onPress }: { on: boolean; color: string; label: string; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop" : label} onPress={onPress} hitSlop={10} style={[s.play, { borderColor: color }]}>
      <Svg width={12} height={12} viewBox="0 0 12 12">
        {on ? <Path d="M2.5 2.5h7v7h-7z" fill={color} /> : <Path d="M3.2 1.6v8.8L10.4 6z" fill={color} />}
      </Svg>
    </Pressable>
  );
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const CHIP_H = 40;
/* Spoken words, each fading in as it arrives; the line keeps its end in view. */
function HeardWords({ text, still }: { text: string; still: boolean }) {
  const theme = useTheme();
  const ref = useRef<ScrollView>(null);
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <ScrollView
        ref={ref}
        horizontal
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        onContentSizeChange={() => ref.current?.scrollToEnd({ animated: !still })}
        contentContainerStyle={{ alignItems: "center", flexGrow: 1 }}
      >
        {words.map((w, i) => (
          <Animated.Text
            key={`${i}-${w}`}
            entering={still ? undefined : FadeIn.duration(320).easing(Easing.out(Easing.cubic))}
            style={{ fontFamily: FONTS.uiRegular, fontSize: 17, color: theme.colors.ink }}
          >
            {i === 0 ? w : ` ${w}`}
          </Animated.Text>
        ))}
      </ScrollView>
    </View>
  );
}

export default function Home() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const rememberSearch = usePrefs((st) => st.rememberSearch);
  const translationId = usePrefs((st) => st.translationId) ?? 20;
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  /* Voice search: what is said types itself into the bar, and the search runs as usual. */
  const speakable = canSpeak();
  const [finding, setFinding] = useState(false);
  const [listening, setListening] = useState(false);
  /* The voice level is read only by the mic ring (LevelRing), so Search is not redrawn ten times a second. */
  const voiceLevel = useSharedValue(0);
  const voice = useRef<Voice | null>(null);
  const input = useRef<TextInput>(null);
  const toggleVoice = async () => {
    if (voice.current) return voice.current.stop();
    Keyboard.dismiss();
    setListening(true);
    voice.current = await startVoice({
      onText: (text) => text && setQuery(text),
      onLevel: (l) => {
        voiceLevel.value = l;
      },
      onEnd: (error) => {
        voice.current = null;
        setListening(false);
        voiceLevel.value = 0;
        if (error === "permission") Alert.alert("Voice search", "Allow the microphone and speech recognition for Durus in Settings to search by voice.");
      },
    }).catch(() => null);
    if (!voice.current) setListening(false);
  };
  useEffect(() => () => voice.current?.cancel(), []);

  /*
    Tapping the Search tab while already on Search goes back to the Search
    home (owner, 14 Dec): the query clears and the keyboard goes away. Coming
    back from another tab keeps the results; tabPress fires before the jump,
    so this screen is not yet focused then.
  */
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    /* Read from context, not useNavigation, so it also renders outside a navigator (tests). */
    const nav = navigation as unknown as { addListener: (e: "tabPress", fn: () => void) => () => void; isFocused: () => boolean } | undefined;
    if (!nav) return;
    return nav.addListener("tabPress", () => {
      if (!nav.isFocused()) return;
      voice.current?.cancel();
      Keyboard.dismiss();
      setQuery("");
    });
  }, [navigation]);
  const still = useReducedMotion();
  const lastRead = usePrefs((st) => st.lastRead);
  /* Their name from onboarding (or, failing that, the account's first name,
     filled in by ClerkGate). */
  const savedName = usePrefs((st) => st.name);
  const greetName = savedName.trim().split(/\s+/)[0] ?? "";
  /* Looked at again on coming back, at midnight, and when a chosen ayah's time is up: Durus can stay open for days. */
  const [now, setNow] = useState(() => new Date());
  const hijri = useMemo(() => hijriDate(now), [now]);
  const typing = query.trim().length > 0;

  const result = useMemo(() => search(query, searchKeys), [query]);

  /*
    Ask: anything typed in words also goes to the free AI on the Durus server,
    after a pause in typing. Its picks lead the list; the local results follow.
    References, juz and surah names are answered locally and never asked.
    While a question is out, the list waits with the loader rather than
    showing the local results and then swapping them for the AI's (owner,
    20 Nov). Offline, or after six seconds, the local results show alone.
  */
  const [ai, setAi] = useState<{ q: string; a: AskAnswer } | null>(null);
  const [asking, setAsking] = useState(false);
  const [settled, setSettled] = useState<string | null>(null);
  /* The AI part could not answer this search (offline, busy, too many, slow): said in the line above the results, never as "Nothing found" (owner, 18 Dec). */
  const [failed, setFailed] = useState<{ q: string; why: AskFailure } | null>(null);
  /* Sends the waiting search now (the keyboard's Search key). */
  const fireNow = useRef<(() => void) | null>(null);
  /* The first search that would go to the AI waits for a one-time notice
     (Apple 5.1.2(i)). It sits at the top of the results once typing pauses,
     never as an alert (owner, 14 Dec: the first minutes were too jarring).
     Until Continue, and after "Not now", the results are the phone's own. */
  const aiNoticeSeen = usePrefs((st) => st.aiNoticeSeen);
  const setAiNoticeSeen = usePrefs((st) => st.setAiNoticeSeen);
  const wantsAi = typing && !result.label && /[a-z]{3}/i.test(query) && !/^\s*\d/.test(query);
  const askable = wantsAi && aiNoticeSeen;
  const noticeDue = wantsAi && !aiNoticeSeen && quranApiConfigured();
  const [noticeUp, setNoticeUp] = useState(false);
  const [aiLater, setAiLater] = useState(false);
  useEffect(() => {
    if (!noticeDue) return setNoticeUp(false);
    if (noticeUp) return;
    const id = setTimeout(() => setNoticeUp(true), 450);
    return () => clearTimeout(id);
  }, [noticeDue, noticeUp, query]);
  useEffect(() => {
    if (!askable) {
      setAsking(false);
      return;
    }
    const k = askKey(query);
    /* From the last keystroke to the results on screen (src/lib/searchTiming.ts). */
    const started = Date.now();
    /* Asked before on this phone, or a common search answered in the app
       (askSeed.ts): shown at once, nothing to wait for. askQuran then keeps
       the server's current answer for a seeded one, quietly, for next time. */
    if (askedBefore(query)) {
      void askQuran(k);
      reportSearchTiming(k, Date.now() - started, "phone");
      setAsking(false);
      setSettled(k);
      return;
    }
    let alive = true;
    let done = false;
    setAsking(true);
    setFailed(null);
    const settle = (how?: "server" | "none" | "slow") => {
      if (how) reportSearchTiming(k, Date.now() - started, how);
      done = true;
      setAsking(false);
      setSettled(k);
    };
    let giveUp: ReturnType<typeof setTimeout> | null = null;
    /* After a failure the keyboard's Search key asks again. */
    const again = () => {
      done = false;
      setFailed(null);
      setAsking(true);
      setSettled(null);
      if (giveUp) clearTimeout(giveUp);
      giveUp = setTimeout(tooSlow, 20000);
      void go();
    };
    const tooSlow = () => {
      if (!alive || done) return;
      setFailed({ q: k, why: "slow" });
      settle("slow");
      fireNow.current = again;
    };
    const go = async () => {
      fireNow.current = null;
      count("search:ask");
      let r = await askQuranResult(k, translationId);
      /* A dropped connection or a server hiccup is tried once more. An empty
         answer is not: the server already asked every model it should, and
         asking again cost "owl" eight more seconds (owner, 15 Dec). Nor is
         "busy" or "too many", where asking again only adds to the load. */
      if (alive && !done && r.failed && worthRetry(r.failed, r.status)) {
        await new Promise((res) => setTimeout(res, 800));
        if (alive && !done) r = await askQuranResult(k, translationId);
      }
      if (!alive || done) return;
      if (r.answer) setAi({ q: k, a: r.answer });
      setFailed(r.failed ? { q: k, why: r.failed } : null);
      settle(r.answer && r.answer.results.length > 0 ? "server" : "none");
      if (r.failed) fireNow.current = again;
    };
    const id = setTimeout(go, 450);
    /* The keyboard's Search key asks at once, without the pause for more typing. */
    fireNow.current = () => {
      clearTimeout(id);
      void go();
    };
    /*
      The list waits for the answer (usually two to five seconds) and never
      shows the local results first only to swap them out (owner, 14 Dec: the
      zakat list flashed). Only if the server is very slow do the local results
      show, and a later answer then stays out of the list; it is kept, so the
      same search next time is instant.
    */
    giveUp = setTimeout(tooSlow, 20000);
    return () => {
      alive = false;
      fireNow.current = null;
      clearTimeout(id);
      if (giveUp) clearTimeout(giveUp);
    };
  }, [query, askable, translationId]);
  /* The phone's saved answers load once, early, so a repeat search needs no network. */
  useEffect(() => {
    void warmAsked();
  }, []);
  const saved = askable ? askedBefore(query) : null;
  const picks = saved ?? (askable && ai && ai.q === askKey(query) ? ai.a : null);
  /* A question is out and its answer is not in yet. */
  const waiting = askable && !saved && quranApiConfigured() && settled !== askKey(query);

  /* Show more: extra AI places for this query, added after the list. `done`
     once a round finds nothing new. Belongs to one query, so a new search starts clean. */
  const [more, setMore] = useState<{ q: string; results: AskAnswer["results"]; related?: string; done: boolean } | null>(null);
  const [moreBusy, setMoreBusy] = useState<string | null>(null);
  const extra = askable && more && more.q === askKey(query) ? more : null;
  const loadingMore = askable && moreBusy === askKey(query);

  /* Results as one list of ayahs and surahs, plus one line saying what they are. */
  const fresh = useMemo(() => {
    const out: Item[] = [];
    if (waiting) return { items: out, caption: null };
    const seen = new Set<string>();
    let limit = MAX_RESULTS;
    const add = (it: Item) => {
      const k = itemId(it);
      if (seen.has(k) || out.length >= limit) return;
      /* An ayah already inside a passage card is not listed again. */
      if (it.kind === "ayah" && out.some((o) => o.kind === "passage" && it.index >= passageStart(o) && it.index < passageStart(o) + o.to - o.from + 1)) return;
      seen.add(k);
      out.push(it);
    };
    /* Room is kept for the close ones, which come after everything that is about the search. */
    const close = (picks?.results ?? []).filter((r) => r.near);
    limit -= close.length;
    for (const r of picks?.results ?? []) if (!r.near) expandRef(r.ref).forEach((it, i) => add(i === 0 ? { ...it, reason: r.reason, src: r.ref } : it));
    const themes = result.hits.filter((h) => h.kind === "theme").slice(0, 2);
    for (const h of themes) if (h.kind === "theme") for (const r of h.theme.refs) expandRef(r).forEach(add);
    for (const h of result.hits) {
      if (h.kind === "surah") add({ kind: "surah", n: h.surah });
      else if (h.kind === "ayah" || h.kind === "text" || h.kind === "juz") add({ kind: "ayah", index: h.index });
    }
    /* The first place that is only close to the search carries the line above it (owner, 17 Dec). */
    let split = false;
    const addClose = (r: AskAnswer["results"][number], related: string | undefined, src?: string) =>
      expandRef(r.ref).forEach((it, i) => {
        const had = out.length;
        add(i === 0 ? { ...it, reason: r.reason, src } : it);
        if (!r.near || split || had === 0 || out.length === had) return;
        split = true;
        out[had].near = related ? `That is all we found on this. Here are similar verses, about ${related}.` : "That is all we found on this. Here are similar verses.";
      });
    limit += close.length;
    for (const r of close) addClose(r, picks?.related, r.ref);
    /* Show more picks come last, with room made for each. */
    if (extra) {
      limit = out.length + extra.results.length;
      for (const r of extra.results) addClose(r, extra.related);
    }
    let cap: string | null = null;
    const first = themes[0];
    if (picks && picks.results.length > 0) cap = (picks.line || "Suggested for you").replace(/[:\s]+$/, "");
    /* The AI part did not answer: said plainly, with whatever the app found on its own under it. */
    else if (askable && failed && failed.q === askKey(query)) cap = askFailureLine(failed.why, out.length > 0);
    else if (first && first.kind === "theme") cap = first.theme.kind === "passage" ? first.theme.label : `For ${lower(first.theme.label)}`;
    else if (result.label) cap = result.label;
    else if (result.hits.some((h) => h.kind === "text")) cap = `${result.total} ${result.total === 1 ? "place" : "places"} with "${query.trim()}"`;
    else if (typing && out.length === 0 && asking) cap = null;
    /* A word no ayah uses says so ("No ayah uses the word "owl" in the English translation"). */
    else if (typing && out.length === 0 && picks?.settled && picks.line) cap = picks.line;
    else if (typing && out.length === 0) cap = "Nothing found";
    return { items: out, caption: cap };
  }, [result, query, typing, picks, asking, waiting, extra, askable, failed]);

  /*
    English under each ayah: from the phone if fetched before, else the server.

    The list on screen waits for its English, so results arrive once, whole
    (the owner, 14 Dec: they showed, then flashed and redrew when the
    translations landed). Until a new list's English is in, the one before
    stays up (or the loader, the first time); after 1.5 s it shows anyway.
  */
  const [english, setEnglish] = useState<Record<string, string>>({});
  const englishNow = useRef(english);
  englishNow.current = english;
  const sparkleNow = !!picks && picks.results.length > 0;
  const [view, setView] = useState<{ items: Item[]; caption: string | null; sparkle: boolean }>({ items: [], caption: null, sparkle: false });
  useEffect(() => {
    const next = { items: fresh.items, caption: fresh.caption, sparkle: sparkleNow };
    const keys = fresh.items.flatMap((i) => {
      if (i.kind === "passage") return [`${i.surah}:${i.from}`];
      if (i.kind !== "ayah") return [];
      const r = refOf(i.index);
      return [`${r.surah}:${r.ayah}`];
    });
    if (keys.every((k) => englishNow.current[k] !== undefined)) {
      setView(next);
      return;
    }
    let alive = true;
    const fallback = setTimeout(() => alive && setView(next), 1500);
    /* At once: the search's English usually came with its answer and is already cached. */
    const id = setTimeout(() => {
      loadVerseTranslations(keys, translationId).then((c) => {
        if (!alive) return;
        clearTimeout(fallback);
        setEnglish({ ...c });
        setView(next);
      });
    }, 0);
    return () => {
      alive = false;
      clearTimeout(id);
      clearTimeout(fallback);
    };
  }, [fresh, sparkleNow, translationId]);
  const { items, caption } = view;
  /* A first list is fetching its English: the loader stays. */
  const holding = view.items.length === 0 && fresh.items.length > 0;

  /* Whether the results have been scrolled by hand since this query began (for loading more at the end). */
  const dragged = useRef(false);
  useEffect(() => {
    dragged.current = false;
  }, [query]);
  const queryNow = useRef(query);
  queryNow.current = query;
  /* The new places are in but still waiting for their English (the list holds until it lands), so the
     footer keeps saying it is looking rather than flashing Show more back for a moment (owner, 14 Dec). */
  const settlingMore = !!extra && extra.results.length > 0 && fresh.items.length > items.length;
  const fetchingMore = loadingMore || settlingMore;
  const showMore = (auto = false) => {
    if (fetchingMore || extra?.done) return;
    if (!auto) haptics.select();
    const k = askKey(query);
    setMoreBusy(k);
    askMore(k, items.map(itemRef)).then((a) => {
      setMoreBusy((b) => (b === k ? null : b));
      /* Offline or a failed call: leave the button so it can be tried again. */
      if (!a || askKey(queryNow.current) !== k) return;
      setMore((m) => {
        const before = m && m.q === k ? m.results : [];
        return { q: k, results: [...before, ...a.results], related: (before.length > 0 ? m?.related : undefined) ?? a.related, done: a.results.length === 0 };
      });
    });
  };
  const canMore = askable && !waiting && items.length > 0 && quranApiConfigured();

  /* Suggestions as you type (the owner, 13 Dec 2026): a few, in a row under the bar, whatever the results. */
  const completions = useMemo(() => (typing && !listening ? complete(query, 8) : []), [query, typing, listening]);

  /* Did you mean: offered only when the corrected words find a topic or surah the typed ones did not. */
  const fix = useMemo(() => {
    if (!typing || listening) return null;
    const c = correct(query);
    if (!c) return null;
    const useful = (r: typeof result) => r.hits.some((h) => h.kind === "theme" || h.kind === "surah");
    return !useful(result) && useful(search(c, searchKeys)) ? c : null;
  }, [query, typing, listening, result]);

  /* Press and hold a result: what it is, why it came up, and its neighbours from this search. */
  const [preview, setPreview] = useState<Preview | null>(null);
  const hold = (item: Item) => {
    haptics.hold();
    Keyboard.dismiss();
    const surah = item.kind === "surah" ? item.n : item.kind === "passage" ? item.surah : refOf(item.index).surah;
    const at = item.kind === "ayah" ? item.index : item.kind === "passage" ? passageStart(item) : undefined;
    const related = items
      .filter((it): it is Item & { kind: "ayah"; index: number } => it.kind === "ayah" && refOf(it.index).surah === surah && it.index !== at)
      .map((it) => it.index)
      .slice(0, 5);
    setPreview({ surah, index: at, why: item.reason ?? caption, related, flag: item.src });
  };

  /*
    Hear it: the play button on an ayah or passage streams the recitation in
    the learner's reciter (a downloaded surah plays from the phone). A passage
    plays on, ayah after ayah, to its end. Stops on a new search, a second tap,
    or leaving the screen.
  */
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const canPlay = canPlayWordAudio() && quranApiConfigured();
  const [playing, setPlaying] = useState<string | null>(null);
  const playRun = useRef(0);
  const stopPlaying = useCallback(() => {
    playRun.current++;
    stopAudio();
    setPlaying(null);
  }, []);
  useEffect(() => stopPlaying, [query, stopPlaying]);
  useFocusEffect(useCallback(() => stopPlaying, [stopPlaying]));
  /* Search stays mounted under the other tabs and the reader: the placeholder stops typing while it is out of sight. */
  const [onScreen, setOnScreen] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setOnScreen(true);
      return () => setOnScreen(false);
    }, []),
  );
  const play = (item: Item) => {
    if (item.kind === "surah") return;
    const id = itemId(item);
    if (playing === id) return stopPlaying();
    const run = ++playRun.current;
    stopAudio();
    setPlaying(id);
    const surah = item.kind === "passage" ? item.surah : refOf(item.index).surah;
    let ayah = item.kind === "passage" ? item.from : refOf(item.index).ayah;
    const last = item.kind === "passage" ? item.to : ayah;
    const next = () => {
      if (run !== playRun.current) return;
      if (ayah < last) {
        ayah++;
        void step();
      } else setPlaying(null);
    };
    const step = async () => {
      const key = `${surah}:${ayah}`;
      const cut = isCut(reciterId);
      const own = cut ? null : await ayahAudioUrl(key, reciterId);
      if (run !== playRun.current) return;
      if (!own) {
        /* A voice, or an ayah, with no file of its own: out of the surah's recording. */
        const to = cut ? last : ayah;
        const [a, b] = await Promise.all([ayahCut(surah, ayah, reciterId), ayahCut(surah, to, reciterId)]);
        if (run !== playRun.current) return;
        if (a && b) {
          let heard = false;
          const over = () => {
            if (heard || run !== playRun.current) return;
            heard = true;
            stopAudio();
            ayah = to;
            next();
          };
          if (!playThen(a.url, over, undefined, { fromMs: a.fromMs || undefined, onTime: (ms) => void (ms >= b.toMs && over()) })) setPlaying(null);
          return;
        }
      }
      const url = own ?? (await standIn(key, reciterId));
      if (run !== playRun.current) return;
      if (!url) return setPlaying(null);
      if (!playThen(localAudio(reciterId, key, url) ?? url, next)) return setPlaying(null);
      /* Ready the next ayah while this one plays, so there is no gap. */
      if (ayah < last) void ayahAudioUrl(`${surah}:${ayah + 1}`, reciterId);
    };
    void step();
  };

  /* Today's ayah, open as a card over Search. */
  const [card, setCard] = useState<TodayAyah | null>(null);
  const openTo = (surah: number, ayah?: number) => {
    Keyboard.dismiss();
    router.push(ayah ? `/surah/${surah}?ayah=${ayah}` : `/surah/${surah}`);
  };
  const open = (surah: number, ayah?: number) => {
    rememberSearch(query);
    openTo(surah, ayah);
  };

  const renderItem = ({ item }: { item: Item }) => {
    if (item.kind === "surah") {
      const x = SURAHS[item.n - 1];
      return (
        <Pressable accessibilityRole="button" accessibilityLabel={`Surah ${x.en}`} accessibilityHint="Press and hold for why it came up" onPress={() => open(x.n)} onLongPress={() => hold(item)} delayLongPress={350} style={[s.item, { flexDirection: "row", alignItems: "center", gap: space(1.5) }]}>
          <View style={{ flex: 1, gap: 2 }}>
            {/* The AI's reason when it gave one, else the surah's own line, so a whole surah reads like the ayahs around it. */}
            {item.reason || surahLine(x.n) ? (
              <Text variant="label" color="lapis">
                {item.reason || surahLine(x.n)}
              </Text>
            ) : null}
            <Text>{x.en}</Text>
            <Text variant="label" color="inkFaint">{`Surah ${x.n}, ${x.meaning}, ${x.ayahs} ayahs`}</Text>
          </View>
          <Text selectable={false} style={s.ar}>
            {arabicLine(x.ar)}
          </Text>
        </Pressable>
      );
    }
    if (item.kind === "passage") {
      const x = SURAHS[item.surah - 1];
      const key = `${item.surah}:${item.from}`;
      const count = item.to - item.from + 1;
      const where = `${x.en} ${item.surah}:${item.from} to ${item.to}`;
      return (
        <Pressable accessibilityRole="button" accessibilityLabel={`${where}, ${count} ayahs`} accessibilityHint="Opens at the start of the passage. Press and hold for why it came up" onPress={() => open(item.surah, item.from)} onLongPress={() => hold(item)} delayLongPress={350} style={s.item}>
          {item.reason ? (
            <Text variant="label" color="lapis">
              {item.reason}
            </Text>
          ) : null}
          <Text selectable={false} numberOfLines={3} style={s.ayah}>
            {ayahForDisplay(passageStart(item))}
          </Text>
          {english[key] ? (
            <Text numberOfLines={3} style={s.english}>
              {english[key]}
            </Text>
          ) : null}
          <View style={s.foot}>
            <Text variant="label" color="inkFaint" style={{ flex: 1 }}>{`${where}, ${count} ayahs`}</Text>
            {canPlay ? <PlayButton on={playing === itemId(item)} color={theme.colors.lapis} label={`Play ${where}`} onPress={() => play(item)} /> : null}
          </View>
        </Pressable>
      );
    }
    const r = refOf(item.index);
    const key = `${r.surah}:${r.ayah}`;
    const x = SURAHS[r.surah - 1];
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${x.en} ${key}`} accessibilityHint="Press and hold for why it came up" onPress={() => open(r.surah, r.ayah)} onLongPress={() => hold(item)} delayLongPress={350} style={s.item}>
        {item.reason ? (
          <Text variant="label" color="lapis">
            {item.reason}
          </Text>
        ) : null}
        <Text selectable={false} numberOfLines={4} style={s.ayah}>
          {ayahForDisplay(item.index)}
        </Text>
        {english[key] ? (
          <Text numberOfLines={4} style={s.english}>
            {english[key]}
          </Text>
        ) : null}
        <View style={s.foot}>
          <Text variant="label" color="inkFaint" style={{ flex: 1 }}>{`${x.en} ${key}`}</Text>
          {canPlay ? <PlayButton on={playing === itemId(item)} color={theme.colors.lapis} label={`Play ${x.en} ${key}`} onPress={() => play(item)} /> : null}
        </View>
      </Pressable>
    );
  };

  /*
    Idle, the bar rests in the middle of the screen under the mark and the
    question. Start typing and it glides to the top, the head folding away,
    and results gather beneath. A glide rather than a jump, and the bar itself is
    only ever moved, never faded, so its glass always draws.
  */
  const active = focused || typing;
  /* Idle, the mark, question and bar sit truly centred in the space between
     the greeting and the tab bar, measured rather than guessed. */
  /* Start from the window size so the first frame is already centred; the
     measured height only refines it, so opening the tab does not jump. */
  const win = useWindowDimensions();
  const tabTop = useTabTop();
  const [bodyH, setBodyH] = useState(win.height - tabTop);
  const [kbH, setKbH] = useState(0);
  useEffect(() => {
    /* Android only tells of the keyboard once it is up or down. */
    const android = Platform.OS === "android";
    const show = Keyboard.addListener(android ? "keyboardDidShow" : "keyboardWillShow", (e) => setKbH(e.endCoordinates.height));
    const hide = Keyboard.addListener(android ? "keyboardDidHide" : "keyboardWillHide", () => setKbH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const idleTop = Math.max(space(2), Math.round((bodyH - TOP_ROW - TAB_ROOM - HEAD - BAR_H) / 2));
  /* An ayah the other one chose takes the chip's place; only a glow round it says so, blue for the giver's choices and pink for hers (owner, 25 Dec). */
  const gift = useExtras((st) => st.gift ?? null);
  const ayahOpened = useExtras((st) => st.ayahOpened ?? null);
  const sent = ayahToShow(gift, ayahOpened, now);
  const ends = sent && ayahOpened?.at === sent.at && ayahOpened.when ? ayahOpened.when + CHOSEN_MS : Infinity;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") setNow(new Date());
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const id = setTimeout(() => setNow(new Date()), Math.max(1000, Math.min(midnight, ends) - Date.now() + 500));
    return () => clearTimeout(id);
  }, [now, ends]);
  const today = useMemo(
    () => (sent ? { label: `Today's ayah: ${SURAHS[sent.surah - 1].en} ${sent.surah}:${sent.ayah}`, surah: sent.surah, ayah: sent.ayah } : todayPick(now)),
    [now, sent],
  );
  /* Glitters until it has been opened: today's own by its day, a chosen one by when it was chosen. */
  const todayKey = sent ? sent.at : `${now.toDateString()} ${today.surah}:${today.ayah ?? 0}`;
  const unopened = usePrefs((st) => st._hydrated && st.todayOpened !== todayKey);
  /* In January, the way back into the 2026 recap, under today's ayah (owner, 1 Jan). */
  const recap = useRecap(now);
  const chipsH = CHIP_H + (recap ? space(1.75) + RECAP_H : 0);
  const activeTop = space(1);
  /* The group stays centred while the bar is only tapped, lifting just
     enough to clear the keyboard. Once typing starts the mark and question
     fold away and the bar glides to the top, so results have the screen. */
  let target = idleTop;
  let fold = 0;
  const lift = kbH > 0 ? Math.round(bodyH - kbH - space(3) - BAR_H - TOP_ROW - HEAD) : idleTop;
  if (typing) {
    /* Results need the room (the standard search pattern, and the owner's
       pick after trying the alternatives): the head folds away and the bar
       takes the top under the greeting. */
    target = activeTop;
    fold = 1;
  } else if (focused) {
    if (lift >= activeTop) target = Math.min(idleTop, lift);
    else {
      target = activeTop;
      fold = 1;
    }
  }
  const top = useSharedValue(idleTop);
  const p = useSharedValue(0);
  /* The results' reveal: they rise and fade in while the bar glides up. */
  const r = useSharedValue(0);
  useEffect(() => {
    /* Typing starts a slow, eased glide to the top (the owner's ask: glide
       as the results appear, not snap); the keyboard lift stays quick. */
    const glide = typing ? 620 : 300;
    const cfg = { duration: still ? 0 : glide, easing: Easing.inOut(Easing.cubic) };
    top.value = withTiming(target, cfg);
    p.value = withTiming(fold, cfg);
  }, [target, fold, still, typing, top, p]);
  useEffect(() => {
    r.value = typing ? withTiming(1, { duration: still ? 0 : 700, easing: Easing.out(Easing.cubic) }) : 0;
  }, [typing, still, r]);
  /* Shared values only inside a worklet: calling an ordinary function such
     as space() there runs on the UI thread and crashes a release build. */
  const spacer = useAnimatedStyle(() => ({ height: top.value }));
  const head = useAnimatedStyle(() => ({ height: HEAD * (1 - p.value), opacity: 1 - p.value }));
  const reveal = useAnimatedStyle(() => ({ flex: 1, opacity: r.value, transform: [{ translateY: (1 - r.value) * 28 }] }));

  return (
    <TabSafe style={s.safe}>
      <Breath frost={typing && items.length > 0} words="top" />
      {typing ? null : <Glyphs />}
      {/* A tap on any empty part of the screen, above the bar or below it,
          puts the keyboard away (the owner's ask, 4 Dec 2026). Buttons, the
          bar and the results claim their own taps first. */}
      <View
        style={s.body}
        onLayout={(e) => setBodyH(e.nativeEvent.layout.height)}
        onStartShouldSetResponder={() => focused}
        onResponderRelease={() => Keyboard.dismiss()}
      >
        {typing ? null : <NameBehind />}
        <TopBar title={greetName ? `Assalamu alaikum, ${greetName}` : "Assalamu alaikum"} subtitle={hijri} guide="search" left={<BookmarksButton />} />
        <Animated.View style={spacer} />
        {/* Today's chip, centred in the room above the mark. Glass, so it grows in by scale, never by opacity. */}
        {!active && idleTop > chipsH + space(recap ? 1 : 4) ? (
          <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: TOP_ROW + Math.round((idleTop - chipsH) / 2), alignItems: "center", gap: space(1.75) }}>
            <Animated.View entering={still ? undefined : ZoomIn.duration(360).easing(Easing.out(Easing.cubic))}>
              <Pressable ref={spot("search.today")} accessibilityRole="button" accessibilityLabel={today.label} onPress={() => {
                  usePrefs.getState().setTodayOpened(todayKey);
                  /* Kept from the first opening: it stays 24 hours from then. */
                  if (sent && ayahOpened?.at !== sent.at) useExtras.getState().markAyahOpened(sent.at, Date.now());
                  /* An ayah opens as a card here (owner, 28 Dec); Al Kahf on a Friday is a whole surah, so it opens to read. */
                  if (today.ayah) {
                    Keyboard.dismiss();
                    setCard({ surah: today.surah, ayah: today.ayah });
                  } else openTo(today.surah);
                }}>
                {unopened ? <ChipGlitter on={onScreen} glow={!sent} radius={CHIP_H} /> : null}
                {/* A plain ring behind the glass, so the glass itself is untouched. */}
                {sent ? (
                  <View
                    testID="chosen-glow"
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      top: -2,
                      bottom: -2,
                      left: -2,
                      right: -2,
                      borderRadius: CHIP_H,
                      borderWidth: 2,
                      borderColor: CHOSEN_GLOW[sent.by],
                      shadowColor: CHOSEN_GLOW[sent.by],
                      shadowOpacity: 0.9,
                      shadowRadius: 10,
                      shadowOffset: { width: 0, height: 0 },
                    }}
                  />
                ) : null}
                <Glass interactive style={[s.pill, { height: CHIP_H, paddingVertical: 0 }]}>
                  <Text variant="label" style={{ color: theme.colors.lapis }}>
                    {"✦"}
                  </Text>
                  <Text variant="label" color="inkSoft">
                    {today.label}
                  </Text>
                </Glass>
              </Pressable>
            </Animated.View>
            {recap ? (
              <Animated.View entering={still ? undefined : ZoomIn.delay(160).duration(420).easing(Easing.out(Easing.cubic))}>
                <RecapPill on={onScreen} />
              </Animated.View>
            ) : null}
          </View>
        ) : null}
        <Animated.View style={[s.head, head]} pointerEvents={fold ? "none" : "auto"}>
          {/* The head is a set height (HEAD) and clips: with the question on two lines (a narrow phone, larger
              text) the mark above it was cut off. So the question keeps to one line, and both stop growing
              where the head is full: 46 x 1.2 + 6 + 30 x 1.2 + 20 = 117 of 118. */}
          <Arabic variant="title" color="lapis" maxFontSizeMultiplier={1.2}>
            دُرُوس
          </Arabic>
          <Text variant="pageTitle" style={s.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.2}>
            What would you like to read?
          </Text>
        </Animated.View>

        {/* The whole bar focuses the field, so a tap near its edge never closes the keyboard. */}
        <View ref={spot("search.bar")} onStartShouldSetResponder={() => true} onResponderRelease={() => input.current?.focus()}>
        <Glass interactive style={s.bar}>
          <SearchIcon color={theme.colors.inkSoft} />
          <View style={{ flex: 1, justifyContent: "center" }}>
            {query.length === 0 ? (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={{ flex: 1, justifyContent: "center" }}>
                  {listening ? (
                    <Text color="inkSoft" style={{ fontSize: 17 }}>
                      Listening…
                    </Text>
                  ) : (
                    <Typewriter style={{ fontSize: 17 }} paused={!onScreen} />
                  )}
                </View>
              </View>
            ) : null}
            {/* While listening, the words fade in one by one as they are heard
                (the owner's ask, 4 Dec 2026), over the field's own text, which
                is hidden meanwhile; the search still runs on every word. */}
            {listening && query.length > 0 ? <HeardWords text={query} still={still} /> : null}
            <TextInput
              ref={input}
              value={query}
              onChangeText={setQuery}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              style={[s.input, listening && query.length > 0 && { color: "transparent" }]}
              returnKeyType="search"
              onSubmitEditing={() => fireNow.current?.()}
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="while-editing"
              accessibilityLabel="Search the Quran"
            />
          </View>
          {/* Recite to find (the waveform), beside the mic that speaks a search, on a build with the recitation engine (the owner's pick, 4 Dec 2026). */}
          {canRecite() && query.length === 0 && !listening ? (
            <Pressable ref={spot("search.recite")} accessibilityRole="button" accessibilityLabel="Recite an ayah to find it" onPress={() => setFinding(true)} hitSlop={8} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}>
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Path d="M3.5 10.5v3M7.5 7v10M11.5 4v16M15.5 8v8M19.5 10.5v3" stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinecap="round" fill="none" />
              </Svg>
            </Pressable>
          ) : null}
          {speakable && (query.length === 0 || listening) ? <MicButton on={listening} level={voiceLevel} color={listening ? theme.colors.lapis : theme.colors.inkSoft} onPress={toggleVoice} /> : null}
        </Glass>
        </View>

        {typing ? (
          <Animated.View style={reveal}>
            <FlatList
            style={{ flex: 1 }}
            data={items}
            keyExtractor={itemId}
            extraData={playing}
            renderItem={renderItem}
            ItemSeparatorComponent={({ leadingItem }: { leadingItem: Item }) => {
              const next = items[items.indexOf(leadingItem) + 1];
              if (!next?.near) return <View style={s.rule} />;
              return (
                <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.colors.rule, paddingVertical: space(2.25) }}>
                  <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                    {next.near}
                  </Text>
                </View>
              );
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
            /* Android does not move a list for the keyboard, so the room is added by hand there. */
            contentContainerStyle={{ paddingBottom: space(12) + (Platform.OS === "android" ? kbH : 0) }}
            /* Scrolling on past the end asks for more too, as Show more does; only once the
               reader has scrolled, so a short list does not fetch on its own. */
            onScrollBeginDrag={() => {
              dragged.current = true;
            }}
            onEndReachedThreshold={0.15}
            onEndReached={() => {
              if (dragged.current && canMore) showMore(true);
            }}
            ListHeaderComponent={
              <View>
                {completions.length > 0 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.typeChips}>
                    {completions.map((c) => (
                      <Pressable
                        key={c}
                        accessibilityRole="button"
                        accessibilityLabel={`Search ${c}`}
                        onPress={() => {
                          haptics.select();
                          setQuery(c);
                        }}
                        style={s.typeChip}
                      >
                        <Text variant="label" color="lapis" numberOfLines={1}>
                          {c}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
                {fix ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Did you mean ${fix}`} onPress={() => setQuery(fix)} style={s.caption}>
                    <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                      {"Did you mean "}
                      <Text variant="label" color="lapis">
                        {fix}
                      </Text>
                      {"?"}
                    </Text>
                  </Pressable>
                ) : null}
                {soundsLikeCrisis(query) ? <CrisisCard /> : null}
                {noticeUp ? aiLater ? <AiOff onUse={() => setAiLater(false)} /> : <AiNotice onContinue={setAiNoticeSeen} onLater={() => setAiLater(true)} /> : null}
                {waiting || holding ? <Seeking /> : null}
                {caption ? (
                  <View style={s.caption} accessible accessibilityLabel={view.sparkle ? `Suggested by AI. ${caption}` : caption}>
                    {/* The sparkle is a character in the text, so it sits before the first word and the note stays centred. */}
                    <Text variant="label" color="inkSoft" style={{ textAlign: "center", flexShrink: 1 }}>
                      {view.sparkle ? <Text style={{ color: theme.colors.lapis }}>{"✦  "}</Text> : null}
                      {caption}
                    </Text>
                  </View>
                ) : null}
              </View>
            }
            ListFooterComponent={
              <>
              {canMore ? (
                <View style={s.more}>
                  {extra?.done ? (
                    <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
                      That is everything we found.
                    </Text>
                  ) : fetchingMore ? (
                    <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
                      Looking for more places
                    </Text>
                  ) : (
                    <Pressable accessibilityRole="button" accessibilityLabel="Show more places" onPress={() => showMore()} style={{ alignSelf: "center" }}>
                      <Glass interactive style={s.pill}>
                        <Text variant="label">Show more</Text>
                      </Glass>
                    </Pressable>
                  )}
                </View>
              ) : null}
              {/* Apple 5.1.2: say plainly that the picks come from AI (owner, 14 Dec). */}
              {/* With the list it belongs to: the new answer's flag alone would show this under the loader while the list waits for its English. */}
              {view.sparkle && items.length > 0 ? (
                <Text variant="label" color="inkFaint" style={s.aiNote}>
                  Places suggested with AI. The Quran text and translation are never AI.
                </Text>
              ) : null}
              </>
            }
            />
          </Animated.View>
        ) : (
          <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss} accessible={false}>
            {!active && lastRead ? (
              <Pressable
                ref={spot("search.continue")}
                accessibilityRole="button"
                accessibilityLabel={`Continue reading ${SURAHS[lastRead.surah - 1]?.en ?? ""} ${lastRead.surah}:${lastRead.ayah}`}
                onPress={() => openTo(lastRead.surah, lastRead.ayah)}
                style={{ alignSelf: "center", marginTop: space(2) }}
              >
                <Glass interactive style={s.pill}>
                  <Svg width={16} height={16} viewBox="0 0 24 24">
                    <Path d="M3.5 5.5c3-1 6-1 8.5 1v13c-2.5-2-5.5-2-8.5-1zM20.5 5.5c-3-1-6-1-8.5 1v13c2.5-2 5.5-2 8.5-1z" stroke={theme.colors.lapis} strokeWidth={1.7} strokeLinejoin="round" fill="none" />
                  </Svg>
                  <Text variant="label">{`Continue ${SURAHS[lastRead.surah - 1]?.en ?? "reading"}`}</Text>
                  <Text variant="label" color="inkFaint">{`${lastRead.surah}:${lastRead.ayah}`}</Text>
                </Glass>
              </Pressable>
            ) : null}
          </Pressable>
        )}
      </View>
      <ReciteFind
        visible={finding}
        onClose={() => setFinding(false)}
        onOpen={(surah, ayah) => {
          setFinding(false);
          openTo(surah, ayah);
        }}
        onDescribe={(text) => {
          setFinding(false);
          setQuery(text);
        }}
      />
      <ResultPreview
        preview={preview}
        english={english}
        onClose={() => setPreview(null)}
        onFlag={(ref) => {
          /* Not a good match: gone from this list at once; the server checks the answer again and its verdict replaces it. */
          const k = askKey(query);
          haptics.select();
          setPreview(null);
          setAi((cur) => (cur && cur.q === k ? { q: k, a: { ...cur.a, results: cur.a.results.filter((r) => r.ref !== ref) } } : cur));
          flagAsk(k, ref).then((a) => {
            if (a && a.results.length > 0) setAi((cur) => (cur && cur.q === k ? { q: k, a: { ...a, results: a.results.filter((r) => r.ref !== ref) } } : cur));
          });
        }}
        onOpen={(surah, ayah) => {
          setPreview(null);
          open(surah, ayah);
        }}
      />
      {/* Flower theme: run a finger through the meadow and it rustles. Idle only, so it never sits over results. */}
      {active || typing ? null : <Rustle />}
      <TodayCard at={card} onClose={() => setCard(null)} onRead={openTo} />
    </TabSafe>
  );
}
