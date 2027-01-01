import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  ZoomIn,
  useReducedMotion,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { adhkarOn } from "@/barakah/adhkar";
import { BENEFITS } from "@/barakah/benefits";
import { BarakahRing } from "@/components/BarakahRing";
import { BarakahStats } from "@/components/BarakahStats";
import { Breath } from "@/components/Breath";
import { DhikrListen, MicMark } from "@/components/DhikrListen";
import { Glass } from "@/components/Glass";
import { PracticeIcon } from "@/components/PracticeIcon";
import { TabSafe } from "@/components/TabSafe";
import { haptics } from "@/lib/haptics";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { spot } from "@/lib/guide";
import {
  PRACTICES,
  PRAYERS,
  PRACTICE_BY_ID,
  addDays,
  appliesOn,
  consistency,
  fill,
  fold,
  parseDay,
  summarise,
  valueOn,
  LATE,
  type Practice,
} from "@/engine/barakah";
import { gregorianDate, hijriDate } from "@/lib/time";
import { useCountAloud } from "@/recite/aloud";
import { localToday, useBarakah } from "@/state/barakah";
import { usePrefs } from "@/state/prefs";
import { PrayerLine } from "@/prayer/PrayerLine";
import { studioOpen } from "@/widgets/sync";
import { clock, usePrayerDay } from "@/prayer/usePrayerDay";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Barakah: small daily practices, done consistently. One screen: four practices
  to a page, and more than four are a swipe to the side.

  The day's ring and the last seven days sit at the top; the practices are a
  grid of glass tiles beneath, each one a control. Tap a tile to tick it.
  The adhkar tiles open a guided walkthrough (what to say, how to say it, what
  it means, where it comes from) and tick themselves at the end. The Quran
  tile counts what you read and opens the reader. The month and the choice of
  practices live in sheets, out of the way.

  No streaks and no praise: the screen reports what was done and stops there.
*/

const ADHKAR_TIME: Record<string, "morning" | "evening"> = {
  morningAdhkar: "morning",
  eveningAdhkar: "evening",
};
const SHORT: Record<string, string> = {
  fajr: "Within its time",
  quran: "Your daily portion",
  duha: "The forenoon prayer",
  rawatib: "Sunnah prayers",
  tahajjud: "In the night",
  witr: "To close the night",
  istighfar: "Tap to count",
  salawat: "Tap to count",
  sadaqah: "Gave something",
  family: "Ties of kinship",
  kahf: "Friday, surah 18",
  fastMonThu: "Monday, Thursday",
  whiteDays: "13th to 15th",
};

/* Counted practices that are said, so can be counted by listening (the other count is of prayers). */
const SAID_ALOUD = ["istighfar", "salawat"];

const useStyles = makeStyles((t) => ({
  safe: { flex: 1, backgroundColor: t.colors.paper },
  body: { flex: 1, paddingHorizontal: MARGIN },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: space(1),
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: space(1),
  },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(2.5),
    paddingVertical: space(2),
  },
  ringCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  week: { flexDirection: "row", gap: 6, paddingTop: space(1) },
  dot: { width: 22, alignItems: "center", gap: 3 },
  dotFill: { width: 14, height: 14, borderRadius: 7 },
  /* The tiles sit centred in the space between the header and the prayers. */
  grid: {
    flexGrow: 1,
    justifyContent: "center",
    gap: space(1.25),
    /* Room under the This month and Practices pills, so the tiles never touch them (owner, 14 Dec). */
    paddingTop: space(1.75),
    paddingBottom: space(1.25),
  },
  /* The pages run to the screen's edges, so a tile slides off the screen and is not cut at the margin. */
  pages: { flex: 1, marginHorizontal: -MARGIN },
  /* One height with the words or without, so the squares do not move when the words go. */
  dots: { height: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginBottom: 4 },
  pageDot: { width: 7, height: 7, borderRadius: 4 },
  /*
    A row shares the spare room but is never shorter than what its tiles
    hold: squeezed, the line under each title was cut off (iPhone 15, and any
    phone with larger text; 18 Dec). A page holds only the rows that fit.
  */
  row: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: "auto",
    flexDirection: "row",
    gap: space(1.25),
    minHeight: 104,
    maxHeight: 160,
  },
  tile: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: "auto",
    borderRadius: 24,
    padding: space(1.75),
    justifyContent: "space-between",
    overflow: "hidden",
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: t.colors.inkFaint,
    alignItems: "center",
    justifyContent: "center",
  },
  markOn: {
    borderColor: t.colors.verdigris,
    backgroundColor: t.colors.verdigris,
  },
  mic: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapisWash },
  listen: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(1), alignSelf: "center", borderRadius: RADIUS.pill, backgroundColor: t.colors.lapisWash, paddingVertical: space(1.25), paddingHorizontal: space(2.5) },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: t.colors.lapisWash,
    paddingVertical: 3,
    paddingHorizontal: space(1),
  },
  bar: {
    alignSelf: "stretch",
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.surfaceSunk,
    overflow: "hidden",
    marginTop: space(0.75),
  },
  tools: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1) },
  tool: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: RADIUS.pill,
    paddingVertical: 7,
    paddingHorizontal: space(1.5),
    overflow: "hidden",
  },
  prayers: {
    gap: space(1.25),
    borderRadius: 24,
    paddingVertical: space(1.5),
    paddingHorizontal: space(2),
    overflow: "hidden",
  },
  prayerRow: { flexDirection: "row", justifyContent: "space-between" },
  prayer: { alignItems: "center", gap: space(0.75), minWidth: 48 },
  prayerDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: t.colors.inkFaint,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  /* Late: the lower half filled. */
  prayerHalf: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: "50%",
    backgroundColor: t.colors.verdigris,
  },
  focusWrap: { flex: 1, justifyContent: "center", paddingHorizontal: MARGIN },
  focusCard: {
    alignItems: "center",
    gap: space(1.25),
    borderRadius: 32,
    padding: space(3),
    overflow: "hidden",
  },
  focusClose: {
    alignSelf: "center",
    marginTop: space(2),
    borderRadius: RADIUS.pill,
    paddingVertical: space(1.25),
    paddingHorizontal: space(4),
    overflow: "hidden",
  },
  sheet: {
    flex: 1,
    backgroundColor: t.colors.paper,
    paddingHorizontal: MARGIN,
    paddingTop: space(3),
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: space(2),
  },
  chooseRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: space(1.25),
    gap: space(2),
    borderBottomWidth: 1,
    borderBottomColor: t.colors.rule,
  },
  /* Inside the glass card, so not glass itself. */
  plainStep: { backgroundColor: t.colors.lapisWash },
  stepper: { flexDirection: "row", alignItems: "center", gap: space(2) },
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
}));

/* Plain facts for the long-press sheet, from the practice's own settings. */
function whenOf(p: Practice): string {
  const sc = p.schedule as { kind: string; days?: number[] };
  if (sc.kind === "weekdays") {
    const names = [
      "Sundays",
      "Mondays",
      "Tuesdays",
      "Wednesdays",
      "Thursdays",
      "Fridays",
      "Saturdays",
    ];
    const d = (sc.days ?? []).map((n) => names[n]);
    return d.length > 1
      ? `${d.slice(0, -1).join(", ")} and ${d[d.length - 1]}`
      : (d[0] ?? "Some days");
  }
  if (sc.kind === "hijriDays")
    return `The ${SHORT[p.id] ?? "set days"} of each Hijri month`;
  return "Every day";
}

/*
  Space kept free at the bottom of the page for the floating tab bar.
  Calibrated on the device: the tab's view runs past the screen's bottom
  edge, so a reserve worked out from the screen's height (104, which is the
  tab bar plus a little air) landed about 40 pt too low every way it was
  computed: fixed height, measured lift, the safe-area inset. This value
  puts the last element (the prayers box) just above the bar in the
  owner's screenshots.
*/
const TAB_CLEAR = 98;

function localDate(day: string): Date {
  const { y, m, d } = parseDay(day);
  return new Date(y, m - 1, d, 12);
}

function Tick({ size = 13 }: { size?: number }) {
  const theme = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke={theme.colors.paper}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

function Chevron({
  left,
  color,
  size = 18,
}: {
  left?: boolean;
  color: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={left ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"}
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/* A stable fallback: a fresh {} inside a selector re-renders forever. */
const NO_LOG: Record<string, number[]> = {};

function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const s = useStyles();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={s.sheet}>
        <View style={s.sheetHead}>
          <Text variant="pageTitle">{title}</Text>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
            <Text color="lapis">Done</Text>
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

export default function Barakah() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();

  const hydrated = useBarakah((st) => st._hydrated);
  const events = useBarakah((st) => st.events);
  const tracked = useBarakah((st) => st.tracked);
  const since = useBarakah((st) => st.since);
  const log = useBarakah((st) => st.log);
  const setTracked = useBarakah((st) => st.setTracked);
  const ensureSince = useBarakah((st) => st.ensureSince);
  const run = useBarakah((st) => st.adhkarRun);

  useEffect(() => {
    if (hydrated) ensureSince();
  }, [hydrated, ensureSince]);

  const today = localToday();
  const readLog = usePrefs((st) => st.readLog) ?? NO_LOG;
  const readingGoal = usePrefs((st) => st.readingGoal) ?? 10;
  const setReadingGoal = usePrefs((st) => st.setReadingGoal);
  const lastRead = usePrefs((st) => st.lastRead);
  const swiped = usePrefs((st) => st.practicesSwiped) ?? false;
  const setSwiped = usePrefs((st) => st.setPracticesSwiped);
  const readOn = (d: string) => readLog[d]?.length ?? 0;
  const [day, setDay] = useState(today);
  /* Today's prayer times, once a place is set (src/prayer). */
  const prayerDay = usePrayerDay();
  const [sheet, setSheet] = useState<"month" | "edit" | null>(null);
  /* Long press on a tile: what the practice is and how the app counts it. */
  const [info, setInfo] = useState<Practice | null>(null);
  const [cleared, setCleared] = useState(0);
  const still = useReducedMotion();
  const isToday = day === today;

  const values = useMemo(() => fold(events), [events]);

  /*
    Reading counts toward the daily Quran portion. Once today's ayahs reach
    the goal the card ticks itself, once. If the card was touched by hand
    today, it is left alone, so unticking it sticks.
  */
  const readToday = readOn(today);
  useEffect(() => {
    if (!hydrated || !tracked.includes("quran") || readToday < readingGoal)
      return;
    if (events.some((e) => e.day === today && e.practiceId === "quran")) return;
    log(today, "quran", 1);
  }, [hydrated, tracked, readToday, readingGoal, events, today, log]);

  const due = useMemo(
    () =>
      tracked
        .map((id) => PRACTICE_BY_ID.get(id))
        .filter((p): p is Practice => !!p && appliesOn(p, day)),
    [tracked, day],
  );

  const summary = summarise(values, tracked, day);
  const fills = due.map((p) => fill(p, valueOn(values, day, p.id)));
  const percent = consistency(values, tracked, today, since ?? today);
  /* The count on the open card, and the one just cleared, to bring back. */
  /* Counting aloud (owner, 31 Dec): the practice being listened for. The day too, so midnight does not move the count. */
  const mayListen = useCountAloud();
  const [aloud, setAloud] = useState<{ p: Practice; day: string } | null>(null);
  const infoCount = info ? valueOn(values, day, info.id) : 0;
  const setCount = (n: number) => {
    if (info) log(day, info.id, Math.max(0, info.max ? Math.min(info.max, n) : n));
  };
  const last7 = useMemo(
    () => Array.from({ length: 7 }, (_, k) => addDays(today, k - 6)),
    [today],
  );

  const { height: winH, width: winW } = useWindowDimensions();
  /* Less padding in the tiles where the screen is not tall. */
  const snug = winH < 900;
  /* The room the tiles have, and the most room in which two rows were found not to fit. */
  const [room, setRoom] = useState(0);
  const [tooShort, setTooShort] = useState(0);
  const [twoRows, setTwoRows] = useState(0);
  /* Looked at once the page has settled: the room is known a moment before the rows are laid out in it. */
  useEffect(() => {
    if (room <= 0 || twoRows <= room + 1) return;
    const t = setTimeout(() => setTooShort((was) => Math.max(was, room)), 60);
    return () => clearTimeout(t);
  }, [room, twoRows]);
  const [page, setPage] = useState(0);

  if (!hydrated) return null;

  const hijri = hijriDate(localDate(day));

  const tile = (p: Practice) => {
    const value = valueOn(values, day, p.id);
    const done = value >= 1;
    const time = ADHKAR_TIME[p.id];
    const toggle = () => log(day, p.id, done ? 0 : 1);

    let line = SHORT[p.id] ?? p.line;
    let progress: number | null = null;
    let onPress = toggle;
    let label = p.title;
    if (time) {
      const all = adhkarOn(time, today);
      const r = run?.key === `${today}:${time}` ? run : null;
      const n = r?.more ? all.list.length : all.today;
      line = done
        ? `${n} adhkar, done`
        : r && r.i > 0
          ? `Resume, ${Math.min(r.i + 1, n)} of ${n}`
          : `${n} adhkar, guided`;
      onPress = () => router.push(`/adhkar/${time}`);
      label = `${p.title}, open the guide`;
    } else if (p.id === "quran") {
      const read = readOn(day);
      line = `${read} of ${readingGoal} ayahs`;
      progress = Math.min(1, read / Math.max(1, readingGoal));
      onPress = () =>
        router.push(
          lastRead
            ? `/surah/${lastRead.surah}?ayah=${lastRead.ayah}&top=1`
            : "/surah/1",
        );
      label = `${p.title}, open the reader`;
    } else if (p.input === "count") {
      line = p.max
        ? `${value} of ${p.max}`
        : value > 0
          ? `${value} today`
          : (SHORT[p.id] ?? "Tap to count");
      onPress = () =>
        log(day, p.id, p.max ? Math.min(p.max, value + 1) : value + 1);
      label = `${p.title}, add one`;
    }
    const opens = !!time || p.id === "quran";

    return (
      <Pressable
        key={p.id}
        ref={p.id === due[0]?.id ? spot("barakah.tile") : undefined}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Long press for what this is"
        onPress={onPress}
        onLongPress={() => {
          haptics.hold();
          setInfo(p);
          setCleared(0);
        }}
        delayLongPress={350}
        style={{ flex: 1 }}
      >
        <Glass interactive style={[s.tile, snug && { padding: space(1.25) }]}>
          <View style={s.tileTop}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              accessibilityLabel={`${p.title} done`}
              onPress={
                /* A count is never lost to a tap on its tick (owner, 31 Dec): it counts one, like the rest of the tile. Lowering it is in the card a long press opens. */
                p.input === "count" ? onPress : toggle
              }
              hitSlop={12}
              style={[s.mark, done && s.markOn]}
            >
              {done ? <Tick /> : null}
            </Pressable>
            {opens ? (
              <View style={s.chip}>
                <Text variant="label" color="lapis">
                  {time ? "Guide" : "Read"}
                </Text>
                <Chevron color={theme.colors.lapis} size={13} />
              </View>
            ) : p.input === "count" ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: space(1) }}>
                {value > 0 ? (
                  <Text variant="numeral" style={{ fontSize: 20, lineHeight: 24 }}>
                    {String(value)}
                  </Text>
                ) : null}
                {SAID_ALOUD.includes(p.id) && mayListen ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`${p.title}, listen and count`} onPress={() => setAloud({ p, day })} hitSlop={12} style={s.mic}>
                    <MicMark color={theme.colors.lapis} size={16} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
          <View style={{ alignItems: "center", gap: 2 }}>
            <View style={{ paddingBottom: snug ? 0 : space(0.5) }}>
              <PracticeIcon
                id={p.id}
                color={done ? theme.colors.verdigris : theme.colors.lapis}
              />
            </View>
            <Text
              numberOfLines={1}
              color={done ? "verdigris" : "ink"}
              style={{ textAlign: "center" }}
            >
              {p.title}
            </Text>
            <Text
              variant="label"
              color="inkSoft"
              numberOfLines={1}
              style={{ textAlign: "center" }}
            >
              {line}
            </Text>
            {progress !== null ? (
              <View style={s.bar}>
                <View
                  style={{
                    width: `${progress * 100}%`,
                    height: "100%",
                    backgroundColor: theme.colors.verdigris,
                  }}
                />
              </View>
            ) : null}
          </View>
        </Glass>
      </Pressable>
    );
  };

  /*
    Four to a page, and more pages to the side (owner, 1 Jan: more than four
    used to scroll up and down, cut off under the pills and the prayers). A
    phone too short for two rows holds one row to a page instead.
  */
  const perPage = room > 0 && room <= tooShort ? 2 : 4;
  const pages: Practice[][][] = [];
  for (let k = 0; k < due.length; k += perPage) {
    const four = due.slice(k, k + perPage);
    pages.push(four.length > 2 ? [four.slice(0, 2), four.slice(2)] : [four]);
  }
  const paged = pages.length > 1;
  const at = Math.min(page, Math.max(0, pages.length - 1));
  /*
    The roomy header is for tall phones only. On a 6.1 inch phone (852pt, an
    iPhone 15) it left the tiles too little room and their second line was
    cut off, so there the header gives its space to the tiles.
  */
  const roomy = winH >= 900;
  /* By how many are due, never by how many pages there are: that would change the room, and the room decides the pages. */
  const ringSize = roomy ? 148 : winH >= 840 ? 120 : due.length > 2 ? 92 : 104;

  return (
    <TabSafe style={s.safe}>
      <Breath words="page" />
      <View style={[s.body, { paddingBottom: TAB_CLEAR }]}>
        <TopBar
          title="Barakah"
          subtitle="Small daily practices"
          guide="barakah"
        />

        <View style={s.dateRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous day"
            onPress={() => setDay(addDays(day, -1))}
          >
            <Glass interactive style={s.arrow}>
              <Chevron left color={theme.colors.inkSoft} />
            </Glass>
          </Pressable>
          <View style={{ alignItems: "center" }}>
            <Text bare variant="eyebrow" color="inkSoft">
              {isToday ? "Today" : gregorianDate(localDate(day))}
            </Text>
            {hijri ? (
              <Text bare variant="label" color="inkFaint">
                {hijri}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next day"
            disabled={isToday}
            onPress={() => setDay(addDays(day, 1))}
            style={{ opacity: isToday ? 0.3 : 1 }}
          >
            <Glass interactive style={s.arrow}>
              <Chevron color={theme.colors.inkSoft} />
            </Glass>
          </Pressable>
        </View>

        <View
          style={[s.hero, { paddingTop: roomy ? space(4) : space(winH >= 840 ? 2 : 1), paddingBottom: roomy ? space(2.5) : space(winH >= 840 ? 1.5 : 1) }]}
        >
          <View ref={spot("barakah.ring")} collapsable={false} style={{ alignItems: "center", justifyContent: "center" }}>
            <BarakahRing
              fills={fills}
              size={ringSize}
              stroke={roomy ? 12 : 10}
            />
            <View style={s.ringCenter}>
              <Text
                variant="numeral"
                style={{
                  fontSize: roomy ? 40 : 30,
                  lineHeight: roomy ? 44 : 34,
                }}
              >{`${summary.done}`}</Text>
              <Text bare
                variant="label"
                color="inkSoft"
              >{`of ${summary.applicable}`}</Text>
            </View>
          </View>
          <Pressable
            ref={spot("barakah.week")}
            accessibilityRole="button"
            accessibilityLabel="Look back over your days"
            onPress={() => setSheet("month")}
            style={{ flex: 1, gap: 2 }}
          >
            <Text style={roomy ? { fontSize: 20, lineHeight: 26 } : undefined}>
              {summary.applicable === 0
                ? "Nothing tracked this day"
                : summary.done === summary.applicable
                  ? `All ${summary.applicable} done ${isToday ? "today" : "that day"}`
                  : `${summary.done} of ${summary.applicable} done ${isToday ? "today" : "that day"}`}
            </Text>
            <Text bare variant="label" color="inkSoft">
              {percent === null
                ? "Consistency starts counting today"
                : `${percent}% consistent over 30 days`}
            </Text>
            <View style={s.week}>
              {last7.map((d) => {
                const sum = summarise(values, tracked, d);
                const ratio =
                  sum.applicable === 0 ? 0 : sum.done / sum.applicable;
                return (
                  <View key={d} style={s.dot}>
                    <View
                      style={[
                        s.dotFill,
                        {
                          backgroundColor:
                            ratio > 0
                              ? theme.colors.verdigris
                              : theme.colors.surfaceSunk,
                          opacity: ratio > 0 ? 0.35 + 0.65 * ratio : 1,
                        },
                        d === day && {
                          borderWidth: 1.5,
                          borderColor: theme.colors.lapis,
                        },
                      ]}
                    />
                    <Text bare
                      variant="label"
                      color={d === today ? "ink" : "inkFaint"}
                      style={{ fontSize: 10, lineHeight: 12 }}
                    >
                      {"SMTWTFS"[new Date(`${d}T12:00:00Z`).getUTCDay()]}
                    </Text>
                  </View>
                );
              })}
            </View>
          </Pressable>
        </View>

        {/* The month and the practice chooser, between the summary and the tiles. */}
        <View style={s.tools}>
          <Pressable accessibilityRole="button" onPress={() => setSheet("month")}>
            <Glass interactive style={s.tool}>
                <Svg width={15} height={15} viewBox="0 0 24 24">
                  <Path
                    d="M4 7.5A2.5 2.5 0 016.5 5h11A2.5 2.5 0 0120 7.5v10a2.5 2.5 0 01-2.5 2.5h-11A2.5 2.5 0 014 17.5zM4 10h16M8.5 3v4M15.5 3v4"
                    stroke={theme.colors.lapis}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>
              <Text variant="label" color="lapis">
                Looking back
              </Text>
            </Glass>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setSheet("edit")}>
            <Glass interactive style={s.tool}>
                <Svg width={15} height={15} viewBox="0 0 24 24">
                  <Path
                    d="M4 7h10M18 7h2M4 17h4M12 17h8M16 4.5v5M10 14.5v5"
                    stroke={theme.colors.lapis}
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>
              <Text variant="label" color="lapis">
                Practices
              </Text>
            </Glass>
          </Pressable>
          {/* The widget studio (owner, 19 Dec: reached from Barakah, where the prayer times are). */}
          {studioOpen() ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Widgets" onPress={() => router.push("/widgets" as never)}>
              <Glass interactive style={s.tool}>
                <Svg width={15} height={15} viewBox="0 0 24 24">
                  <Path d="M5.5 4h5A1.5 1.5 0 0112 5.5v5A1.5 1.5 0 0110.5 12h-5A1.5 1.5 0 014 10.5v-5A1.5 1.5 0 015.5 4zM16 4h2.5A1.5 1.5 0 0120 5.5v13a1.5 1.5 0 01-1.5 1.5H16a1.5 1.5 0 01-1.5-1.5v-13A1.5 1.5 0 0116 4zM5.5 15h5a1.5 1.5 0 011.5 1.5v2a1.5 1.5 0 01-1.5 1.5h-5A1.5 1.5 0 014 18.5v-2A1.5 1.5 0 015.5 15z" stroke={theme.colors.lapis} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
                </Svg>
                <Text variant="label" color="lapis">
                  Widgets
                </Text>
              </Glass>
            </Pressable>
          ) : null}
        </View>

        {due.length === 0 ? (
          <View style={{ flex: 1 }}>
            <Text bare color="inkSoft" style={{ textAlign: "center", paddingTop: space(4) }}>
              Nothing tracked for this day. Choose practices above.
            </Text>
          </View>
        ) : (
          <ScrollView
            testID="practice-pages"
            horizontal
            pagingEnabled
            scrollEnabled={paged}
            bounces={paged}
            showsHorizontalScrollIndicator={false}
            style={s.pages}
            onLayout={(e) => setRoom(Math.round(e.nativeEvent.layout.height))}
            scrollEventThrottle={32}
            onScroll={(e) => {
              const to = Math.max(0, Math.round(e.nativeEvent.contentOffset.x / Math.max(1, winW)));
              setPage(to);
              if (to > 0 && !swiped) setSwiped();
            }}
          >
            {pages.map((rows, n) => (
              <View key={n} style={[{ width: winW }, room > 0 && { height: room }]}>
                {/* Moves up and down only if very large text makes even one row too tall. */}
                <ScrollView
                  nestedScrollEnabled
                  scrollEnabled={room > 0 && room <= tooShort}
                  bounces={false}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={[s.grid, { paddingHorizontal: MARGIN }]}
                  onContentSizeChange={(_w, h) => {
                    if (rows.length > 1 && n === 0) setTwoRows(h);
                  }}
                >
                  {rows.map((r, k) => (
                    <View key={k} style={s.row}>
                      {r.map(tile)}
                      {/* One left over keeps its place in the grid, but has a later page's row to itself. */}
                      {r.length === 1 && !(n > 0 && rows.length === 1) ? <View style={{ flex: 1 }} /> : null}
                    </View>
                  ))}
                </ScrollView>
              </View>
            ))}
          </ScrollView>
        )}
        {paged ? (
          <View accessible accessibilityLabel={`Page ${at + 1} of ${pages.length} of your practices. Swipe sideways for more.`} style={s.dots}>
            {pages.map((_, n) => (
              <View key={n} style={[s.pageDot, { backgroundColor: n === at ? theme.colors.lapis : theme.colors.inkFaint, opacity: n === at ? 1 : 0.5 }]} />
            ))}
            {swiped ? null : (
              <Text bare variant="label" color="inkSoft" style={{ paddingLeft: 3 }}>
                Swipe sideways for more
              </Text>
            )}
          </View>
        ) : null}

        <Glass style={s.prayers}>
          {/* The next prayer and where, or the line that asks for a place (src/prayer). */}
          {day === today ? <PrayerLine /> : null}
          <View style={s.prayerRow}>
          {PRAYERS.map((pr, k) => {
            /* One tap: prayed late (half). Two: on time (full). Three: clear. */
            const v = valueOn(values, day, pr.id);
            const done = v >= 1;
            const late = v > 0 && !done;
            return (
              <Pressable
                key={pr.id}
                ref={k === 0 ? spot("barakah.prayer") : undefined}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done ? true : late ? "mixed" : false }}
                accessibilityLabel={`${pr.name}, ${done ? "on time" : late ? "prayed late" : "not marked"}`}
                accessibilityHint="Tap once for late, twice for on time"
                onPress={() => log(day, pr.id, done ? 0 : late ? 1 : LATE)}
                hitSlop={8}
                style={s.prayer}
              >
                <View
                  style={[
                    s.prayerDot,
                    done && s.markOn,
                    late && { borderColor: theme.colors.verdigris },
                  ]}
                >
                  {late ? <View style={s.prayerHalf} /> : null}
                  {done ? <Tick size={15} /> : null}
                </View>
                <Text
                  variant="label"
                  color={done || late ? "verdigris" : "inkSoft"}
                  style={{ fontSize: 12, lineHeight: 15 }}
                >
                  {pr.name}
                </Text>
                {prayerDay && day === today ? (
                  <Text
                    variant="label"
                    color={k === prayerDay.next ? "lapis" : "inkFaint"}
                    style={{ fontSize: 11, lineHeight: 14 }}
                  >
                    {clock(prayerDay.today.times[k])}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
          </View>
        </Glass>
      </View>

      {/* Long press: the practice comes forward as a card in the middle of the
          screen, the page blurred behind it (a full-screen glass layer).
          Tap anywhere to put it back. Only the card's scale animates, never
          the glass's opacity, so the glass always draws. */}
      <Modal
        visible={info !== null}
        transparent
        animationType="none"
        onRequestClose={() => setInfo(null)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => setInfo(null)}
          style={StyleSheet.absoluteFill}
        >
          {/* In light mode the blur carries a faint lapis tint. */}
          <Glass
            style={StyleSheet.absoluteFill}
            tint={theme.dark ? undefined : theme.colors.lapisWash}
          />
        </Pressable>
        {info ? (
          <View pointerEvents="box-none" style={s.focusWrap}>
            <Animated.View
              entering={
                still
                  ? undefined
                  : ZoomIn.duration(240).easing(Easing.out(Easing.cubic))
              }
            >
              <Glass interactive style={s.focusCard}>
                <PracticeIcon id={info.id} color={theme.colors.lapis} />
                <Text variant="pageTitle" style={{ textAlign: "center" }}>
                  {info.title}
                </Text>
                <Text color="inkSoft" style={{ textAlign: "center" }}>
                  {info.line}
                </Text>
                {BENEFITS[info.id] ? (
                  <View
                    style={{
                      alignItems: "center",
                      gap: space(0.75),
                      paddingTop: space(1),
                    }}
                  >
                    <Text variant="eyebrow" color="inkSoft">
                      Why
                    </Text>
                    <Text
                      style={{
                        textAlign: "center",
                        fontSize: 18,
                        lineHeight: 27,
                      }}
                    >
                      {BENEFITS[info.id].why}
                    </Text>
                    <Text
                      variant="label"
                      color="lapis"
                      style={{ textAlign: "center" }}
                    >
                      {BENEFITS[info.id].source}
                    </Text>
                  </View>
                ) : null}
                {info.input === "count" ? (
                  <View style={{ alignItems: "center", gap: space(1), paddingTop: space(1) }}>
                    <View style={s.stepper}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="One less"
                        disabled={infoCount === 0}
                        onPress={() => setCount(infoCount - 1)}
                        style={[s.step, s.plainStep, infoCount === 0 && { opacity: 0.35 }]}
                      >
                        <Text>−</Text>
                      </Pressable>
                      <Text variant="numeral" style={{ fontSize: 32, lineHeight: 38, minWidth: 72, textAlign: "center" }}>
                        {String(infoCount)}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="One more"
                        onPress={() => setCount(infoCount + 1)}
                        style={[s.step, s.plainStep]}
                      >
                        <Text>+</Text>
                      </Pressable>
                    </View>
                    {SAID_ALOUD.includes(info.id) && mayListen ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          const p = info;
                          setInfo(null);
                          /* iPhone will not open one full screen layer while another is closing. */
                          setTimeout(() => setAloud({ p, day }), 250);
                        }}
                        style={s.listen}
                      >
                        <MicMark color={theme.colors.lapis} />
                        <Text color="lapis">Listen and count</Text>
                      </Pressable>
                    ) : null}
                    {/* Always there, so the card does not jump: starting over, then taking that back. */}
                    <Pressable
                      accessibilityRole="button"
                      disabled={infoCount === 0 && !cleared}
                      hitSlop={10}
                      onPress={() => {
                        if (infoCount === 0) setCount(cleared);
                        else {
                          setCount(0);
                          setCleared(infoCount);
                        }
                      }}
                      style={{ opacity: infoCount === 0 && !cleared ? 0 : 1 }}
                    >
                      <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                        {infoCount === 0 && cleared ? `Bring back ${cleared}` : "Start over"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                <Text
                  variant="label"
                  color="inkFaint"
                  style={{ textAlign: "center", paddingTop: space(1) }}
                >
                  {whenOf(info)}
                </Text>
              </Glass>
              <Pressable
                accessibilityRole="button"
                onPress={() => setInfo(null)}
              >
                <Glass interactive style={s.focusClose}>
                  <Text>Done</Text>
                </Glass>
              </Pressable>
            </Animated.View>
          </View>
        ) : null}
      </Modal>

      <DhikrListen
        visible={aloud !== null}
        title={aloud?.p.title ?? ""}
        before={aloud ? valueOn(values, aloud.day, aloud.p.id) : 0}
        onDone={(added) => {
          if (aloud && added !== 0) log(aloud.day, aloud.p.id, Math.min(aloud.p.max ?? Infinity, Math.max(0, valueOn(values, aloud.day, aloud.p.id) + added)));
          setAloud(null);
        }}
      />

      <Sheet
        visible={sheet === "month"}
        onClose={() => setSheet(null)}
        title="Looking back"
      >
        <BarakahStats
          onDay={(d) => {
            setDay(d);
            setSheet(null);
          }}
        />
      </Sheet>

      <Sheet
        visible={sheet === "edit"}
        onClose={() => setSheet(null)}
        title="Choose practices"
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: space(6) }}
        >
          <View
            style={[
              s.chooseRow,
              { borderBottomWidth: 0, paddingBottom: space(2) },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text>Daily Quran goal</Text>
              <Text variant="label" color="inkFaint">
                Ayahs read in the reader count toward it.
              </Text>
            </View>
            <View style={s.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Smaller goal"
                onPress={() => setReadingGoal(readingGoal - 5)}
              >
                <Glass interactive style={s.step}>
                  <Text>−</Text>
                </Glass>
              </Pressable>
              <Text
                variant="numeral"
                style={{
                  fontSize: 20,
                  lineHeight: 24,
                  minWidth: 32,
                  textAlign: "center",
                }}
              >
                {String(readingGoal)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Larger goal"
                onPress={() => setReadingGoal(readingGoal + 5)}
              >
                <Glass interactive style={s.step}>
                  <Text>+</Text>
                </Glass>
              </Pressable>
            </View>
          </View>
          <Text variant="label" color="inkSoft" style={{ textAlign: "center", paddingVertical: space(1) }}>
            With more than four, swipe sideways on Barakah to see the rest.
          </Text>
          {PRACTICES.map((p) => {
            const on = tracked.includes(p.id);
            return (
              <Pressable
                key={p.id}
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
                accessibilityLabel={p.title}
                onPress={() =>
                  setTracked(
                    on
                      ? tracked.filter((id) => id !== p.id)
                      : PRACTICES.filter(
                          (q) => q.id === p.id || tracked.includes(q.id),
                        ).map((q) => q.id),
                  )
                }
                style={s.chooseRow}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text>{p.title}</Text>
                  <Text variant="label" color="inkFaint">
                    {p.line}
                  </Text>
                </View>
                <View style={[s.mark, on && s.markOn]}>
                  {on ? <Tick /> : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </TabSafe>
  );
}
