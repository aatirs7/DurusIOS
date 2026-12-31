import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import { AyahCard } from "@/components/AyahCard";
import { Breath } from "@/components/Breath";
import { MicMark } from "@/components/DhikrListen";
import { Glass } from "@/components/Glass";
import { ReciteModel } from "@/components/ReciteModel";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import {
  ADHKAR_CREDIT,
  adhkarOn,
  pick,
  type Dhikr,
  type Time,
} from "@/barakah/adhkar";
import { stayAwake } from "@/lib/awake";
import { surahForDisplay } from "@/quran/text";
import { SURAHS } from "@/quran/tanzil";
import { dhikrLine } from "@/recite/dhikrLine";
import { useModelState } from "@/recite/model";
import { useCountAloud } from "@/recite/aloud";
import { useTally } from "@/recite/useTally";
import { localToday, useBarakah } from "@/state/barakah";
import { FONTS } from "@/theme/typography";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  The morning or evening adhkar, one at a time: what to say (the Arabic, then
  how to say it), what it means, and where it comes from. A glass counter at
  the foot counts the repetitions and moves on by itself when one is done.

  Content sits on paper; only the controls are glass. Progress is kept for the
  day, so leaving halfway and coming back picks up where you were. Reaching
  the end marks the practice done in Barakah.
*/

const toArabicDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

/* The Quran passage of a dhikr, from the app's Tanzil text, ayah by ayah (`g` is each ayah's place in the whole Quran, for its zoom). */
function quranOf(
  d: Dhikr,
): { surah: number; basmala: string | null; ayahs: { g: number; text: string }[] }[] {
  return (d.quran ?? []).map(([surah, from, to]) => {
    const { basmala, ayahs } = surahForDisplay(surah);
    const start = SURAHS[surah - 1].start;
    const list = ayahs
      .slice(from - 1, to)
      .map((a, k) => ({ g: start + from - 1 + k, text: `${a} ﴿${toArabicDigits(from + k)}﴾` }));
    return { surah, basmala: from === 1 ? basmala : null, ayahs: list };
  });
}

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.colors.paper },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: MARGIN,
    paddingTop: space(1),
    gap: space(1.5),
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  track: {
    flexDirection: "row",
    gap: 3,
    paddingHorizontal: MARGIN,
    paddingTop: space(1.5),
  },
  seg: { flex: 1, height: 3, borderRadius: 2 },
  page: {
    flex: 1,
    paddingHorizontal: MARGIN,
    paddingTop: space(2.5),
    gap: space(2),
  },
  parts: {
    flexDirection: "row",
    alignSelf: "center",
    borderRadius: RADIUS.pill,
    padding: 3,
    overflow: "hidden",
  },
  /* May narrow: the four names need about 280 points, all of a 320 wide page, and more with larger text; the last was cut off. */
  partItem: {
    flexShrink: 1,
    paddingVertical: 7,
    paddingHorizontal: space(1.75),
    borderRadius: RADIUS.pill,
  },
  partOn: { backgroundColor: t.colors.lapisWash },
  body: { flexGrow: 1, justifyContent: "center", paddingVertical: space(2) },
  prose: { fontSize: 18, lineHeight: 29, textAlign: "center" },
  arabic: {
    fontFamily: FONTS.arabicRegular,
    fontSize: 27,
    lineHeight: 54,
    color: t.colors.ink,
    textAlign: "center",
    writingDirection: "rtl",
  },
  quran: {
    fontFamily: FONTS.quran,
    fontSize: 25,
    lineHeight: 54,
    color: t.colors.ink,
    textAlign: "center",
    writingDirection: "rtl",
  },
  section: { gap: space(0.75) },
  foot: {
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: space(3),
    paddingTop: space(1.5),
  },
  side: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  counter: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  done: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: MARGIN,
    gap: space(2),
  },
  primary: {
    borderRadius: RADIUS.pill,
    paddingVertical: space(1.75),
    paddingHorizontal: space(4),
    overflow: "hidden",
  },
}));

function Icon({
  d,
  color,
  size = 20,
}: {
  d: string;
  color: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={d}
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

function Ring({
  value,
  of,
  size,
}: {
  value: number;
  of: number;
  size: number;
}) {
  const theme = useTheme();
  const stroke = 4;
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const f = Math.min(1, value / Math.max(1, of));
  return (
    <Svg width={size} height={size} style={{ position: "absolute" }}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={theme.colors.rule}
        strokeWidth={stroke}
        fill="none"
      />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={f >= 1 ? theme.colors.verdigris : theme.colors.lapis}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${c * f} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

/* A pinch let go a hair above full size still counts as not zoomed, so the pages never seem stuck. */
const ZOOMED = 1.04;

type Part = "arabic" | "say" | "meaning" | "origin";
const PARTS: [Part, string][] = [
  ["arabic", "Arabic"],
  ["say", "Say it"],
  ["meaning", "Meaning"],
  ["origin", "Origin"],
];

/*
  One dhikr, one screen: its title, then one part at a time (the Arabic, how
  to say it, what it means, where it comes from), chosen in a small glass
  switch, centred in the space above the counter. Nothing is stacked below
  the fold; only a very long passage scrolls inside its own space.
*/
function DhikrPage({
  d,
  time,
  width,
  onHold,
  onZoom,
}: {
  d: Dhikr;
  time: Time;
  width: number;
  /* An ayah held: the reader's zoom, larger, with its words and translation (owner, 25 Dec). */
  onHold: (g: number) => void;
  /* Pinched in or back to size: the pages do not turn while it is zoomed, as in the mushaf (owner, 25 Dec). */
  onZoom: (id: string, zoomed: boolean) => void;
}) {
  const s = useStyles();
  const quran = useMemo(() => quranOf(d), [d]);
  const arabic = d.arabic ? pick(d.arabic, time) : null;
  const [part, setPart] = useState<Part>("arabic");
  const zoom = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    onZoom(d.id, (e.nativeEvent.zoomScale ?? 1) > ZOOMED);
  return (
    <View style={[s.page, { width }]}>
      <View style={{ alignItems: "center", gap: space(0.5) }}>
        <Text bare variant="eyebrow" color="inkSoft">
          {d.repeat === 1 ? "Say once" : `Say ${d.repeat} times`}
        </Text>
        <Text
          variant="pageTitle"
          style={{ textAlign: "center", fontSize: 21, lineHeight: 27 }}
        >
          {d.title}
        </Text>
      </View>

      <Glass style={s.parts}>
        {PARTS.map(([k, label]) => (
          <Pressable
            key={k}
            accessibilityRole="tab"
            accessibilityState={{ selected: part === k }}
            onPress={() => setPart(k)}
            style={[s.partItem, part === k && s.partOn]}
          >
            <Text variant="label" color={part === k ? "lapis" : "inkSoft"} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {label}
            </Text>
          </Pressable>
        ))}
      </Glass>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={s.body}
        showsVerticalScrollIndicator={false}
        /* Pinch to zoom, like the mushaf: up to three times, nothing rebounds. */
        maximumZoomScale={3}
        minimumZoomScale={1}
        bouncesZoom={false}
        showsHorizontalScrollIndicator={false}
        /* iOS reports a pinch as a scroll, then as the end of a drag. */
        onScroll={zoom}
        onScrollEndDrag={zoom}
        onMomentumScrollEnd={zoom}
        scrollEventThrottle={16}
      >
        {part === "arabic" ? (
          <View style={{ gap: space(1.5) }}>
            {d.lead ? (
              <Text
                selectable={false}
                style={[s.arabic, { fontSize: 19, lineHeight: 38 }]}
              >
                {d.lead.arabic}
              </Text>
            ) : null}
            {quran.map((q) => (
              <View key={q.surah} style={{ gap: space(0.5) }}>
                {quran.length > 1 ? (
                  <Text bare
                    variant="label"
                    color="inkFaint"
                    style={{ textAlign: "center" }}
                  >
                    {`${SURAHS[q.surah - 1].en}, surah ${q.surah}`}
                  </Text>
                ) : null}
                {q.basmala ? (
                  <Text
                    selectable={false}
                    style={[s.quran, { fontSize: 20, lineHeight: 42 }]}
                  >
                    {q.basmala}
                  </Text>
                ) : null}
                <Text selectable={false} style={s.quran}>
                  {q.ayahs.map((a, k) => (
                    <Text key={a.g} onLongPress={() => onHold(a.g)} suppressHighlighting>
                      {k === 0 ? a.text : ` ${a.text}`}
                    </Text>
                  ))}
                </Text>
              </View>
            ))}
            {quran.length > 0 ? (
              <Text bare variant="label" color="inkFaint" style={{ textAlign: "center" }}>
                Hold an ayah to see it larger, or pinch to zoom
              </Text>
            ) : null}
            {arabic ? (
              <Text selectable={false} style={s.arabic}>
                {arabic}
              </Text>
            ) : null}
          </View>
        ) : null}

        {part === "say" ? (
          <View style={{ gap: space(1) }}>
            {d.lead ? (
              <Text bare color="inkSoft" style={s.prose}>
                {d.lead.translit}
              </Text>
            ) : null}
            <Text style={[s.prose, { fontStyle: "italic" }]}>
              {pick(d.translit, time)}
            </Text>
          </View>
        ) : null}

        {part === "meaning" ? (
          <Text style={s.prose}>{pick(d.meaning, time)}</Text>
        ) : null}

        {part === "origin" ? (
          <View style={{ gap: space(1.5), alignItems: "center" }}>
            <Text bare color="inkSoft" style={s.prose}>
              {d.about}
            </Text>
            <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
              {d.quran
                ? `Quran ${d.quran.map(([a, b, c]) => (b === c ? `${a}:${b}` : `${a}:${b}-${c}`)).join(", ")}. ${d.source}`
                : d.source}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

export default function AdhkarWalk() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const still = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { time: raw } = useLocalSearchParams<{ time: string }>();
  const time: Time = raw === "evening" ? "evening" : "morning";
  /* The ayah held, shown in the reader's zoom. */
  const [held, setHeld] = useState<number | null>(null);
  /* The dhikr zoomed in on, if any: the pages do not turn while there is one. */
  const [zoomedId, setZoomedId] = useState<string | null>(null);
  const onZoom = (id: string, zoomed: boolean) =>
    setZoomedId((now) => (zoomed ? id : now === id ? null : now));

  const log = useBarakah((st) => st.log);
  const saved = useBarakah((st) => st.adhkarRun);
  const setRun = useBarakah((st) => st.setAdhkarRun);
  const today = localToday();
  const key = `${today}:${time}`;
  const resume = saved?.key === key ? saved : null;
  /* Today's few first; the rest only when asked for. The day is the one it was opened on, so midnight does not change the page being said. */
  const [day] = useState(today);
  const all = useMemo(() => adhkarOn(time, day), [time, day]);
  const [more, setMore] = useState(resume?.more === true);
  const list = useMemo(() => (more ? all.list : all.list.slice(0, all.today)), [all, more]);
  const left = all.list.length - list.length;

  const [i, setI] = useState(Math.min(resume?.i ?? 0, list.length));
  const [counts, setCounts] = useState<Record<string, number>>(
    resume?.counts ?? {},
  );
  const finished = i >= list.length;
  const pager = useRef<FlatList<Dhikr>>(null);

  /* Kept for resuming, at most every 600 ms and on leaving: the run is saved with the whole Barakah log, so not on every tap (performance review, 16 Dec). */
  const latest = useRef({ key, i, counts, more });
  latest.current = { key, i, counts, more };
  useEffect(() => {
    const id = setTimeout(() => setRun(latest.current), 600);
    return () => clearTimeout(id);
  }, [key, i, counts, more, setRun]);
  useEffect(() => () => setRun(latest.current), [setRun]);

  /* Reaching the end marks the practice for today. */
  useEffect(() => {
    if (finished)
      log(today, time === "morning" ? "morningAdhkar" : "eveningAdhkar", 1);
  }, [finished, log, today, time]);

  const goTo = (n: number) => {
    const next = Math.max(0, Math.min(list.length, n));
    setI(next);
    setZoomedId(null);
    if (next < list.length)
      pager.current?.scrollToIndex({ index: next, animated: !still });
  };

  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const d = list[Math.min(i, list.length - 1)];
  const count = counts[d.id] ?? 0;
  /* The number so far, whatever has been drawn: two heard close together both count. */
  const said = useRef({ id: d.id, n: count });
  said.current = { id: d.id, n: count };
  const tap = () => {
    if (finished) return;
    const next = Math.min(d.repeat, said.current.n + 1);
    said.current = { id: d.id, n: next };
    setCounts((c) => ({ ...c, [d.id]: next }));
    if (!still)
      pulse.value = withSequence(
        withTiming(0.92, { duration: 70 }),
        withTiming(1, { duration: 160, easing: Easing.out(Easing.cubic) }),
      );
    if (next >= d.repeat) setTimeout(() => goTo(i + 1), still ? 0 : 420);
  };

  /* Listen to count (owner, 31 Dec): said aloud, each one counts itself and the pages turn on their own. */
  const mayListen = useCountAloud();
  const ready = useModelState().kind === "ready";
  const [getting, setGetting] = useState(false);
  const tally = useTally((id) => {
    if (id === d.id && !finished) tap();
  });
  const listening = tally.phase === "on" || tally.phase === "starting";
  const line = useMemo(() => [{ id: d.id, sounds: [dhikrLine(d, time)] }], [d, time]);
  const { expect, stop: hush, start: listen } = tally;
  useEffect(() => expect(line), [expect, line]);
  useEffect(() => {
    if (finished) void hush();
  }, [finished, hush]);
  useEffect(() => (listening ? stayAwake("adhkar") : undefined), [listening]);
  const mic = () => {
    if (listening) void hush();
    else if (!ready) setGetting(true);
    else void listen(line);
  };

  const onSwipe = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const n = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    if (n !== i) setI(n);
  };

  const title = time === "morning" ? "Morning adhkar" : "Evening adhkar";

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <Breath words="page" />
      <View style={s.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.back()}
        >
          <Glass interactive style={s.iconBtn}>
            <Icon d="M6 6l12 12M18 6L6 18" color={theme.colors.ink} size={18} />
          </Glass>
        </Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text>{title}</Text>
          <Text bare variant="label" color={!finished && (tally.phase === "denied" || tally.phase === "error") ? "clay" : "inkSoft"} style={{ textAlign: "center" }}>
            {finished
              ? "Complete"
              : tally.phase === "denied"
                ? "Allow the microphone in Settings"
                : tally.phase === "error"
                  ? (tally.error ?? "Listening stopped.")
                  : `${i + 1} of ${list.length}${listening ? ", listening" : ""}`}
          </Text>
        </View>
        {mayListen && !finished ? (
          <Pressable accessibilityRole="button" accessibilityState={{ selected: listening }} accessibilityLabel={listening ? "Stop listening" : "Listen and count"} onPress={mic}>
            <Glass interactive primary={listening} style={s.iconBtn}>
              <MicMark color={listening ? theme.colors.paper : theme.colors.lapis} size={19} />
            </Glass>
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>
      <View style={s.track}>
        {list.map((x, k) => (
          <View
            key={x.id}
            style={[
              s.seg,
              {
                backgroundColor:
                  (counts[x.id] ?? 0) >= x.repeat
                    ? theme.colors.verdigris
                    : k === i
                      ? theme.colors.lapis
                      : theme.colors.rule,
              },
            ]}
          />
        ))}
      </View>

      {finished ? (
        <View style={s.done}>
          <Svg width={64} height={64} viewBox="0 0 24 24">
            <Circle cx={12} cy={12} r={11} fill={theme.colors.verdigris} />
            <Path
              d="M7 12.5l3.2 3.2L17 9"
              stroke={theme.colors.paper}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            {`${title} complete`}
          </Text>
          <Text bare color="inkSoft" style={{ textAlign: "center" }}>
            Marked for today in Barakah.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={{ marginTop: space(1) }}
          >
            <Glass interactive primary style={s.primary}>
              <Text color="paper">Done</Text>
            </Glass>
          </Pressable>
          {left > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => setMore(true)} hitSlop={10}>
              <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                {`Say the other ${left} too`}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => goTo(list.length - 1)}
            hitSlop={10}
          >
            <Text bare variant="label" color="inkSoft">
              Go back through them
            </Text>
          </Pressable>
          <Text bare
            variant="label"
            color="inkFaint"
            style={{ textAlign: "center", paddingTop: space(3) }}
          >
            {ADHKAR_CREDIT}
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            ref={pager}
            data={list}
            horizontal
            pagingEnabled
            initialScrollIndex={Math.min(i, list.length - 1)}
            getItemLayout={(_, k) => ({
              length: width,
              offset: width * k,
              index: k,
            })}
            keyExtractor={(x) => x.id}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onSwipe}
            scrollEnabled={zoomedId === null}
            style={{ flex: 1 }}
            renderItem={({ item }) => (
              <DhikrPage d={item} time={time} width={width} onHold={setHeld} onZoom={onZoom} />
            )}
          />
          <View style={[s.foot, { paddingBottom: insets.bottom + space(1.5) }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous"
              disabled={i === 0}
              onPress={() => goTo(i - 1)}
              style={{ opacity: i === 0 ? 0.35 : 1 }}
            >
              <Glass interactive style={s.side}>
                <Icon d="M15 6l-6 6 6 6" color={theme.colors.ink} />
              </Glass>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Count, ${count} of ${d.repeat}`}
              onPress={tap}
            >
              <Animated.View style={pulseStyle}>
                <Glass interactive style={s.counter}>
                  <Ring value={count} of={d.repeat} size={104} />
                  <Text
                    variant="numeral"
                    style={{ fontSize: 28, lineHeight: 32 }}
                  >
                    {d.repeat === 1 ? (count >= 1 ? "✓" : "1") : String(count)}
                  </Text>
                  {/* One line inside the round counter: at the largest text "tap when said" (107 points) broke in two in its 104. */}
                  <Text variant="label" color="inkSoft" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ alignSelf: "stretch", textAlign: "center", paddingHorizontal: space(1) }}>
                    {d.repeat === 1
                      ? count >= 1
                        ? "said"
                        : "tap when said"
                      : `of ${d.repeat}`}
                  </Text>
                </Glass>
              </Animated.View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip"
              onPress={() => goTo(i + 1)}
            >
              <Glass interactive style={s.side}>
                <Icon d="M9 6l6 6-6 6" color={theme.colors.ink} />
              </Glass>
            </Pressable>
          </View>
        </>
      )}
      <Sheet visible={getting && !ready} onClose={() => setGetting(false)} accessibilityLabel="Listen and count">
        <View style={{ paddingBottom: space(3) }}>
          <ReciteModel />
        </View>
      </Sheet>
      <AyahCard g={held} onClose={() => setHeld(null)} />
    </SafeAreaView>
  );
}
