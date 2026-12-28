import { eq } from "drizzle-orm";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Arabic } from "@/components/Arabic";
import { BarakahRing } from "@/components/BarakahRing";
import { Breath } from "@/components/Breath";
import { FitScroll } from "@/components/FitScroll";
import { Glass, GlassButton } from "@/components/Glass";
import { Screen } from "@/components/Screen";
import { SurahWordsSheet } from "@/components/SurahWordsSheet";
import { TestOutIntro } from "@/components/TestOutIntro";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { spot } from "@/lib/guide";
import { db } from "@/data/client";
import { highestBookLesson } from "@/data/drills";
import { countDue, countNewAvailable } from "@/data/queue";
import { lessons } from "@/data/schema";
import { getSettingsFor } from "@/data/settings";
import {
  NEW_PER_DAY,
  memorizedCoverage,
  refreshWordsKnown,
  wordsProgress,
  type WordsStageView,
} from "@/data/words";
import { WORDS_MAP_ATTRIBUTION, wordsMapTotal } from "@/data/wordsMap";
import { bookOf, lessonLabel, newWordsFloor } from "@/engine/books";
import { dateLine } from "@/lib/time";
import { countRange } from "@/quran/status";
import { SURAHS } from "@/quran/tanzil";
import { useStatusMaps } from "@/state/quranStatus";
import { useSession } from "@/state/session";
import { TICK, space } from "@/theme/layout";
import { textStyles } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Learn opens on a calm overview (the owner's call): one ring, what Learn is
  in a few plain sentences, and two ways in. "Begin" opens the Quranic Words
  path; "Arabic Course" opens the course with every control it had. A glass
  Back pill in the top bar returns to the overview.

  Earlier note, still true of the parts: Quranic Words first, the Arabic
  Course as "Go deeper" (spec section 3).

  The same page as before in its parts: the breathing light, the shared top
  bar, glass buttons, the two-by-two glass tiles and the glass pills. What
  changed is the order. The words track leads with its coverage line, its one
  Start and its path of stages; the course keeps every control it had, under
  it, now that the page scrolls.

  The coverage line says "words you know make up", never "understand": 80% of
  the words is not 80% comprehension (spec section 1).
*/

const useStyles = makeStyles((t) => ({
  /* Clear of the tab bar, which floats over the page on an iPhone (a user, 28 Dec: the last stage could not be scrolled into view). On Android the bar has its own room. */
  scroll: { paddingBottom: Platform.OS === "android" ? space(3) : space(14), gap: space(3) },
  center: { textAlign: "center" },

  meter: { alignItems: "center", gap: space(1), paddingTop: space(2) },
  track: {
    width: "100%",
    height: 8,
    borderRadius: 999,
    backgroundColor: t.colors.surfaceSunk,
    overflow: "hidden",
  },
  fill: { height: 8, borderRadius: 999, backgroundColor: t.colors.lapis },
  markRow: { width: "100%", height: 14 },
  mark: {
    position: "absolute",
    top: 0,
    width: 1,
    height: 8,
    backgroundColor: t.colors.inkSoft,
  },
  lines: { alignItems: "center", gap: space(0.5) },

  path: { gap: space(1) },
  stage: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(1.5),
    paddingVertical: space(1.25),
    paddingHorizontal: space(2),
    borderRadius: 20,
    overflow: "hidden",
  },
  home: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space(2.5),
    paddingBottom: space(12),
  },
  ringBox: { alignItems: "center", justifyContent: "center" },
  ringText: { position: "absolute", alignItems: "center" },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingVertical: space(0.875),
    paddingHorizontal: space(1.5),
    overflow: "hidden",
  },
  stageText: { flex: 1, gap: space(0.25), alignItems: "center" },

  deeper: { alignItems: "center", gap: space(2), paddingTop: space(2) },
  lesson: { alignItems: "center", gap: space(0.5) },
  count: { alignItems: "center", gap: space(0.5) },
  numeral: { ...textStyles.numeral, color: t.colors.ink },
  buttons: { width: "100%", gap: space(1) },

  grid: { flexDirection: "row", flexWrap: "wrap", width: "100%" },
  gridItem: { width: "50%", alignItems: "center", padding: space(0.625) },
  tile: {
    height: 56,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  pill: {
    borderRadius: 999,
    paddingVertical: space(1),
    paddingHorizontal: space(2.5),
    overflow: "hidden",
  },
  foot: { alignItems: "center", gap: space(2.5), width: "100%" },
  ticks: { flexDirection: "row", justifyContent: "center", gap: TICK.gap },
  tick: { width: TICK.width, height: TICK.height, borderRadius: 999 },
  footLinks: { flexDirection: "row", justifyContent: "center", gap: space(3) },
}));

/* The quiet line under a stage: a fact, never praise. */
function stageLine(st: WordsStageView, current: boolean): string {
  if (st.items > 0 && st.learned >= st.items)
    return "Every word known";
  if (current || st.introduced > 0)
    return `${st.learned} of ${st.items} words known`;
  return `${st.items} words`;
}

export default function Today() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const profileId = useSession((st) => st.activeProfileId);
  const maps = useStatusMaps();
  const [howOpen, setHowOpen] = useState(false);
  const [mode, setMode] = useState<"home" | "words" | "course">("home");

  const [tick, setTick] = useState(0);
  const bump = useCallback(() => {
    setTick((n) => n + 1);
    /* Read and the Map underline and light what is known: keep them current. */
    if (profileId !== null) refreshWordsKnown(db, profileId);
  }, [profileId]);
  useFocusEffect(bump);

  /* Learn from a surah: the sheet, and the surah to open once it has gone. */
  const [surahOpen, setSurahOpen] = useState(false);
  const pendingSurah = useRef<number | null>(null);
  const afterSurahSheet = () => {
    const n = pendingSurah.current;
    pendingSurah.current = null;
    if (n !== null) router.push(`/words?surah=${n}`);
  };

  const view = useMemo(() => {
    if (profileId === null) return null;
    const config = getSettingsFor(db, profileId);
    /* The book's own due count: trainer and words dues are never drawn by
       its review, so they must not swell this number. */
    const due = countDue(db, profileId, new Date(), "book");
    /* New words start from the book the learner chose in Settings. */
    const newAvailable = countNewAvailable(
      db,
      profileId,
      config.currentLesson,
      newWordsFloor(config.currentBook ?? 1, config.currentLesson),
    );
    const newToday = Math.min(newAvailable, config.newPerDay);
    const lesson = db
      .select()
      .from(lessons)
      .where(eq(lessons.number, config.currentLesson))
      .get();
    const words = wordsProgress(db, profileId);
    /* The highest book lesson on the phone: a second book names itself in
       the labels below once its lessons are here. */
    const highest = highestBookLesson(db);
    return { config, due, newToday, lesson, words, highest };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, tick]);

  /* Whole surahs marked memorized on the Map. */
  const memorized = useMemo(() => {
    return SURAHS.filter(
      (m) => countRange(maps.memorized, m.start, m.start + m.ayahs) === m.ayahs,
    ).map((m) => m.n);
  }, [maps]);

  if (!view) return null;
  const { config, due, newToday, lesson, words, highest } = view;
  /* Where the current lesson sits in its book, and what to call it. */
  const place = bookOf(config.currentLesson);
  const lessonName = lessonLabel(config.currentLesson, highest);
  const now = new Date();
  const clear = due === 0 && newToday === 0;

  const memorizedShare =
    words.ready && memorized.length > 0
      ? memorizedCoverage(words, memorized)
      : null;
  const currentStage = words.stages.findIndex((st) => st.learned < st.items);

  return (
    <Screen tab>
      <Breath words="page" />
      <TopBar
        title={
          mode === "words"
            ? "Quranic Words"
            : mode === "course"
              ? "Arabic Course"
              : "Learn"
        }
        subtitle={dateLine(now, config.timezone)}
        /* The guide shows the overview, so its "?" lives there. */
        guide={mode === "home" ? "learn" : undefined}
        left={
          mode === "home" ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to Learn"
              onPress={() => setMode("home")}
            >
              <Glass interactive style={s.back}>
                <Text variant="label">Back</Text>
              </Glass>
            </Pressable>
          )
        }
      />

      {mode === "home" ? (
        /* The page stays still when it fits; it moves only if a small screen, or larger text, cannot hold it (measured, src/components/FitScroll.tsx). */
        <FitScroll contentContainerStyle={s.home}>
          <View ref={spot("learn.ring")} collapsable={false} style={s.ringBox}>
            <BarakahRing
              fills={[words.ready ? Math.min(1, words.percent / 100) : 0]}
              size={156}
              stroke={9}
            />
            <View style={s.ringText}>
              <Text
                style={s.numeral}
              >{`${words.ready ? words.percent : 0}%`}</Text>
              <Text bare variant="label" color="inkSoft">
                of words known
              </Text>
            </View>
          </View>
          <View style={s.lines}>
            <Text variant="pageTitle" style={s.center}>
              Learn the words of the Quran
            </Text>
            <Text bare
              variant="bodySoft"
              color="inkSoft"
              style={[s.center, { maxWidth: 330 }]}
            >
              {`A few hundred words make up most of what you hear in recitation. Learn them a few a day, starting with Al-Fatiha, and more of every ayah becomes familiar. When you want grammar and full sentences, the Arabic Course goes deeper.`}
            </Text>
          </View>
          <View style={s.buttons}>
            <GlassButton
              ref={spot("learn.begin")}
              primary
              label={
                words.ready && words.stages.some((st) => st.introduced > 0)
                  ? "Continue"
                  : "Begin"
              }
              onPress={() => setMode("words")}
            />
            <GlassButton
              ref={spot("learn.course")}
              label="Arabic Course"
              onPress={() => setMode("course")}
            />
          </View>
          <View style={s.footLinks}>
            {(
              [
                ["Stats", "/stats"],
                ["Settings", "/settings/learning"],
              ] as const
            ).map(([label, href]) => (
              <Pressable
                key={href}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => router.push(href)}
              >
                <Glass interactive style={s.pill}>
                  <Text variant="label">{label}</Text>
                </Glass>
              </Pressable>
            ))}
          </View>
        </FitScroll>
      ) : null}

      {mode === "words" ? (
        /* The page stays still when it fits; it moves only if a small screen, or larger text, cannot hold it (measured, src/components/FitScroll.tsx). */
        <FitScroll contentContainerStyle={s.scroll}>
          {words.ready ? (
            <>
              {/* The coverage meter. Tap for how it is counted. */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="How this is counted"
                onPress={() => setHowOpen((o) => !o)}
                style={s.meter}
              >
                <Text variant="pageTitle" style={s.center}>
                  {`Words you know make up ${words.percent}% of the words in the Quran`}
                </Text>
                <View style={s.track}>
                  <View
                    style={[
                      s.fill,
                      { width: `${Math.min(100, words.percent)}%` },
                    ]}
                  />
                </View>
                {/* A calm marker at 80%, the figure the path is built to reach. */}
                <View style={s.markRow}>
                  <View style={[s.mark, { left: "80%" }]} />
                </View>
                {howOpen ? (
                  <Text bare variant="bodySoft" color="inkSoft" style={s.center}>
                    {`A word counts once you have chosen its meaning correctly twice, and only when every part joined to it, such as wa-, bi- or al-, has been taught too. Every one of the Quran's ${wordsMapTotal().toLocaleString("en-US")} words is checked this way, and the figure is the share you know. The mark is at 80%. Knowing most of the words is a step toward following an ayah, not the same as understanding it. ${WORDS_MAP_ATTRIBUTION}.`}
                  </Text>
                ) : (
                  <Text bare variant="label" color="inkFaint">
                    How this is counted
                  </Text>
                )}
              </Pressable>

              <View style={s.lines}>
                <Text bare color="inkSoft" style={s.center}>
                  {`Ayahs you can mostly follow: ${words.followable.toLocaleString("en-US")}`}
                </Text>
                {memorizedShare !== null ? (
                  <Text bare color="inkSoft" style={s.center}>
                    {`Your memorized surahs: ${Math.floor(100 * memorizedShare + 1e-9)}% of words known`}
                  </Text>
                ) : null}
              </View>

              {/* The one Start: reviews first, then new words. */}
              <GlassButton
                primary
                label="Start"
                onPress={() => router.push("/words")}
              />
              <GlassButton
                label="Learn from a surah"
                onPress={() => setSurahOpen(true)}
              />

              <View style={s.path}>
                {/* A stage opens its test: the way through for someone who knows some of it already (a user, 28 Dec). */}
                <Text bare variant="label" color="inkFaint" style={s.center}>
                  Know some already? Tap a stage to test out.
                </Text>
                {words.stages.map((st, i) => (
                  <Pressable
                    key={st.stage}
                    accessibilityRole="button"
                    accessibilityLabel={`${st.titleEn}, ${stageLine(st, i === currentStage)}`}
                    accessibilityHint={st.learned < st.items ? "Tests you on the words you do not know yet" : undefined}
                    disabled={st.learned >= st.items}
                    onPress={() => router.push(`/words?test=${st.stage}`)}
                  >
                    <Glass interactive={st.learned < st.items} style={s.stage}>
                      <BarakahRing
                        fills={[st.items ? st.learned / st.items : 0]}
                        size={36}
                        stroke={4}
                      />
                      <View style={s.stageText}>
                        <Text
                          color={
                            i <= currentStage || currentStage === -1
                              ? "ink"
                              : "inkSoft"
                          }
                          style={s.center}
                        >
                          {st.titleEn}
                        </Text>
                        <Text variant="label" color="inkFaint" style={s.center}>
                          {stageLine(st, i === currentStage)}
                        </Text>
                      </View>
                      {/* Balances the ring, so the words sit in the true centre. */}
                      <View style={{ width: 36, alignItems: "flex-end" }}>
                        {st.learned < st.items ? (
                          <Svg width={14} height={14} viewBox="0 0 24 24">
                            <Path d="M9 6l6 6-6 6" stroke={theme.colors.inkFaint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                          </Svg>
                        ) : null}
                      </View>
                    </Glass>
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <Text bare color="inkSoft" style={[s.center, { paddingTop: space(4) }]}>
              The words are being set up. Try again in a moment.
            </Text>
          )}
        </FitScroll>
      ) : null}

      {mode === "course" ? (
        /* The page stays still when it fits; it moves only if a small screen, or larger text, cannot hold it (measured, src/components/FitScroll.tsx). */
        <FitScroll contentContainerStyle={s.scroll}>
          {/* The Arabic Course, every control it had. */}
          <View style={s.deeper}>
            <View style={s.lesson}>
              <Text bare style={s.center} color="inkSoft">
                Grammar and full sentences
              </Text>
            </View>

            {lesson ? (
              <View style={s.lesson}>
                <Arabic variant="title" showHarakat={config.showHarakat}>
                  {lesson.titleAr}
                </Arabic>
                <Text bare variant="eyebrow" color="inkSoft">
                  {lessonName}
                </Text>
              </View>
            ) : null}

            <View style={s.count}>
              <Text style={s.numeral}>{String(due + newToday)}</Text>
              <Text bare variant="eyebrow" color="inkSoft">
                {due + newToday === 1 ? "word today" : "words today"}
              </Text>
              {due + newToday > 0 ? (
                <Text bare color="inkSoft">
                  {[
                    newToday > 0 ? `${newToday} new` : null,
                    due > 0 ? `${due} coming back` : null,
                  ]
                    .filter(Boolean)
                    .join("  ·  ")}
                </Text>
              ) : null}
              {clear ? (
                <Text bare variant="bodySoft" color="inkFaint" style={s.center}>
                  {place.book === 1
                    ? `Nothing is waiting. A review now goes back over Lessons 1 to ${config.currentLesson} without moving anything.`
                    : `Nothing is waiting. A review now goes back over everything up to ${lessonName} without moving anything.`}
                </Text>
              ) : null}
            </View>

            <View style={s.buttons}>
              <GlassButton
                label="Start review"
                onPress={() => router.push("/review")}
              />
              <GlassButton
                label={`Study ${lessonName}`}
                onPress={() => router.push(`/lessons/${config.currentLesson}`)}
              />
            </View>

            <View style={s.grid}>
              {(
                [
                  ["Speed drill", "/speed"],
                  ["Flashcards", "/cards"],
                  ["Case drill", "/cases"],
                  ["Numbers", "/numbers"],
                ] as const
              ).map(([label, href]) => (
                <View key={href} style={s.gridItem}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => router.push(href)}
                    style={{ width: "100%" }}
                  >
                    <Glass interactive style={s.tile}>
                      <Text>{label}</Text>
                    </Glass>
                  </Pressable>
                </View>
              ))}
            </View>

            <View style={s.foot}>
              <View style={s.ticks}>
                {/* One tick per lesson of the current book, lit up to where the learner is in it. */}
                {Array.from({ length: place.count }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      s.tick,
                      {
                        backgroundColor:
                          i < place.lesson
                            ? theme.colors.lapis
                            : theme.colors.rule,
                      },
                    ]}
                  />
                ))}
              </View>

              <View style={s.footLinks}>
                {(
                  [
                    ["Stats", "/stats"],
                    ["Settings", "/settings/learning"],
                  ] as const
                ).map(([label, href]) => (
                  <Pressable
                    key={href}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => router.push(href)}
                  >
                    <Glass interactive style={s.pill}>
                      <Text variant="label">{label}</Text>
                    </Glass>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        </FitScroll>
      ) : null}

      <TestOutIntro onShow={() => setMode("words")} />
      <SurahWordsSheet
        visible={surahOpen}
        onClose={() => setSurahOpen(false)}
        onDismiss={afterSurahSheet}
        knownIds={words.known}
        introducedIds={words.introduced}
        perSession={NEW_PER_DAY}
        onStart={(n) => {
          pendingSurah.current = n;
          setSurahOpen(false);
          /* onDismiss is the right moment; this covers it never firing. */
          setTimeout(afterSurahSheet, 650);
        }}
      />
    </Screen>
  );
}
