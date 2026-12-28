import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { Arabic } from "@/components/Arabic";
import { BackBar } from "@/components/BackBar";
import { Glass, GlassButton } from "@/components/Glass";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { WordParts } from "@/components/WordPieces";
import { bootOnce } from "@/data/boot";
import { db } from "@/data/client";
import { TEST_ROUND, nextStageToTest, passWord, refreshWordsKnown, testRounds, wordsProgress, type TestAnswer, type WordQuestion } from "@/data/words";
import { WORDS_ATTRIBUTION, lemmaForCard, type WordsStage } from "@/data/wordsContent";
import { haptics } from "@/lib/haptics";
import { useSession } from "@/state/session";
import { RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Testing out of a stage of Quranic Words (testRounds in src/data/words.ts for
  what counts). A round asks the meaning of each word, then the Arabic for the
  ones that were right. It moves on by itself: a word known is one tap. There
  is no pass or fail and nothing is said about a miss; that word is simply one
  still to learn. A word is saved the moment it is right both ways, so leaving
  early keeps what was done.
*/

/* Long enough to see which was right, short enough to keep pace. */
const SHOW_MS = 450;
const SHOW_MISS_MS = 1100;
const TOO_SOON_MS = 250;

type Ask = { q: WordQuestion; way: "meaning" | "arabic" };

const useStyles = makeStyles((t) => ({
  body: { flexGrow: 1, alignItems: "center", gap: space(2), paddingVertical: space(2) },
  middle: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: space(2), paddingVertical: space(2) },
  center: { textAlign: "center" },
  face: { fontFamily: FONTS.quran },
  options: { width: "100%", gap: space(1) },
  option: { minHeight: 54, borderRadius: RADIUS.field, alignItems: "center", justifyContent: "center", paddingHorizontal: space(2), paddingVertical: space(1), overflow: "hidden" },
  track: { height: 4, borderRadius: 2, backgroundColor: t.colors.surfaceSunk, overflow: "hidden" },
  fill: { height: 4, borderRadius: 2, backgroundColor: t.colors.lapis },
  foot: { gap: space(1), paddingBottom: space(1) },
}));

const mixed = <T,>(xs: readonly T[]) => [...xs].sort(() => Math.random() - 0.5);

export function WordsTest({ stage }: { stage: WordsStage }) {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const profileId = useSession((st) => st.activeProfileId);
  const [boot] = useState(bootOnce);
  /* Drawn once, so a word saved along the way does not redraw the test. */
  const [rounds] = useState(() => (profileId === null ? [] : testRounds(db, profileId, stage.stage)));
  const total = rounds.reduce((n, r) => n + r.length, 0);

  const [begun, setBegun] = useState(false);
  const [round, setRound] = useState(0);
  const [asks, setAsks] = useState<Ask[]>(() => mixed(rounds[0] ?? []).map((q) => ({ q, way: "meaning" })));
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [knew, setKnew] = useState(0);
  /* Questions behind you, of two a word; a miss on the meaning takes its second with it. */
  const [gone, setGone] = useState(0);
  /* The first right answer of each word, kept until its second. */
  const first = useRef(new Map<number, TestAnswer>());
  const shownAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (profileId !== null) refreshWordsKnown(db, profileId);
    },
    [profileId],
  );

  if (profileId === null) return null;
  const ask = round < rounds.length ? asks[at] : undefined;

  const move = () => {
    timer.current = null;
    setChosen(null);
    shownAt.current = Date.now();
    if (at + 1 < asks.length) return setAt(at + 1);
    /* The meanings are done: now the Arabic, for the ones that were right, its choices in a new order so where the answer sat is no help. */
    const right = asks[at].way === "meaning" ? asks.filter((a) => first.current.has(a.q.cardId)) : [];
    setAt(0);
    if (right.length > 0) return setAsks(mixed(right).map(({ q }) => ({ q: { ...q, options: mixed(q.options) }, way: "arabic" })));
    setAsks(mixed(rounds[round + 1] ?? []).map((q) => ({ q, way: "meaning" })));
    setRound(round + 1);
  };

  /* null: "I don't know". */
  const answer = (id: number | null) => {
    if (!ask || chosen !== null || timer.current) return;
    const now = Date.now();
    /* The second half of a double tap would answer the next question unread. */
    if (now - shownAt.current < TOO_SOON_MS) return;
    haptics.select();
    const { q, way } = ask;
    const right = id === q.cardId;
    const given: TestAnswer = { at: new Date(now), ms: now - shownAt.current };
    if (right && way === "meaning") first.current.set(q.cardId, given);
    else if (right) {
      if (boot.ok) passWord(db, profileId, boot.deviceId, q.cardId, [first.current.get(q.cardId)!, given]);
      setKnew((n) => n + 1);
    }
    setGone((n) => n + (way === "meaning" && !right ? 2 : 1));
    if (id === null) return move();
    setChosen(id);
    timer.current = setTimeout(move, right ? SHOW_MS : SHOW_MISS_MS);
  };

  if (!begun && total > 0)
    return (
      <Screen>
        <BackBar fallback="/today" />
        <ScrollView contentContainerStyle={s.middle} showsVerticalScrollIndicator={false}>
          <Text variant="eyebrow" color="inkSoft">
            Test out
          </Text>
          <Text variant="pageTitle" style={s.center}>
            {stage.titleEn}
          </Text>
          <Text color="inkSoft" style={s.center}>
            {total === 1
              ? "One word, asked both ways. If you know it, it counts, and you skip its lesson."
              : `${total} words, each asked both ways. The ones you know count, and you skip their lessons. The rest stay here to learn.`}
          </Text>
          {total > TEST_ROUND ? (
            <Text color="inkSoft" style={s.center}>
              Leave whenever you like. What you got right is kept.
            </Text>
          ) : null}
          <WordParts stage={stage.stage} />
        </ScrollView>
        <View style={s.foot}>
          <GlassButton
            primary
            label="Start the test"
            onPress={() => {
              shownAt.current = Date.now();
              setBegun(true);
            }}
          />
          <Text variant="label" color="inkFaint" style={s.center}>
            {WORDS_ATTRIBUTION}
          </Text>
        </View>
      </Screen>
    );

  if (!ask) {
    const next = nextStageToTest(wordsProgress(db, profileId).stages, stage.stage);
    const rest = total - knew;
    return (
      <Screen>
        <BackBar fallback="/today" />
        <View style={s.middle}>
          <Text variant="eyebrow" color="inkSoft">
            {stage.titleEn}
          </Text>
          <Text variant="pageTitle" style={s.center}>
            {total === 0 ? "Every word here is known" : `You know ${knew} of these ${total}`}
          </Text>
          {total > 0 ? (
            <Text color="inkSoft" style={s.center}>
              {[
                knew > 0 ? "The ones you know come back now and then for review." : null,
                rest > 0 ? `${rest === 1 ? "The other one is" : knew > 0 ? `The other ${rest} are` : "They are all"} here for you to learn.` : null,
              ]
                .filter(Boolean)
                .join(" ")}
            </Text>
          ) : null}
        </View>
        <View style={s.foot}>
          {next ? <GlassButton primary label={`Test out of ${next.titleEn}`} onPress={() => router.replace(`/words?test=${next.stage}`)} /> : null}
          {rest > 0 ? <GlassButton primary={!next} label={rest === 1 ? "Learn the other one" : knew > 0 ? "Learn the others" : "Learn them"} onPress={() => router.replace(`/words?mode=more&stage=${stage.stage}`)} /> : null}
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ alignSelf: "center", paddingVertical: space(1) }}>
            <Text color="lapis">Back to Learn</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const { q, way } = ask;
  return (
    <Screen>
      <BackBar label="Leave" fallback="/today" />
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total * 2, now: gone }} style={s.track}>
        <View style={[s.fill, { width: `${(100 * gone) / (total * 2)}%` }]} />
      </View>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <Text variant="eyebrow" color="inkSoft">
          {way === "meaning" ? "What does this mean?" : "Which is the Arabic for"}
        </Text>
        {way === "meaning" ? (
          <Arabic variant="card" style={s.face}>
            {q.lemma.face}
          </Arabic>
        ) : (
          <Text variant="pageTitle" style={s.center}>
            {q.english.trim()}
          </Text>
        )}
        <View style={s.options}>
          {q.options.map((o) => {
            const face = lemmaForCard(o.cardId)?.face ?? "";
            const tint = chosen === null ? undefined : o.cardId === q.cardId ? theme.colors.verdigris : o.cardId === chosen ? theme.colors.clay : undefined;
            return (
              <Pressable key={o.cardId} accessibilityRole="button" accessibilityLabel={way === "meaning" ? o.english.trim() : face} onPress={() => answer(o.cardId)}>
                <Glass interactive={chosen === null} tint={tint} style={s.option}>
                  {way === "meaning" ? (
                    <Text color={tint ? "paper" : "ink"} style={s.center}>
                      {o.english.trim()}
                    </Text>
                  ) : (
                    <Arabic variant="inline" color={tint ? "paper" : "ink"} style={[s.face, { fontSize: 26, lineHeight: 48 }]}>
                      {face}
                    </Arabic>
                  )}
                </Glass>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={s.foot}>
        <GlassButton label="I don't know" onPress={() => answer(null)} />
        <Text variant="label" color="inkFaint" style={s.center}>
          {WORDS_ATTRIBUTION}
        </Text>
      </View>
    </Screen>
  );
}
