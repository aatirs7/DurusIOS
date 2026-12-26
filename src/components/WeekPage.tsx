import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { FitScroll } from "@/components/FitScroll";
import { GlassCard } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { SURAHS, TOTAL_AYAHS } from "@/quran/tanzil";
import { runsOf, secondsOf, spell, weekOf, type WeekDay } from "@/quran/week";
import { localToday } from "@/state/barakah";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus, useStatusMaps } from "@/state/quranStatus";
import { useRevision } from "@/state/revision";
import { useTimeSpent, type SpentOn } from "@/state/timeSpent";
import { space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  The week with the Quran (owner, 17 Dec: the old page was "very bland with
  nothing useful"): time reading, listening and reciting, day by day; tap a
  day to see just that one. Under it, where in the Quran you read, and what
  came of it.

  One screen, never scrolled (owner, 17 Dec): the bars take whatever height is
  left. Where the page is too short to hold it all (a small phone, larger
  text, or a card above the pages), the bars keep a least height and the page
  scrolls, so the last numbers are not cut off (18 Dec; FitScroll). The lower numbers sit on a pane of glass, which blurs the Flower
  theme's flowers behind them; over the flowers they were hard to read.
*/
const NO_LOG: Record<string, number[]> = {};
/* The least room the bars keep: the shortest bar (40), the gap under it and the day's letter, at the largest text. */
const BARS_LEAST = 70;
const KINDS: { key: SpentOn; label: string }[] = [
  { key: "read", label: "Reading" },
  { key: "listen", label: "Listening" },
  { key: "recite", label: "Reciting" },
];
const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: space(1.25), gap: space(2) },
  line: { borderTopWidth: 1, borderTopColor: t.colors.rule },
  pane: { borderRadius: 22, paddingHorizontal: space(2), paddingVertical: space(0.75), overflow: "hidden" },
  dot: { width: 9, height: 9, borderRadius: 5 },
}));

export function WeekPage({ width, height }: { width: number; height: number }) {
  const s = useStyles();
  const theme = useTheme();
  const log = usePrefs((st) => st.readLog) ?? NO_LOG;
  const spent = useTimeSpent((st) => st.days);
  const since = useTimeSpent((st) => st.since);
  const events = useQuranStatus((st) => st.events);
  const maps = useStatusMaps();
  const revisions = useRevision((st) => st.log);
  const today = localToday();
  const week = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 6);
    return weekOf({ log, spent, events, maps, revisions, today, since: start.getTime() });
  }, [log, spent, events, maps, revisions, today]);
  const [picked, setPicked] = useState<string | null>(null);
  const day = week.days.find((d) => d.day === picked) ?? null;

  /* Until there is a minute of time, the bars are the ayahs read. */
  const timed = week.seconds >= 60;
  const size = (d: WeekDay) => (timed ? secondsOf(d) : d.ayahs);
  const most = Math.max(1, ...week.days.map(size));
  const colour: Record<SpentOn, string> = { read: theme.colors.lapis, listen: withAlpha(theme.colors.lapis, 0.55), recite: theme.colors.saffron };

  const at = day ?? { ayahs: week.ayahs, read: 0, listen: 0, recite: 0, ...Object.fromEntries(KINDS.map(({ key }) => [key, week.days.reduce((n, d) => n + d[key], 0)])) };
  const name = day ? (day.day === today ? "Today" : NAMES[weekday(day.day)]) : "With the Quran this week";
  /* The room left for the bars, measured; a fair guess until then. */
  const [room, setRoom] = useState(Math.max(60, height - 470));
  const chart = Math.max(40, Math.min(220, room - 24));
  const inside = width - space(4);
  const runs = useMemo(() => runsOf(week.places, TOTAL_AYAHS), [week.places]);
  const gap = week.ayahs - week.before;

  const rows: [string, string][] = [
    ["Ayahs read", `${week.ayahs.toLocaleString("en-US")}${week.before > 0 && gap !== 0 ? `, ${Math.abs(gap)} ${gap > 0 ? "more" : "fewer"} than last week` : ""}`],
    ["Days in a row", `${week.streak}`],
    ["New to memory", many(week.memorized, "ayah")],
    ["Revised by reciting", many(week.revised, "passage")],
  ];

  return (
    <FitScroll style={{ width, height }} contentContainerStyle={{ minHeight: height, gap: space(2), paddingBottom: space(1) }}>
      <View style={{ alignItems: "center", gap: 2 }}>
        <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 38, lineHeight: 46 }}>
          {timed ? spell(secondsOf(at)) : many(at.ayahs, "ayah")}
        </Text>
        <Text bare variant="label" color="inkSoft">
          {timed && day ? `${name}, ${many(day.ayahs, "ayah")} read` : name}
        </Text>
      </View>

      <View style={{ flexGrow: 1, flexShrink: 0, flexBasis: 0, minHeight: BARS_LEAST, flexDirection: "row", alignItems: "flex-end", gap: space(1) }} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
        {week.days.map((d) => {
          const on = picked === d.day;
          const tall = (size(d) / most) * chart;
          return (
            <Pressable
              key={d.day}
              accessibilityRole="button"
              accessibilityLabel={`${NAMES[weekday(d.day)]}, ${timed ? spell(secondsOf(d)) : many(d.ayahs, "ayah")}`}
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptics.select();
                setPicked(on ? null : d.day);
              }}
              style={{ flex: 1, alignItems: "center", gap: 6, opacity: picked && !on ? 0.4 : 1 }}
            >
              <View style={{ height: chart, justifyContent: "flex-end", alignSelf: "stretch", alignItems: "center" }}>
                {size(d) === 0 ? (
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.rule }} />
                ) : (
                  <View style={{ width: 22, height: Math.max(10, tall), borderRadius: 11, overflow: "hidden", justifyContent: "flex-end", backgroundColor: timed ? undefined : colour.read }}>
                    {timed ? [...KINDS].reverse().map(({ key }) => (d[key] > 0 ? <View key={key} style={{ flexGrow: d[key], flexBasis: 0, backgroundColor: colour[key] }} /> : null)) : null}
                  </View>
                )}
              </View>
              <Text bare variant="label" color={d.day === today ? "ink" : "inkFaint"}>
                {"SMTWTFS"[weekday(d.day)]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {KINDS.map(({ key, label }) => (
          <View key={key} style={{ flex: 1, alignItems: "center", gap: 3 }}>
            <Text style={{ fontSize: 17, lineHeight: 23 }}>{spell(at[key])}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={[s.dot, { backgroundColor: colour[key] }]} />
              <Text bare variant="label" color="inkSoft">
                {label}
              </Text>
            </View>
          </View>
        ))}
      </View>
      {since === null || week.days[0].day < since ? (
        <Text bare variant="label" color="inkFaint" style={{ textAlign: "center", marginTop: -space(1) }}>
          {since === null || since === today ? "Time is counted from today" : `Time is counted from ${NAMES[weekday(since)]}`}
        </Text>
      ) : null}

      <GlassCard dark={theme.dark} fill={theme.colors.surface} edge={theme.colors.rule} style={s.pane}>
        {week.mostly ? (
          <View style={{ gap: space(1), paddingVertical: space(1.25) }} accessible accessibilityLabel={`Where you read: mostly ${SURAHS[week.mostly.surah - 1].en}`}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text variant="label" color="inkSoft">
                Where you read
              </Text>
              <Text variant="label" color="inkSoft">{`Mostly ${SURAHS[week.mostly.surah - 1].en}`}</Text>
            </View>
            {/* The whole Quran, from Al-Faatiha on the right to An-Naas on the left, as a mushaf runs. */}
            <Svg width={inside} height={14}>
              <Rect x={0} y={4} width={inside} height={6} rx={3} fill={theme.colors.rule} />
              {runs.map((r) => {
                const w = Math.max(4, (r.to - r.from) * inside);
                return <Rect key={r.from} x={Math.max(0, Math.min(inside - w, inside * (1 - r.to)))} y={0} width={w} height={14} rx={2} fill={theme.colors.lapis} />;
              })}
            </Svg>
          </View>
        ) : null}
        {rows.map(([label, value], i) => (
          <View key={label} style={[s.row, i > 0 || week.mostly ? s.line : null]}>
            <Text>{label}</Text>
            <Text style={{ flexShrink: 1, textAlign: "right" }}>{value}</Text>
          </View>
        ))}
      </GlassCard>
    </FitScroll>
  );
}
