import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  Keyboard,

  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import Animated, { useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { arabicLine } from "@/lib/arabicLine";
import { FlowerOnly } from "@/components/FlowerGround";
import { AyahField } from "@/components/AyahField";
import { FitScroll } from "@/components/FitScroll";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Glass, GlassButton, GlassCard } from "@/components/Glass";
import { GlideTabs } from "@/components/GlideTabs";
import { TabSafe, useTabTop } from "@/components/TabSafe";
import { WeekPage } from "@/components/WeekPage";
import { Text } from "@/components/Text";
import { quizPool } from "@/quiz/ayahQuiz";
import { canRecite } from "@/recite/native";
import { TOP_BAR_HEIGHT, TopBar } from "@/components/TopBar";
import { spot } from "@/lib/guide";
import { rangePath } from "@/onboarding/field";
import { progress, readingWeek} from "@/quran/progress";
import { toRevise, type CreditMaps, type ToRevise } from "@/quran/credit";
import { countRange } from "@/quran/status";
import { findSurahs } from "@/quran/search";
import { JUZ_STARTS, SURAHS, TOTAL_AYAHS } from "@/quran/tanzil";
import { quranText } from "@/quran/text";
import { localToday } from "@/state/barakah";
import { usePrefs } from "@/state/prefs";
import { MemorizeTest, MemorizeTestSheet, type TestRange } from "@/components/MemorizeTest";
import { ReplayCelebration } from "@/components/ReplayCelebration";
import { useMarkMemorized } from "@/quran/useMarkMemorized";
import { useQuranStatus, useStatusMaps } from "@/state/quranStatus";
import { useWordsCoverage } from "@/state/wordsKnown";
import { FONTS } from "@/theme/typography";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Progress: one screen, no scrolling down. Swipe sideways between five views.

    Overview  a calm first look: one ring, a few plain lines, what each view is
    Wall    every ayah as a dot, the whole Quran at once
    Juz     thirty small fields, one per juz; tap one to mark its surahs
    Stats   the two rings and the counts that matter
    Week    time reading, listening and reciting, where, and what came of it

  Each view is sized to the space it has, so nothing is cut off and nothing
  scrolls. Marking any surah is one tap away with Mark, on Overview.
*/

const PAGES = ["Overview", "Wall", "Juz", "Stats", "Week"] as const;
/* Space kept clear above the floating tab bar. */
/* Android's bar is solid and the page already ends above it, so only a small gap is kept. */
const TAB_ROOM = Platform.OS === "android" ? space(2) : space(11);

const NO_LOG: Record<string, number[]> = {};

const JUZ_RANGES: [number, number][] = JUZ_STARTS.map((s, i) => [
  s,
  i + 1 < JUZ_STARTS.length ? JUZ_STARTS[i + 1] : TOTAL_AYAHS,
]);

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.colors.paper },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: MARGIN,
    paddingTop: space(1),
  },
  markBtn: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: space(2),
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  markSmall: { height: 44, borderRadius: 22, paddingHorizontal: space(4), alignItems: "center", justifyContent: "center", overflow: "hidden" },
  confirm: {
    alignItems: "center",
    gap: space(1.25),
    marginHorizontal: MARGIN,
    marginBottom: space(1),
    paddingVertical: space(1.5),
    paddingHorizontal: space(1.5),
    borderRadius: 20,
    overflow: "hidden",
  },
  page: { paddingHorizontal: MARGIN },
  /* Wraps to a second line where the three counts are wider than the page (a narrow phone, large counts, larger text): in one row the last was cut off. */
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignSelf: "center",
    gap: space(2.5),
    rowGap: space(0.5),
    marginTop: space(1),
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: 22,
    overflow: "hidden",
  },
  headline: {
    fontFamily: FONTS.uiMedium,
    fontSize: 19,
    lineHeight: 25,
    color: t.colors.ink,
    textAlign: "center",
    paddingBottom: space(0.5),
  },
  caption: {
    textAlign: "center",
    paddingBottom: space(1.5),
    paddingHorizontal: space(1),
  },
  legendItem: { alignItems: "center" },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  juzGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  juzCell: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.colors.rule,
    backgroundColor: t.colors.surface,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  rings: { flexDirection: "row", justifyContent: "center", gap: space(3) },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space(1) },
  card: {
    flexGrow: 1,
    flexBasis: "30%",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.colors.rule,
    backgroundColor: t.colors.surface,
    paddingVertical: space(1.25),
    paddingHorizontal: space(1.25),
    alignItems: "center",
  },
  panel: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: t.colors.rule,
    backgroundColor: t.colors.surface,
    padding: space(2),
    gap: space(1.25),
  },
  /* Sheets */
  sheet: {
    flex: 1,
    backgroundColor: t.colors.paper,
    paddingHorizontal: MARGIN,
    paddingTop: space(1.5),
  },
  grabber: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: t.colors.rule,
    marginBottom: space(2),
  },
  ar: {
    fontFamily: FONTS.quran,
    fontSize: 20,
    lineHeight: 38,
    color: t.colors.ink,
    writingDirection: "rtl",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space(1.25),
    gap: space(1.5),
  },
  rule: { height: 1, backgroundColor: t.colors.rule },
  /* The surah list's search box, as on Read. */
  find: { flexDirection: "row", alignItems: "center", gap: space(1), height: 44, borderRadius: 22, paddingHorizontal: space(1.5), marginBottom: space(1), overflow: "hidden" },
  findInput: { flex: 1, fontFamily: FONTS.uiRegular, fontSize: 16, color: t.colors.ink, paddingVertical: 0 },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: t.colors.surfaceSunk,
    overflow: "hidden",
    flexDirection: "row",
  },
  bigToggle: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: t.colors.rule,
    paddingVertical: space(1.75),
    alignItems: "center",
    gap: 2,
  },
  testCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: t.colors.lapis,
    backgroundColor: t.colors.lapisWash,
    paddingVertical: space(2),
    paddingHorizontal: space(2),
    alignItems: "center",
    gap: 4,
  },
  testGlass: {
    borderRadius: 24,
    paddingVertical: space(2.25),
    paddingHorizontal: space(2),
    alignItems: "center",
    gap: 4,
    overflow: "hidden",
  },
  dots: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingVertical: space(2),
  },
  dot: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: t.colors.rule,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: t.colors.rule,
    paddingVertical: 6,
    paddingHorizontal: space(1.75),
  },
  pillOn: { backgroundColor: t.colors.lapisWash, borderColor: t.colors.lapis },
}));

const pct = (x: number) =>
  x === 0 ? "0" : x < 0.01 ? "<1" : String(Math.round(x * 100));
const fmt = (n: number) => n.toLocaleString("en-US");

function Ring({
  fraction,
  color,
  size,
  stroke,
  children,
}: {
  fraction: number;
  color: string;
  size: number;
  stroke: number;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={theme.colors.track}
          strokeWidth={stroke}
          fill="none"
        />
        {fraction > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(0.01, fraction) * c} ${c}`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

/* One juz as its own small field. */
function JuzField({
  width,
  height,
  range,
  memorized,
  understood,
}: {
  width: number;
  height: number;
  range: [number, number];
  memorized: Uint8Array;
  understood: Uint8Array;
}) {
  const theme = useTheme();
  const [a, b] = range;
  const base = useMemo(
    () => rangePath(width, height, a, b, () => true),
    [width, height, a, b],
  );
  const m = rangePath(
    width,
    height,
    a,
    b,
    (i) => memorized[i] === 1 && understood[i] !== 1,
  );
  const u = rangePath(width, height, a, b, (i) => understood[i] === 1);
  return (
    <Svg width={width} height={height}>
      <Path d={base} fill={theme.colors.rule} />
      {m ? <Path d={m} fill={theme.colors.saffron} /> : null}
      {u ? <Path d={u} fill={theme.colors.verdigris} /> : null}
    </Svg>
  );
}

/* ---------- sheets ---------- */

function Sheet({
  visible,
  onClose,
  onDismiss,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  onDismiss?: () => void;
  children: React.ReactNode;
}) {
  const s = useStyles();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <View style={s.sheet}>
        <View style={s.grabber} />
        {children}
      </View>
    </Modal>
  );
}

/* Mark a surah whole, or ayah by ayah. */
function SurahSheet({
  surah,
  onClose,
  onRead,
  onTest,
}: {
  surah: number | null;
  onClose: () => void;
  /* Test yourself on this surah's memorized and understood ayahs. */
  onTest: (n: number) => void;
  /* Open the surah in Read: the screen closes every sheet first. */
  onRead: (n: number) => void;
}) {
  const s = useStyles();
  const theme = useTheme();
  const setSurah = useQuranStatus((st) => st.setSurah);
  const setAyahs = useQuranStatus((st) => st.setAyahs);
  const passedList = useQuranStatus((st) => st.passed);
  const passed = useMemo(() => new Set(passedList), [passedList]);
  const markMemorized = useMarkMemorized();
  /* Passed before: marked right here. Otherwise this sheet turns into the test (owner, 15 Dec: not a whole other page). */
  const [test, setTest] = useState<TestRange | null>(null);
  useEffect(() => setTest(null), [surah]);
  const memorize = (from: number, to: number) => setTest(markMemorized(x.n, from, to));
  const [mode, setMode] = useState<"memorized" | "understood">("memorized");
  const [dotsW, setDotsW] = useState(0);
  const [footH, setFootH] = useState(54);
  const insets = useSafeAreaInsets();
  const maps = useStatusMaps();
  if (surah === null) return null;
  const x = SURAHS[surah - 1];
  const map = maps[mode];
  const m = countRange(maps.memorized, x.start, x.start + x.ayahs);
  const u = countRange(maps.understood, x.start, x.start + x.ayahs);
  const both = quizPool(maps.memorized, maps.understood, x.n).length;
  const allM = m === x.ayahs;
  const allU = u === x.ayahs;
  const color =
    mode === "memorized" ? theme.colors.saffron : theme.colors.verdigris;

  if (test)
    return (
      <Sheet visible onClose={onClose}>
        <MemorizeTest range={test} onDone={() => setTest(null)} padded={false} bottomInset={space(3)} />
      </Sheet>
    );

  return (
    <Sheet visible onClose={onClose}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        /* Room for the button floating over the end of the list, whatever the text size makes it. */
        contentContainerStyle={{ paddingBottom: (allM ? 0 : footH + space(1.5)) + Math.max(insets.bottom, space(1.5)) + space(3) }}
      >
        <View style={{ alignItems: "center", gap: 2, paddingBottom: space(2) }}>
          <Text
            selectable={false}
            style={[s.ar, { fontSize: 30, lineHeight: 56 }]}
          >
            {arabicLine(x.ar)}
          </Text>
          <Text variant="pageTitle">{x.en}</Text>
          <Text
            variant="label"
            color="inkSoft"
          >{`${x.ayahs} ayahs. ${m} memorized, ${u} understood`}</Text>
        </View>
        {/* The test is how a surah gets marked memorized (owner, 18 Dec: nobody knew the old "Mark memorized" box started it). */}
        {allM ? (
          <View style={[s.testCard, { backgroundColor: theme.colors.saffron, borderColor: theme.colors.saffron }]}>
            <Text color="paper" style={{ textAlign: "center" }}>
              Memorized
            </Text>
            <Text variant="label" color="paper" style={{ textAlign: "center" }}>
              You recited the whole surah from memory.
            </Text>
          </View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Take the memorization test" onPress={() => memorize(1, x.ayahs)}>
            <Glass interactive style={s.testGlass}>
            <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
              Memorization test
            </Text>
            <Text style={{ textAlign: "center", fontSize: 18, lineHeight: 25 }}>Recite it from memory to mark it memorized</Text>
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              {m > 0 ? `${x.ayahs - m} of ${x.ayahs} ayahs left. The words appear as you say them.` : "The words are hidden and appear as you say them."}
            </Text>
            </Glass>
          </Pressable>
        )}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: space(3),
          }}
        >
          <View style={{ gap: 2 }}>
            <Text variant="eyebrow" color="inkSoft">
              Ayah by ayah
            </Text>
            <Text variant="label" color="inkFaint">
              {mode === "memorized" ? "Tap an ayah to test up to it" : "Tap an ayah to fill up to it"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: space(1) }}>
            {(["memorized", "understood"] as const).map((f) => (
              <Pressable
                key={f}
                accessibilityRole="button"
                onPress={() => setMode(f)}
                style={[s.pill, mode === f && s.pillOn]}
              >
                <Text variant="label" color={mode === f ? "lapis" : "inkSoft"}>
                  {f === "memorized" ? "Memorized" : "Understood"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        {/* The circles as one centered block: a short surah sits in the middle, a long one keeps an even grid. */}
        <View
          onLayout={(e) => setDotsW(e.nativeEvent.layout.width)}
          style={{ alignSelf: "stretch" }}
        >
        <View
          style={[
            s.dots,
            dotsW > 0 && {
              alignSelf: "center",
              width: Math.min(x.ayahs, Math.max(1, Math.floor((dotsW + 6) / 44))) * 44 - 6,
            },
          ]}
        >
          {Array.from({ length: x.ayahs }, (_, i) => {
            const on = map[x.start + i] === 1;
            /* Memorized without the test: an outline, not yet confirmed. */
            const unconfirmed = on && mode === "memorized" && !passed.has(x.start + i);
            return (
              <Pressable
                key={i}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`Ayah ${i + 1}`}
                /* Fill up to here: tapping ayah 4 marks 1 to 4. Tapping a
                   marked ayah clears it and every marked ayah after it. */
                onPress={() => {
                  const idx: number[] = [];
                  if (!on) {
                    for (let k = x.start; k <= x.start + i; k++)
                      if (map[k] !== 1) idx.push(k);
                    if (mode === "memorized") memorize(idx[0] - x.start + 1, i + 1);
                    else setAyahs(idx, mode, true);
                  } else {
                    for (let k = x.start + i; k < x.start + x.ayahs; k++)
                      if (map[k] === 1) idx.push(k);
                    setAyahs(idx, mode, false);
                  }
                }}
                style={[
                  s.dot,
                  on && !unconfirmed && { backgroundColor: color, borderColor: color },
                  unconfirmed && { borderColor: color, borderWidth: 2 },
                ]}
              >
                <Text variant="label" color={on && !unconfirmed ? "paper" : unconfirmed ? "saffron" : "inkSoft"}>
                  {String(i + 1)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        </View>
        <Pressable accessibilityRole="button" onPress={() => setSurah(x.n, "understood", !allU)} style={[s.bigToggle, { flex: 0, marginBottom: space(2) }, allU && { backgroundColor: theme.colors.verdigris, borderColor: theme.colors.verdigris }]}>
          <Text color={allU ? "paper" : "ink"}>{allU ? "Understood" : "Mark understood"}</Text>
          <Text variant="label" color={allU ? "paper" : "inkSoft"}>
            Whole surah
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => onRead(x.n)}
          style={[
            s.pill,
            {
              alignSelf: "center",
              paddingHorizontal: space(3),
              paddingVertical: space(1.25),
            },
          ]}
        >
          <Text color="lapis">Open in Read</Text>
        </Pressable>
        {both > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onTest(x.n)}
            style={{ alignSelf: "center", paddingVertical: space(1.5) }}
          >
            <Text color="lapis">{`Test yourself on ${both} ${both === 1 ? "ayah" : "ayahs"}`}</Text>
          </Pressable>
        ) : null}
        {/* Memorized whole: the celebration can be seen again. Last, away from the marks. */}
        <ReplayCelebration surah={x.n} />
      </ScrollView>
      {/* Always in reach, however many ayahs scroll above it. */}
      {allM ? null : (
        <View onLayout={(e) => setFootH(e.nativeEvent.layout.height)} style={{ position: "absolute", left: MARGIN, right: MARGIN, bottom: Math.max(insets.bottom, space(1.5)) + space(1.5) }}>
          <GlassButton primary label={m > 0 ? "Test the ayahs left" : "Take the memorization test"} onPress={() => memorize(1, x.ayahs)} />
        </View>
      )}
    </Sheet>
  );
}

/* Pick any surah to mark, optionally limited to one juz. */
function PickSheet({
  juz,
  visible,
  onClose,
  onPick,
  offset,
  children,
}: {
  juz: number | null;
  visible: boolean;
  onClose: () => void;
  onPick: (n: number) => void;
  /* Where the list was scrolled to, kept by the screen, so coming back from
     a surah opens the list at the same place. */
  offset: { current: number };
  /* The surah sheet, presented on top of this one so the list never closes. */
  children?: React.ReactNode;
}) {
  const s = useStyles();
  const theme = useTheme();
  const maps = useStatusMaps();
  /* Search the list (owner, 16 Dec): by name or number, as on Read. */
  const [find, setFind] = useState("");
  const listRef = useRef<FlatList<(typeof SURAHS)[number]>>(null);
  useEffect(() => {
    if (!visible) setFind("");
  }, [visible]);
  /* Searching starts the list at the top; the place kept for coming back is the full list's. */
  useEffect(() => {
    if (find.trim()) listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [find]);
  const list = useMemo(() => {
    let all = SURAHS;
    if (juz !== null) {
      const [a, b] = JUZ_RANGES[juz - 1];
      all = SURAHS.filter((x) => x.start < b && x.start + x.ayahs > a);
    }
    if (!find.trim()) return all;
    const inList = new Set(all.map((x) => x.n));
    return findSurahs(find)
      .filter((n) => inList.has(n))
      .map((n) => SURAHS[n - 1]);
  }, [juz, find]);
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text
        variant="pageTitle"
        style={{ textAlign: "center", paddingBottom: space(1.5) }}
      >
        {juz === null ? "Mark a surah" : `Juz ${juz}`}
      </Text>
      <Glass interactive style={s.find}>
        <Svg width={17} height={17} viewBox="0 0 24 24">
          <Circle cx={11} cy={11} r={6.5} stroke={theme.colors.inkSoft} strokeWidth={2} fill="none" />
          <Path d="M16 16l4.5 4.5" stroke={theme.colors.inkSoft} strokeWidth={2} strokeLinecap="round" />
        </Svg>
        <TextInput
          value={find}
          onChangeText={setFind}
          placeholder="Find a surah"
          placeholderTextColor={theme.colors.inkFaint}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Find a surah"
          style={s.findInput}
        />
      </Glass>
      {list.length === 0 ? (
        <Text color="inkSoft" style={{ textAlign: "center", paddingVertical: space(2) }}>
          No surah by that name
        </Text>
      ) : null}
      <FlatList
        showsVerticalScrollIndicator={false}
        ref={listRef}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={list}
        keyExtractor={(x) => String(x.n)}
        contentOffset={{ x: 0, y: offset.current }}
        onScroll={(e) => {
          if (!find.trim()) offset.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={64}
        ItemSeparatorComponent={() => <View style={s.rule} />}
        contentContainerStyle={{ paddingBottom: space(6) }}
        renderItem={({ item }) => {
          const m = countRange(
            maps.memorized,
            item.start,
            item.start + item.ayahs,
          );
          const u = countRange(
            maps.understood,
            item.start,
            item.start + item.ayahs,
          );
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.en}, ${m} of ${item.ayahs} memorized`}
              onPress={() => {
                Keyboard.dismiss();
                onPick(item.n);
              }}
              style={s.row}
            >
              <Text
                variant="label"
                color="inkFaint"
                style={{ width: 28, textAlign: "center" }}
              >
                {String(item.n)}
              </Text>
              <View style={{ flex: 1, gap: 4 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Text>{item.en}</Text>
                  <Text
                    variant="label"
                    color="inkFaint"
                  >{`${m}/${item.ayahs}`}</Text>
                </View>
                <View style={s.track}>
                  <View
                    style={{ flex: m, backgroundColor: theme.colors.saffron }}
                  />
                  <View
                    style={{
                      flex: Math.max(0, u - m),
                      backgroundColor: theme.colors.verdigris,
                    }}
                  />
                  <View
                    style={{ flex: Math.max(0, item.ayahs - Math.max(m, u)) }}
                  />
                </View>
              </View>
              <Text selectable={false} style={s.ar}>
                {arabicLine(item.ar)}
              </Text>
            </Pressable>
          );
        }}
      />
      {children}
    </Sheet>
  );
}

/* ---------- the screen ---------- */

/* Something to recite, in words set in the middle (owner, 17 Dec: text on a card is always centred). */
function AskCard({ title, note, label, onPress, clear, onClear }: { title: string; note: string; label: string; onPress: () => void; clear?: string; onClear?: () => void }) {
  const s = useStyles();
  return (
    <Glass style={s.confirm}>
      <View style={{ alignItems: "center", gap: 2, paddingHorizontal: space(3) }}>
        <Text variant="label" style={{ textAlign: "center" }}>{title}</Text>
        <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>{note}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
        <Glass interactive primary style={s.markBtn}>
          <Text variant="label" color="paper">
            Recite
          </Text>
        </Glass>
      </Pressable>
      {clear ? (
        <Pressable accessibilityRole="button" accessibilityLabel={clear} hitSlop={10} onPress={onClear} style={{ position: "absolute", top: space(1.25), right: space(1.75) }}>
          <Text variant="label" color="inkFaint">
            ✕
          </Text>
        </Pressable>
      ) : null}
    </Glass>
  );
}

/*
  Memorized a month ago (owner, 17 Dec; src/quran/credit.ts): recite it again
  within the week to keep it. Once lost it is offered until it is recited, or
  let go with the cross. One at a time, the soonest to be lost first.
*/
function ReviseAgain({ maps, list }: { maps: CreditMaps; list: ToRevise[] }) {
  const setAyahs = useQuranStatus((st) => st.setAyahs);
  const markMemorized = useMarkMemorized();
  const [test, setTest] = useState<TestRange | null>(null);
  const sheet = <MemorizeTestSheet range={test} onClose={() => setTest(null)} />;
  const next = list[0];
  if (!next) return sheet;
  const x = SURAHS[next.surah - 1];
  const name = next.from === 1 && next.to === x.ayahs ? x.en : `${x.en} ${next.from === next.to ? next.from : `${next.from} to ${next.to}`}`;
  const more = list.length > 1 ? `. ${list.length - 1} more after it` : "";
  return (
    <>
      {sheet}
      <AskCard
        title={next.days > 0 ? `Time to revise ${name}` : `${name} is no longer marked memorized`}
        note={next.days > 0 ? `Recite it from memory. ${next.days} ${next.days === 1 ? "day" : "days"} left to keep it${more}` : `Its month ran out. Recite it to bring it back${more}`}
        label={`Recite ${name}`}
        onPress={() => setTest(markMemorized(next.surah, next.from, next.to))}
        clear={next.days > 0 ? undefined : `Let ${name} go`}
        onClear={() => setAyahs(Array.from({ length: next.to - next.from + 1 }, (_, i) => x.start + next.from - 1 + i).filter((i) => maps.lapsed[i] === 1), "memorized", false)}
      />
    </>
  );
}

/*
  The surahs picked in onboarding as already known (owner, 15 Dec): not
  marked until each is recited once in the memorization test. One at a time,
  until they are all on the map or the reader clears the list.
*/
function ToConfirm({ memorized }: { memorized: Uint8Array }) {
  const list = useQuranStatus((st) => st.toConfirm);
  const setToConfirm = useQuranStatus((st) => st.setToConfirm);
  const markMemorized = useMarkMemorized();
  const [test, setTest] = useState<TestRange | null>(null);
  const left = list.filter((n) => countRange(memorized, SURAHS[n - 1].start, SURAHS[n - 1].start + SURAHS[n - 1].ayahs) < SURAHS[n - 1].ayahs);
  const sheet = <MemorizeTestSheet range={test} onClose={() => setTest(null)} />;
  if (left.length === 0) return sheet;
  const next = SURAHS[left[0] - 1];
  return (
    <>
    {sheet}
    <AskCard
      title={left.length === 1 ? `You know ${next.en}` : `You know ${next.en} and ${left.length - 1} more`}
      note="Recite it once from memory to add it to your map"
      label={`Recite ${next.en}`}
      onPress={() => setTest(markMemorized(next.n, 1, next.ayahs))}
      clear="Clear this list"
      onClear={() => setToConfirm([])}
    />
    </>
  );
}

export default function ProgressTab() {
  const s = useStyles();
  const theme = useTheme();
  const { width, height: winH } = useWindowDimensions();
  const tabTop = useTabTop();
  const readLog = usePrefs((st) => st.readLog) ?? NO_LOG;

  const [page, setPage] = useState(0);
  /* An estimate from the window first, so the pages draw on the first frame
     instead of popping in after layout; onLayout then sets the exact size. */
  const [area, setArea] = useState({
    w: width,
    h: Math.max(0, winH - tabTop - TOP_BAR_HEIGHT - 61),
  });
  const pager = useAnimatedRef<ScrollView>();
  const [pick, setPick] = useState<{ open: boolean; juz: number | null }>({
    open: false,
    juz: null,
  });
  const [sheet, setSheet] = useState<number | null>(null);

  const maps = useStatusMaps();
  const passedAt = useQuranStatus((st) => st.passedAt);
  /* Credit that has run its month, to recite again. */
  const again = useMemo(() => toRevise(maps, passedAt ?? {}), [maps, passedAt]);
  const p = useMemo(() => progress(maps, quranText), [maps]);
  const week = useMemo(() => readingWeek(readLog, localToday()), [readLog]);
  const weekTotal = week.reduce((n, d) => n + d.count, 0);
  /* Wall: "Words I know" lights the ayahs where 9 in 10 words are known
     (Quranic Words), instead of memorized and understood. */
  const wordsCov = useWordsCoverage();
  const [wordsOn, setWordsOn] = useState(false);
  const lightWords = wordsOn && wordsCov !== null;

  /* Where the pager is, for the highlight at the top to travel with the finger. */
  const at = useSharedValue(0);
  const pageW = useSharedValue(width);
  useEffect(() => {
    pageW.value = area.w;
  }, [area.w, pageW]);
  const onSwipe = useAnimatedScrollHandler({
    onScroll: (e) => {
      at.value = e.contentOffset.x / Math.max(1, pageW.value);
    },
  });
  const go = (i: number) => {
    setPage(i);
    /* Picked on the row, the page simply changes, as the tab bar's do (owner, 17 Dec); only a swipe slides. */
    pager.current?.scrollTo({ x: i * area.w, animated: false });
  };
  const onArea = (e: LayoutChangeEvent) =>
    setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  /* Picking a surah opens its sheet ON TOP of the list, which stays open
     underneath: closing the surah shows the list exactly where it was, so
     marking several in a row stays easy. */
  const listOffset = useRef(0);
  const openPick = (juz: number | null) => {
    if (juz !== pick.juz) listOffset.current = 0;
    setPick({ open: true, juz });
  };
  const choose = (n: number) => setSheet(n);
  const router = useRouter();
  /* Open in Read closes both sheets before moving to the reader. */
  const openRead = (n: number) => {
    setSheet(null);
    setPick((x) => ({ ...x, open: false }));
    setTimeout(() => router.push(`/surah/${n}`), 600);
  };
  const openTest = (n?: number) => {
    setSheet(null);
    setPick((x) => ({ ...x, open: false }));
    setTimeout(() => router.push(n ? `/quiz?surah=${n}` : "/quiz"), n ? 600 : 0);
  };
  /* Ayahs both memorized and understood: what Test yourself asks about. */
  const testable = useMemo(() => quizPool(maps.memorized, maps.understood).length, [maps]);

  const inner = area.w - MARGIN * 2;
  /* One plain sentence of where you are, in words rather than dots. */
  const headline =
    p.ayahsMemorized === 0
      ? "Nothing marked yet. Mark what you know on Overview."
      : `${p.surahsMemorized} ${p.surahsMemorized === 1 ? "surah" : "surahs"} memorized, ${pct(p.ayahsMemorized / TOTAL_AYAHS)}% of the Quran`;
  /* onLayout measures the pager with its bottom padding (room for the tab
     bar), so a page is that much shorter, or its foot hides under the bar. */
  const h = Math.max(0, area.h - TAB_ROOM);

  /* Juz grid: 5 columns, 6 rows, filling the page. */
  const gap = space(1);
  const cellW = (inner - gap * 4) / 5;
  const cellH = Math.max(40, (h - 96 - gap * 5) / 6);

  const ringSize = Math.min(150, (inner - space(3)) / 2, h * 0.36);

  return (
    <TabSafe style={s.safe}>
      <FlowerOnly />
      <TopBar
        inset
        title="Progress"
        subtitle="What you have memorized"
        guide="progress"
      />

      <View style={{ marginVertical: space(1.5) }}>
        <GlideTabs labels={PAGES} page={page} at={at} onPress={go} barRef={spot("progress.views")} />
      </View>

      <ReviseAgain maps={maps} list={again} />
      {again.length === 0 ? <ToConfirm memorized={maps.memorized} /> : null}

      <View
        style={{ flex: 1, paddingBottom: TAB_ROOM }}
        onLayout={onArea}
        ref={spot("progress.pager")}
        collapsable={false}
        testID="progress-pager"
      >
        {h > 0 ? (
          <Animated.ScrollView
            ref={pager}
            horizontal
            onScroll={onSwipe}
            scrollEventThrottle={16}
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) =>
              setPage(
                Math.round(e.nativeEvent.contentOffset.x / Math.max(1, area.w)),
              )
            }
          >
            {/* Each page is one still screen where it fits, as it always was. On a
                shorter phone, with larger text, or under a card that asks for a
                recital, a page that cannot hold its content scrolls instead of
                running over the tabs above and the bar below (FitScroll). */}
            {/* Overview */}
            <FitScroll
              style={{ width: area.w, height: h }}
              contentContainerStyle={[
                s.page,
                {
                  minHeight: h,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: space(2.5),
                },
              ]}
            >
              <Ring
                fraction={p.ayahsMemorized / TOTAL_AYAHS}
                color={theme.colors.saffron}
                size={Math.min(190, inner * 0.52, h * 0.34)}
                stroke={10}
              >
                <Text
                  variant="numeral"
                  style={{ fontSize: 30, lineHeight: 36 }}
                >{`${pct(p.ayahsMemorized / TOTAL_AYAHS)}%`}</Text>
                <Text bare variant="label" color="inkSoft">
                  memorized
                </Text>
              </Ring>
              <View style={{ alignItems: "center", gap: space(0.75) }}>
                <Text style={s.headline}>
                  {p.ayahsMemorized === 0
                    ? "Your progress starts with what you already know"
                    : `${p.surahsMemorized} ${p.surahsMemorized === 1 ? "surah" : "surahs"} memorized`}
                </Text>
                {p.ayahsMemorized > 0 ||
                p.ayahsUnderstood > 0 ||
                weekTotal > 0 ? (
                  <Text bare
                    variant="label"
                    color="inkSoft"
                    style={{ textAlign: "center" }}
                  >
                    {`${fmt(p.ayahsUnderstood)} ayahs understood. ${fmt(weekTotal)} read this week.`}
                  </Text>
                ) : null}
              </View>
              <Text bare
                variant="label"
                color="inkSoft"
                style={[s.caption, { maxWidth: 320 }]}
              >
                Mark the surahs you know and they light up here. Swipe across
                for the whole Quran ayah by ayah, each juz, your numbers and
                your week.
              </Text>
              {p.ayahsMemorized === 0 ? (
                <View style={{ alignSelf: "stretch" }}>
                  <GlassButton
                    ref={spot("progress.mark")}
                    label="Mark what you know"
                    primary
                    onPress={() => openPick(null)}
                  />
                </View>
              ) : (
                <View style={{ alignSelf: "stretch", gap: space(1) }}>
                  {testable > 0 ? <GlassButton primary label="Test yourself" onPress={() => openTest()} /> : null}
                  {/* Revise what you know by reciting it (the recitation build). */}
                  {canRecite() ? <GlassButton label="Revise by reciting" onPress={() => router.push("/revise")} /> : null}
                  {/* Smaller, in blue glass, under them (owner, 17 Dec; it was in the top bar). */}
                  <Pressable
                    ref={spot("progress.mark")}
                    accessibilityRole="button"
                    accessibilityLabel="Mark a surah"
                    onPress={() => openPick(null)}
                    style={{ alignSelf: "center", marginTop: space(0.5) }}
                  >
                    <Glass interactive tint={theme.colors.lapis} style={s.markSmall}>
                      <Text variant="label" color="paper">
                        Mark
                      </Text>
                    </Glass>
                  </Pressable>
                </View>
              )}
            </FitScroll>

            {/* Wall */}
            <FitScroll style={{ width: area.w, height: h }} contentContainerStyle={[s.page, { minHeight: h }]}>
              <Text style={s.headline}>
                {lightWords
                  ? `${fmt(wordsCov.followableCount)} ayahs you can mostly follow`
                  : p.ayahsMemorized === 0
                    ? "Every ayah of the Quran"
                    : headline}
              </Text>
              <Text bare variant="label" color="inkSoft" style={s.caption}>
                {lightWords
                  ? "Lit where you know at least 9 in 10 of an ayah's words. Al-Fatiha at the top, An-Nas at the bottom."
                  : "Each square is one ayah, all 6,236 in order: Al-Fatiha at the top, An-Nas at the bottom. Numbers on the left are juz."}
              </Text>
              {wordsCov !== null ? (
                <Pressable
                  accessibilityRole="switch"
                  accessibilityLabel="Words I know"
                  accessibilityState={{ checked: wordsOn }}
                  onPress={() => setWordsOn((on) => !on)}
                  style={{ alignSelf: "center", marginBottom: space(1) }}
                >
                  <Glass interactive primary={wordsOn} style={[s.markBtn, { height: 32 }]}>
                    <Text variant="label" color={wordsOn ? "paper" : "ink"}>
                      Words I know
                    </Text>
                  </Glass>
                </Pressable>
              ) : null}
              {/* Takes the spare room, and is never shorter than the field it holds. */}
              <View
                style={{
                  alignItems: "center",
                  flexGrow: 1,
                  flexShrink: 0,
                  flexBasis: "auto",
                  justifyContent: "center",
                }}
              >
                <AyahField
                  labels
                  width={inner}
                  height={h - 150 - (wordsCov !== null ? 40 : 0)}
                  memorized={lightWords ? () => false : (i) => maps.memorized[i] === 1}
                  understood={lightWords ? (i) => wordsCov.followable[i] === 1 : (i) => maps.understood[i] === 1}
                />
              </View>
              {/* On glass, so what is drawn behind the page is blurred and the counts can be read. */}
              <GlassCard dark={theme.dark} fill={theme.colors.surface} edge={theme.colors.rule} style={s.legend}>
                {(lightWords
                  ? [
                      {
                        color: theme.colors.verdigris,
                        label: `Mostly followable ${fmt(wordsCov.followableCount)}`,
                      },
                      { color: theme.colors.rule, label: "Not yet" },
                    ]
                  : [
                      {
                        color: theme.colors.saffron,
                        label: `Memorized ${fmt(p.ayahsMemorized)}`,
                      },
                      {
                        color: theme.colors.verdigris,
                        label: `Understood ${fmt(p.ayahsUnderstood)}`,
                      },
                      { color: theme.colors.rule, label: "Not yet" },
                    ]
                ).map((l) => (
                  <View
                    key={l.label}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <View style={[s.swatch, { backgroundColor: l.color }]} />
                    <Text variant="label" color="inkSoft">
                      {l.label}
                    </Text>
                  </View>
                ))}
              </GlassCard>
            </FitScroll>

            {/* Juz */}
            <FitScroll style={{ width: area.w, height: h }} contentContainerStyle={[s.page, { minHeight: h }]}>
              <Text
                style={s.headline}
              >{`${p.juzMemorized} of 30 juz complete`}</Text>
              <Text bare variant="label" color="inkSoft" style={s.caption}>
                Each box is one juz. Gold fills in as you memorize. Tap a juz to
                mark its surahs.
              </Text>
              <View style={[s.juzGrid, { rowGap: gap }]}>
                {JUZ_RANGES.map((range, i) => (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityLabel={`Juz ${i + 1}, ${Math.round(p.juz[i].memorized * 100)} percent memorized`}
                    onPress={() => openPick(i + 1)}
                    style={[s.juzCell, { width: cellW, height: cellH }]}
                  >
                    <View
                      style={{
                        position: "absolute",
                        top: 6,
                        left: 6,
                        right: 6,
                        bottom: 22,
                      }}
                    >
                      <JuzField
                        width={cellW - 12}
                        height={cellH - 28}
                        range={range}
                        memorized={maps.memorized}
                        understood={maps.understood}
                      />
                    </View>
                    {/* One line: in a narrow box "30 · 100%" broke in two, over the field. */}
                    <Text
                      variant="label"
                      color={p.juz[i].memorized === 1 ? "saffron" : "inkSoft"}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                      style={{ paddingBottom: 4, alignSelf: "stretch", textAlign: "center" }}
                    >
                      {p.juz[i].memorized > 0
                        ? `${i + 1} · ${pct(p.juz[i].memorized)}%`
                        : `Juz ${i + 1}`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </FitScroll>

            {/* Stats */}
            <FitScroll
              style={{ width: area.w, height: h }}
              contentContainerStyle={[
                s.page,
                { minHeight: h, justifyContent: "space-evenly" },
              ]}
            >
              <Text style={[s.headline, { paddingBottom: 0 }]}>
                Your numbers
              </Text>
              <View style={s.rings}>
                {[
                  {
                    label: "Memorized",
                    value: p.ayahsMemorized,
                    color: theme.colors.saffron,
                  },
                  {
                    label: "Understood",
                    value: p.ayahsUnderstood,
                    color: theme.colors.verdigris,
                  },
                ].map((r) => (
                  <View
                    key={r.label}
                    style={{ alignItems: "center", gap: space(0.75) }}
                  >
                    <Ring
                      fraction={r.value / TOTAL_AYAHS}
                      color={r.color}
                      size={ringSize}
                      stroke={11}
                    >
                      <Text
                        variant="numeral"
                        style={{ fontSize: 26, lineHeight: 30 }}
                      >{`${pct(r.value / TOTAL_AYAHS)}%`}</Text>
                    </Ring>
                    <Text bare variant="eyebrow" color="inkSoft">
                      {r.label}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={s.grid}>
                {[
                  [`${p.surahsMemorized}`, "of 114 surahs"],
                  [`${p.juzMemorized}`, "of 30 juz"],
                  [`${p.pagesMemorized}`, "of 604 pages"],
                  [fmt(p.wordsMemorized), "words memorized"],
                  [`${p.surahsUnderstood}`, "surahs understood"],
                  [`${p.inProgress}`, "in progress"],
                ].map(([v, l]) => (
                  <View key={l} style={s.card}>
                    <Text
                      variant="numeral"
                      style={{ fontSize: 24, lineHeight: 30 }}
                    >
                      {v}
                    </Text>
                    <Text
                      variant="label"
                      color="inkSoft"
                      style={{ textAlign: "center" }}
                    >
                      {l}
                    </Text>
                  </View>
                ))}
              </View>
            </FitScroll>

            {/* Week */}
            <View style={[s.page, { width: area.w, height: h }]}>
              <WeekPage width={inner} height={h} />
            </View>
          </Animated.ScrollView>
        ) : null}
      </View>

      <PickSheet
        juz={pick.juz}
        visible={pick.open}
        onClose={() => setPick((x) => ({ ...x, open: false }))}
        onPick={choose}
        offset={listOffset}
      >
        <SurahSheet
          surah={sheet}
          onClose={() => setSheet(null)}
          onRead={openRead}
          onTest={openTest}
        />
      </PickSheet>
    </TabSafe>
  );
}
