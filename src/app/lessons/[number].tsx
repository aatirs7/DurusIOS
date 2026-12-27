import { eq } from "drizzle-orm";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { Arabic } from "@/components/Arabic";
import { BackBar } from "@/components/BackBar";
import { Button } from "@/components/Button";
import { RichText } from "@/components/RichText";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { db } from "@/data/client";
import { getDeck, highestBookLesson } from "@/data/drills";
import { lessons } from "@/data/schema";
import { getSettingsFor } from "@/data/settings";
import { MATURITY_TOKEN, maturityOf } from "@/engine/constants";
import { lessonNoteFor, type LessonPoint } from "@/engine/lessonNotes";
import { lessonPages } from "@/engine/lessonPages";
import { transliterate } from "@/engine/transliterate";
import { useSession } from "@/state/session";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  A lesson, as something you read through rather than scroll past.

  It used to be one page: a title, the book's grammar note as a wall of prose,
  and the word list under it. Everything was there and nothing was taught -
  reading it meant holding the whole lesson in your head at once, in a
  vocabulary of grammatical terms that the lesson itself is supposed to be
  introducing.

  So it is paged. The first page says what the lesson is: which book and
  lesson, what it teaches, how many words it has. Then one idea per screen, in
  plain English first, then the book's own note, then the words. The book's
  note is never replaced or reworded: it is accurate and terse and it is what
  a teacher will refer to - it is simply no longer the first thing anyone
  meets. A later book has no plain English notes yet, so there the book's note
  is the explanation: its first sentence is the topic on the first page and
  the rest follows, a few whole sentences to a page (engine/lessonPages).

  Every Arabic word in the prose can be tapped for how it is said. See
  components/RichText: a sentence about ال is no use to somebody who cannot yet
  sound out ال.
*/

/* A topic longer than this is a sentence to read, not a heading. */
const TOPIC_HEADING = 90;

type Step =
  | { kind: "intro" }
  | { kind: "point"; point: LessonPoint }
  | { kind: "book"; text: string }
  | { kind: "words" };

const useStyles = makeStyles((t) => ({
  head: { alignItems: "center", paddingBottom: space(2) },

  /* The first page: everything centred, as one composed block in the middle
     of the screen. */
  intro: { flexGrow: 1, justifyContent: "center", alignItems: "center", gap: space(1.5), paddingVertical: space(2) },
  introLabel: { textAlign: "center" },

  /* One idea, vertically centred, with room to breathe. Deliberately not a
     card: a lesson is a page being read, not a tile being browsed. */
  stage: { flex: 1, justifyContent: "center", gap: space(2.5) },
  pointTitle: { fontSize: 24, lineHeight: 32, textAlign: "left" },

  example: {
    borderWidth: 1,
    borderColor: t.colors.rule,
    borderRadius: RADIUS.card,
    backgroundColor: t.colors.surface,
    paddingVertical: space(2.5),
    paddingHorizontal: space(2),
    alignItems: "center",
    gap: space(0.75),
  },
  gloss: { textAlign: "center" },

  bookNote: {
    borderLeftWidth: 2,
    borderLeftColor: t.colors.rule,
    paddingLeft: space(2),
    gap: space(1),
  },

  pager: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dots: { flexDirection: "row", gap: space(0.75), flex: 1, justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 999, backgroundColor: t.colors.rule },
  dotOn: { backgroundColor: t.colors.lapis },
  end: { minWidth: 64 },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(1.5),
    paddingVertical: space(1.5),
    borderBottomWidth: 1,
    borderBottomColor: t.colors.rule,
  },
  dotMaturity: { width: 6, height: 6, borderRadius: 999 },
  english: { flex: 1 },
  actions: { gap: space(1), paddingBottom: space(1) },
}));

export default function LessonDetail() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ number?: string }>();
  const profileId = useSession((st) => st.activeProfileId);

  const lessonNumber = Number(params.number);
  const [at, setAt] = useState(0);
  const [revealed, setRevealed] = useState<number | null>(null);

  const view = useMemo(() => {
    if (profileId === null || !Number.isInteger(lessonNumber)) return null;
    const config = getSettingsFor(db, profileId);
    const lesson = db.select().from(lessons).where(eq(lessons.number, lessonNumber)).get();
    if (!lesson) return null;

    /* Undefined for a lesson nobody has written a plain English note for
       yet, which is every lesson of a later book for now. */
    const note = lessonNoteFor(lessonNumber);
    const cards = getDeck(db, profileId, lessonNumber);
    const pages = lessonPages({
      number: lessonNumber,
      grammarNote: lesson.grammarNote,
      cards: cards.length,
      highest: highestBookLesson(db),
    });

    const reading: Step[] = [
      { kind: "intro" },
      ...(note ? note.points.map((point): Step => ({ kind: "point", point })) : []),
      ...pages.pages.map((text): Step => ({ kind: "book", text })),
    ];
    /*
      A revision lesson has no cards: it is read, not drilled, so it gets no
      words page (an empty list under "0 words") and no drill button. Its
      first page says so.
    */
    const steps: Step[] = cards.length > 0 ? [...reading, { kind: "words" }] : reading;

    return {
      config,
      lesson,
      pages,
      steps,
      cards,
      /* Lessons past the current one are readable but not drillable, the same
         rule the lessons list follows. */
      open: lessonNumber <= config.currentLesson,
    };
  }, [profileId, lessonNumber]);

  if (!view) {
    return (
      <Screen>
        <BackBar fallback="/lessons" />
        <Text variant="pageTitle">No such lesson.</Text>
        <Button
          label="All lessons"
          variant="quiet"
          style={{ marginTop: space(3) }}
          onPress={() => router.replace("/lessons")}
        />
      </Screen>
    );
  }

  const { lesson, cards, open, config, pages, steps } = view;
  const index = Math.min(at, steps.length - 1);
  const step = steps[index];
  const last = index === steps.length - 1;

  return (
    <Screen>
      <BackBar fallback="/lessons" />

      {/*
        Past the first page, a small heading: the Arabic title and which
        lesson this is. The first page carries both itself. The stored English
        title ("Lesson one") is not shown: it is the same in every book, so it
        said nothing about where the reader was.
      */}
      {step.kind !== "intro" ? (
        <Animated.View entering={FadeIn.duration(180)} style={s.head}>
          {/* Arabic and English as separate elements, never one node. */}
          <Arabic variant="title" showHarakat={config.showHarakat}>
            {lesson.titleAr}
          </Arabic>
          <Text variant="eyebrow" color="inkSoft">
            {pages.label}
          </Text>
        </Animated.View>
      ) : null}

      {/* Keyed on the step so each one crossfades in place rather than the
          text swapping under the eye. */}
      <Animated.View
        key={index}
        entering={FadeIn.duration(180)}
        exiting={FadeOut.duration(90)}
        style={{ flex: 1 }}
      >
        {step.kind === "intro" ? (
          <ScrollView contentContainerStyle={s.intro} showsVerticalScrollIndicator={false}>
            <Text variant="eyebrow" color="inkSoft" style={s.introLabel}>
              {pages.label}
            </Text>
            <Arabic variant="title" showHarakat={config.showHarakat}>
              {lesson.titleAr}
            </Arabic>
            {/* The topic can open on an Arabic word, so it is drawn as mixed
                text, not as a plain heading. A long one is set at reading
                size, so it stays a few lines and not a wall of heading. */}
            {pages.topic ? (
              <RichText align="center" size={pages.topic.length > TOPIC_HEADING ? "body" : "title"}>
                {pages.topic}
              </RichText>
            ) : null}
            {pages.aside ? (
              <RichText align="center" soft>
                {pages.aside}
              </RichText>
            ) : null}
          </ScrollView>
        ) : null}

        {step.kind === "point" ? (
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
            <View style={s.stage}>
              <Text variant="pageTitle" style={s.pointTitle}>
                {step.point.title}
              </Text>
              <RichText>{step.point.body}</RichText>

              {step.point.example ? (
                <View style={s.example}>
                  <Arabic variant="title" showHarakat={config.showHarakat}>
                    {step.point.example.arabic}
                  </Arabic>
                  <Text variant="label" color="inkFaint">
                    {transliterate(step.point.example.arabic)}
                  </Text>
                  <Text color="inkSoft" style={s.gloss}>
                    {step.point.example.gloss}
                  </Text>
                </View>
              ) : null}
            </View>
          </ScrollView>
        ) : null}

        {step.kind === "book" ? (
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
            {pages.handMade ? (
              <View style={s.stage}>
                <Text variant="eyebrow" color="inkSoft">
                  From the book
                </Text>
                {/* The book's words, set apart by a rule so they are visibly
                    a quotation rather than more of our own prose. */}
                <View style={s.bookNote}>
                  <RichText>{step.text}</RichText>
                </View>
              </View>
            ) : (
              /* No plain English notes for this lesson, so the book's note is
                 the explanation itself and not a quotation beside one. */
              <View style={s.stage}>
                <RichText>{step.text}</RichText>
              </View>
            )}
          </ScrollView>
        ) : null}

        {step.kind === "words" ? (
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text variant="eyebrow" color="inkSoft" style={{ paddingBottom: space(1) }}>
              {`${cards.length} ${cards.length === 1 ? "word" : "words"}`}
            </Text>

            {cards.map((c) => (
                /* Tap a word for how it is said - the same offer the prose
                   makes, in the one place a reader is most likely to want it. */
                <Pressable
                  key={c.cardId}
                  style={s.row}
                  onPress={() => setRevealed((r) => (r === c.cardId ? null : c.cardId))}
                >
                  <View
                    style={[
                      s.dotMaturity,
                      { backgroundColor: theme.colors[MATURITY_TOKEN[maturityOf(c.intervalDays)]] },
                    ]}
                  />
                  <View style={s.english}>
                    <Text color="inkSoft">{c.english}</Text>
                    {revealed === c.cardId ? (
                      <Text variant="label" color="inkFaint" style={{ fontStyle: "italic" }}>
                        {c.transliteration ?? transliterate(c.arabic)}
                      </Text>
                    ) : null}
                  </View>
                  <Arabic variant="inline" showHarakat={config.showHarakat}>
                    {c.arabic}
                  </Arabic>
                </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </Animated.View>

      <View style={s.actions}>
        {steps.length > 1 ? (
          <View style={s.pager}>
            <View style={s.end}>
              {index > 0 ? (
                <Button label="Back" variant="text" onPress={() => setAt(index - 1)} />
              ) : null}
            </View>

            <View style={s.dots}>
              {steps.map((_, i) => (
                <View key={i} style={[s.dot, i === index && s.dotOn]} />
              ))}
            </View>

            <View style={[s.end, { alignItems: "flex-end" }]}>
              {!last ? (
                <Button label="Next" variant="text" onPress={() => setAt(index + 1)} />
              ) : null}
            </View>
          </View>
        ) : null}

        {last && open && cards.length > 0 ? (
          <Button
            label="Drill this lesson"
            onPress={() => router.push(`/review?lesson=${lesson.number}`)}
          />
        ) : null}
      </View>
    </Screen>
  );
}
