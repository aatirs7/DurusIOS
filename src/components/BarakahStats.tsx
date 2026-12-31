import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { BarakahRing, DayCell } from "@/components/BarakahRing";
import { PracticeIcon } from "@/components/PracticeIcon";
import { Text } from "@/components/Text";
import {
  addDays,
  addMonths,
  daysTo,
  firstDay,
  fold,
  LATE,
  monthDays,
  parseDay,
  practiceRecord,
  prayerRecord,
  PRAYERS,
  summarise,
  valueOn,
} from "@/engine/barakah";
import { gregorianDate } from "@/lib/time";
import { localToday, useBarakah } from "@/state/barakah";
import { usePrefs } from "@/state/prefs";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Looking back (owner, 31 Dec: "I track my prayers, but there's no stats on
  that"). Seven days, thirty days or any month: the five prayers a day at a
  time, the ayahs read, and each practice.

  It reports what was marked and stops there. No streaks, no percentages, no
  red, and an unmarked prayer is never called missed.
*/

type Range = "7" | "30" | "month";
const RANGES: [Range, string][] = [
  ["7", "7 days"],
  ["30", "30 days"],
  ["month", "Month"],
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/* A stable fallback: a fresh {} inside a selector re-renders forever. */
const NO_LOG: Record<string, number[]> = {};
/* The reading log keeps this many days (src/state/prefs.ts). */
const LOG_DAYS = 60;

const useStyles = makeStyles((t) => ({
  ranges: { flexDirection: "row", borderRadius: RADIUS.pill, backgroundColor: t.colors.surfaceSunk, padding: 3 },
  range: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: RADIUS.pill },
  rangeOn: { backgroundColor: t.colors.surface },
  months: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  arrow: { width: 44, height: 40, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: 24, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2.5), alignItems: "center", gap: space(1.5) },
  mid: { position: "absolute", alignItems: "center", justifyContent: "center" },
  key: { flexDirection: "row", alignItems: "center", gap: space(2) },
  keyItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  picked: { alignSelf: "stretch", borderRadius: 16, backgroundColor: t.colors.lapisWash, paddingVertical: space(1.25), paddingHorizontal: space(2), alignItems: "center", gap: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space(1.25) },
  tile: { flexGrow: 1, flexBasis: "45%", borderRadius: 24, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2), alignItems: "center", gap: 4 },
  bar: { alignSelf: "stretch", height: 5, borderRadius: 3, backgroundColor: t.colors.track, overflow: "hidden", marginTop: space(0.75) },
  month: { flexDirection: "row", flexWrap: "wrap", width: 7 * 40, alignSelf: "center" },
}));

const nice = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const dateOf = (day: string) => {
  const { y, m, d } = parseDay(day);
  return gregorianDate(new Date(y, m - 1, d, 12));
};

/* One prayer's mark, as on the Barakah page: full on time, half late, empty not marked. */
function Mark({ x, y, r, v }: { x: number; y: number; r: number; v: number }) {
  const c = useTheme().colors;
  if (v >= 1) return <Circle cx={x} cy={y} r={r} fill={c.verdigris} />;
  return (
    <>
      <Circle cx={x} cy={y} r={r} fill={c.track} />
      {v >= LATE ? <Path d={`M${x - r} ${y}A${r} ${r} 0 0 0 ${x + r} ${y}Z`} fill={c.verdigris} /> : null}
    </>
  );
}

/* A mark a day across the width. A tap picks the nearest day, since a dot is too small to hit. */
function Strip({ label, days, marks, from, today, picked, onPick }: { label: string; days: string[]; marks: number[]; from: string; today: string; picked: string | null; onPick: (day: string) => void }) {
  const c = useTheme().colors;
  const [w, setW] = useState(0);
  const step = w / days.length;
  const r = Math.min(9, step / 2 - 1);
  const h = 26;
  const open = (d: string) => d >= from && d <= today;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Tap a day to see it"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      onPress={(e) => {
        const d = days[Math.min(days.length - 1, Math.max(0, Math.floor((e.nativeEvent.locationX ?? 0) / Math.max(1, step))))];
        if (open(d)) onPick(d);
      }}
      style={{ alignSelf: "stretch", height: h }}
    >
      {w > 0 ? (
        <Svg width={w} height={h} pointerEvents="none">
          {days.map((d, k) => {
            const x = step * (k + 0.5);
            return d === picked ? <Rect key={`p${d}`} x={x - step / 2} y={0} width={step} height={h} rx={step / 2} fill={c.lapisWash} /> : null;
          })}
          {days.map((d, k) => {
            const x = step * (k + 0.5);
            /* Before tracking began, or still to come: only a speck. */
            return open(d) ? <Mark key={d} x={x} y={h / 2} r={r} v={marks[k]} /> : <Circle key={d} cx={x} cy={h / 2} r={1.5} fill={c.track} />;
          })}
        </Svg>
      ) : null}
    </Pressable>
  );
}

/* Ayahs read, a bar a day. */
function Bars({ days, counts, picked }: { days: string[]; counts: number[]; picked: string | null }) {
  const c = useTheme().colors;
  const [w, setW] = useState(0);
  const h = 72;
  const top = Math.max(1, ...counts);
  const step = w / days.length;
  const wide = Math.min(20, step - 2);
  return (
    <View style={{ alignSelf: "stretch", height: h }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          {days.map((d, k) => {
            const tall = counts[k] === 0 ? 2 : Math.max(5, (counts[k] / top) * h);
            return <Rect key={d} x={step * (k + 0.5) - wide / 2} y={h - tall} width={wide} height={tall} rx={Math.min(4, wide / 2, tall / 2)} fill={counts[k] === 0 ? c.track : d === picked ? c.verdigris : c.lapis} />;
          })}
        </Svg>
      ) : null}
    </View>
  );
}

function Arrow({ left, off, label, onPress }: { left?: boolean; off: boolean; label: string; onPress: () => void }) {
  const s = useStyles();
  const c = useTheme().colors;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={off} onPress={onPress} style={[s.arrow, { opacity: off ? 0.25 : 1 }]}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d={left ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} stroke={c.lapis} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}

export function BarakahStats({ onDay }: { onDay: (day: string) => void }) {
  const s = useStyles();
  const theme = useTheme();
  const events = useBarakah((st) => st.events);
  const tracked = useBarakah((st) => st.tracked);
  const since = useBarakah((st) => st.since);
  const readLog = usePrefs((st) => st.readLog) ?? NO_LOG;
  const today = localToday();
  const [range, setRange] = useState<Range>("30");
  const [month, setMonth] = useState(today);
  const [picked, setPicked] = useState<string | null>(null);

  const values = useMemo(() => fold(events), [events]);
  const from = useMemo(() => firstDay(events, since ?? today), [events, since, today]);
  const whole = useMemo(() => monthDays(month), [month]);
  const days = useMemo(() => (range === "month" ? whole.days : daysTo(today, Number(range))), [range, whole, today]);
  /* The days there is something to say about: since tracking began, and not still to come. */
  const lived = useMemo(() => days.filter((d) => d >= from && d <= today), [days, from, today]);

  const prayers = useMemo(() => prayerRecord(values, days), [values, days]);
  const practices = useMemo(() => practiceRecord(values, tracked, lived), [values, tracked, lived]);
  const marked = prayers.onTime + prayers.late;

  /* Said only when it is more, and only when there is a whole stretch before to set it beside. */
  const more = useMemo(() => {
    if (range === "month") return 0;
    const before = daysTo(addDays(days[0], -1), days.length);
    if (before[0] < from) return 0;
    const b = prayerRecord(values, before);
    return marked - b.onTime - b.late;
  }, [range, days, from, values, marked]);

  const read = days.map((d) => readLog[d]?.length ?? 0);
  const ayahs = read.reduce((a, b) => a + b, 0);
  /* The reading log lets old days go, so a month only partly in it would show too few. */
  const kept = Object.keys(readLog).sort();
  const readKnown = ayahs > 0 && (kept.length < LOG_DAYS || days[0] >= kept[0]);

  const { y, m } = parseDay(month);
  const turn = (n: number) => {
    setMonth(addMonths(month, n));
    setPicked(null);
  };
  /* Practices and prayers together, for the calendar's shade. */
  const shade = (d: string) => {
    const sum = summarise(values, tracked, d);
    const rest = PRAYERS.filter((p) => !(p.id === "fajr" && tracked.includes("fajr")));
    const done = sum.done + rest.filter((p) => valueOn(values, d, p.id) > 0).length;
    return done / (sum.applicable + rest.length);
  };
  const said = (d: string) => {
    const v = PRAYERS.map((p) => valueOn(values, d, p.id));
    const on = v.filter((x) => x >= 1).length;
    const late = v.filter((x) => x > 0 && x < 1).length;
    return on + late === 0 ? "No prayers marked" : [on ? `${on} on time` : "", late ? `${late} late` : ""].filter(Boolean).join(", ");
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: space(2), paddingBottom: space(8) }}>
      <View style={s.ranges}>
        {RANGES.map(([k, label]) => (
          <Pressable
            key={k}
            accessibilityRole="tab"
            accessibilityState={{ selected: range === k }}
            onPress={() => {
              setRange(k);
              setPicked(null);
            }}
            style={[s.range, range === k && s.rangeOn]}
          >
            <Text variant="label" color={range === k ? "lapis" : "inkSoft"}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {range === "month" ? (
        <View style={s.months}>
          <Arrow left label="Month before" off={whole.days[0] <= from} onPress={() => turn(-1)} />
          <Text>{`${MONTHS[m - 1]} ${y}`}</Text>
          <Arrow label="Month after" off={whole.days[whole.days.length - 1] >= today} onPress={() => turn(1)} />
        </View>
      ) : null}

      <View style={s.card}>
        <Text variant="eyebrow" color="inkSoft">
          Prayers
        </Text>
        <View style={{ alignItems: "center", justifyContent: "center" }}>
          {/* A piece for each prayer, Fajr first, as full as the days it was marked on. */}
          <BarakahRing size={156} stroke={13} fills={prayers.rows.map((r) => (r.onTime + r.late) / Math.max(1, lived.length))} />
          <View style={s.mid}>
            <Text variant="numeral" style={{ fontSize: 44, lineHeight: 50 }}>
              {nice(marked)}
            </Text>
            <Text variant="label" color="inkSoft">
              prayed
            </Text>
          </View>
        </View>
        {more > 0 ? <Text color="verdigris" style={{ textAlign: "center" }}>{`${more} more than the ${days.length} days before`}</Text> : null}
        {marked === 0 ? (
          <Text color="inkSoft" style={{ textAlign: "center" }}>
            Mark a prayer at the bottom of Barakah, one tap for late and two for on time, and it shows here.
          </Text>
        ) : null}
        <View style={s.key}>
          {(
            [
              [1, "On time"],
              [LATE, "Late"],
              [0, "Not marked"],
            ] as const
          ).map(([v, label]) => (
            <View key={label} style={s.keyItem}>
              <Svg width={12} height={12}>
                <Mark x={6} y={6} r={5.5} v={v} />
              </Svg>
              <Text variant="label" color="inkSoft">
                {label}
              </Text>
            </View>
          ))}
        </View>
        {prayers.rows.map((r) => (
          <View key={r.id} style={{ alignSelf: "stretch", alignItems: "center", gap: 2 }}>
            <Text style={{ textAlign: "center" }}>
              {r.name}
              <Text variant="label" color="inkSoft">
                {`   ${r.onTime} on time${r.late ? `, ${r.late} late` : ""}`}
              </Text>
            </Text>
            <Strip label={`${r.name}, ${r.onTime} on time, ${r.late} late`} days={days} marks={r.marks} from={from} today={today} picked={picked} onPick={setPicked} />
          </View>
        ))}
        {picked ? (
          <Pressable accessibilityRole="button" onPress={() => onDay(picked)} style={s.picked}>
            <Text style={{ textAlign: "center" }}>{dateOf(picked)}</Text>
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              {said(picked)}
            </Text>
            <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
              Open this day
            </Text>
          </Pressable>
        ) : marked > 0 ? (
          <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
            Tap a dot to see its day
          </Text>
        ) : null}
      </View>

      {range === "month" ? (
        <View style={s.card}>
          <Text variant="eyebrow" color="inkSoft">
            Day by day
          </Text>
          <View style={s.month}>
            {"SMTWTFS".split("").map((d, k) => (
              <View key={`w${k}`} style={{ width: 40, alignItems: "center", paddingBottom: 4 }}>
                <Text variant="label" color="inkFaint">
                  {d}
                </Text>
              </View>
            ))}
            {Array.from({ length: whole.firstWeekday }, (_, k) => (
              <View key={`b${k}`} style={{ width: 40, height: 40 }} />
            ))}
            {whole.days.map((d) => (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={dateOf(d)} disabled={d > today} onPress={() => onDay(d)}>
                <DayCell ratio={d > today ? 0 : shade(d)} label={String(parseDay(d).d)} future={d > today} selected={d === today} />
              </Pressable>
            ))}
          </View>
          <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
            Prayers and practices together: the deeper the color, the fuller the day. Tap one to open it.
          </Text>
        </View>
      ) : null}

      {readKnown ? (
        <View style={s.card}>
          <Text variant="eyebrow" color="inkSoft">
            Quran
          </Text>
          <View style={{ alignItems: "center" }}>
            <Text variant="numeral" style={{ fontSize: 36, lineHeight: 42 }}>
              {nice(ayahs)}
            </Text>
            <Text variant="label" color="inkSoft">
              {ayahs === 1 ? "ayah read" : "ayahs read"}
            </Text>
          </View>
          <Bars days={days} counts={read} picked={picked} />
        </View>
      ) : null}

      {practices.length > 0 ? (
        <View style={s.grid}>
          {practices.map(({ practice: p, done, of, total }) => {
            const counted = p.input === "count";
            return (
              <View key={p.id} style={s.tile} accessible accessibilityLabel={counted ? `${p.title}, ${total} in all, on ${done} days` : `${p.title}, ${done} of ${of} days`}>
                <PracticeIcon id={p.id} color={theme.colors.lapis} />
                <Text numberOfLines={1} style={{ textAlign: "center" }}>
                  {p.title}
                </Text>
                <Text variant="numeral" style={{ fontSize: 28, lineHeight: 34 }}>
                  {nice(counted ? total : done)}
                </Text>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                  {counted ? `on ${done} ${done === 1 ? "day" : "days"}` : `of ${of} ${of === 1 ? "day" : "days"}`}
                </Text>
                <View style={s.bar}>
                  <View style={{ width: `${(done / of) * 100}%`, height: "100%", borderRadius: 3, backgroundColor: theme.colors.verdigris }} />
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </ScrollView>
  );
}
