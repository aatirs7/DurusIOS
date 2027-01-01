import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";

import { Arabic } from "@/components/Arabic";
import { BackBar } from "@/components/BackBar";
import { Glass, GlassButton } from "@/components/Glass";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { PROMPTS, buildSession, locate, quizPool, type QuizQuestion } from "@/quiz/ayahQuiz";
import { chapterFromDisk } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { useAyahQuiz } from "@/state/ayahQuiz";
import { usePrefs } from "@/state/prefs";
import { useStatusMaps } from "@/state/quranStatus";
import { RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Test yourself: questions on the ayahs marked memorized and understood
  (src/quiz/ayahQuiz.ts), laid out like the Learn drills. Ten at a time; a
  missed ayah comes back once at the end of the session, and is asked first
  next time. Opened from Progress, or ?surah=67 for one surah.
*/

const useStyles = makeStyles((t) => ({
  body: { flexGrow: 1, alignItems: "center", gap: space(2), paddingVertical: space(2), paddingHorizontal: space(3) },
  center: { textAlign: "center" },
  /* The whole row on Android: as narrow as its words, it cuts the last one off. */
  ayah: { alignSelf: Platform.OS === "android" ? "stretch" : undefined, fontFamily: FONTS.quran, fontSize: 26, lineHeight: 54, color: t.colors.ink, textAlign: "center", writingDirection: "rtl" },
  options: { width: "100%", gap: space(1) },
  option: { minHeight: 54, borderRadius: RADIUS.field, alignItems: "center", justifyContent: "center", paddingHorizontal: space(2), paddingVertical: space(1.25), overflow: "hidden" },
  foot: { gap: space(1), paddingBottom: space(1), paddingHorizontal: space(3) },
  bar: { height: 4, borderRadius: 2, backgroundColor: t.colors.surfaceSunk, overflow: "hidden", alignSelf: "stretch", marginHorizontal: space(3) },
  fill: { height: 4, backgroundColor: t.colors.lapis },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space(1.25), borderTopWidth: 1, borderTopColor: t.colors.rule, alignSelf: "stretch" },
}));

type Step = { q: QuizQuestion; retry: boolean };

export default function Quiz() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const q = useLocalSearchParams<{ surah?: string }>();
  const only = q.surah ? Math.min(114, Math.max(1, Number(q.surah) || 1)) : undefined;
  const { memorized, understood } = useStatusMaps();
  const translationId = usePrefs((st) => st.translationId) ?? 20;
  const history = useAyahQuiz((st) => st.history);
  const record = useAyahQuiz((st) => st.answer);

  const pool = useMemo(() => quizPool(memorized, understood, only), [memorized, understood, only]);

  /* Translations for the surahs in the pool, from the phone where stored. */
  const [english, setEnglish] = useState<Map<number, string> | null>(null);
  useEffect(() => {
    let live = true;
    const surahs = [...new Set(pool.map((g) => locate(g).surah))].slice(0, 30);
    void Promise.all(
      surahs.map((n) =>
        chapterFromDisk(n, translationId, null)
          .then((c) => ({ n, c }))
          .catch(() => null),
      ),
    ).then((got) => {
      const map = new Map<number, string>();
      for (const x of got) {
        if (!x) continue;
        const start = SURAHS[x.n - 1].start;
        x.c.ayahs.forEach((a, i) => {
          const text = (a.translation ?? [])
            .map((p) => ("text" in p ? p.text : ""))
            .join("")
            .replace(/\s+/g, " ")
            .trim();
          if (text) map.set(start + i, text);
        });
      }
      if (live) setEnglish(map);
    });
    return () => {
      live = false;
    };
  }, [pool, translationId]);

  const [steps, setSteps] = useState<Step[] | null>(null);
  useEffect(() => {
    if (!english || steps) return;
    setSteps(buildSession(pool, { text: ayahForDisplay, english: (g) => english.get(g) ?? null }, history).map((x) => ({ q: x, retry: false })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [english, pool]);

  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, asked: 0, missed: [] as number[] });

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/map"));

  if (pool.length === 0) {
    return (
      <Screen>
        <BackBar fallback="/map" />
        <View style={[s.body, { justifyContent: "center" }]}>
          <Text variant="pageTitle" style={s.center}>
            Test yourself
          </Text>
          <Text color="inkSoft" style={s.center}>
            {only
              ? `Mark ayahs of ${SURAHS[only - 1].en} memorized and understood, and you can test yourself on them here.`
              : "Mark ayahs memorized and understood in the reader or on Progress, and you can test yourself on them here."}
          </Text>
        </View>
      </Screen>
    );
  }

  if (!steps) {
    return (
      <Screen>
        <BackBar fallback="/map" />
        <View style={[s.body, { justifyContent: "center" }]}>
          <Text color="inkSoft">Getting your ayahs ready…</Text>
        </View>
      </Screen>
    );
  }

  /* Finished. */
  if (index >= steps.length) {
    const missed = [...new Set(score.missed)];
    return (
      <Screen>
        <BackBar label="Done" fallback="/map" />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
          <Text variant="numeral" style={{ fontSize: 44, lineHeight: 52 }}>{`${score.right}/${score.asked}`}</Text>
          <Text color="inkSoft" style={s.center}>
            {missed.length === 0 ? "Every one right. Well done." : "Worth another look, and they come first next time:"}
          </Text>
          {missed.map((g) => {
            const { surah, number } = locate(g);
            return (
              <Pressable key={g} accessibilityRole="button" onPress={() => router.push(`/surah/${surah}?ayah=${number}`)} style={s.row}>
                <Text>{`${SURAHS[surah - 1].en} ${surah}:${number}`}</Text>
                <Text variant="label" color="lapis">
                  Read
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={s.foot}>
          <GlassButton
            primary
            label="Ten more"
            onPress={() => {
              setSteps(null);
              setIndex(0);
              setChosen(null);
              setScore({ right: 0, asked: 0, missed: [] });
              setEnglish((e) => (e ? new Map(e) : e));
            }}
          />
          <Pressable accessibilityRole="button" onPress={leave} style={{ alignSelf: "center", paddingVertical: space(1) }}>
            <Text color="lapis">Back to Progress</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const { q: step, retry } = steps[index];
  const meta = SURAHS[step.surah - 1];
  const answer = (id: string) => {
    if (chosen !== null) return;
    haptics.select();
    setChosen(id);
    const right = id === step.answer;
    if (!retry) {
      record(step.ayah, right);
      setScore((sc) => ({ right: sc.right + (right ? 1 : 0), asked: sc.asked + 1, missed: right ? sc.missed : [...sc.missed, step.ayah] }));
      if (!right) setSteps((all) => (all ? [...all, { q: step, retry: true }] : all));
    }
  };
  const next = () => {
    setChosen(null);
    setIndex((i) => i + 1);
  };
  const arabicOptions = step.kind !== "meaning";

  return (
    <Screen>
      <BackBar label="Leave" fallback="/map" />
      <View style={s.bar}>
        <View style={[s.fill, { width: `${Math.round((index / steps.length) * 100)}%` }]} />
      </View>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <Text variant="eyebrow" color="inkSoft">
          {PROMPTS[step.kind]}
        </Text>
        {step.kind === "which" ? (
          <Text variant="bodySoft" style={[s.center, { fontSize: 18, lineHeight: 27 }]}>
            {step.english}
          </Text>
        ) : (
          <Text style={s.ayah}>{step.arabic}</Text>
        )}
        <Text variant="label" color="inkFaint">
          {step.kind === "next" ? `${meta.en}, after ${step.surah}:${step.number}` : step.kind === "which" ? meta.en : `${meta.en} ${step.surah}:${step.number}`}
        </Text>
        <View style={s.options}>
          {step.options.map((o) => {
            const isAnswer = o.id === step.answer;
            const tint = chosen === null ? undefined : isAnswer ? theme.colors.verdigris : o.id === chosen ? theme.colors.clay : undefined;
            return (
              <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={o.english ?? o.arabic} onPress={() => answer(o.id)}>
                <Glass interactive={chosen === null} tint={tint} style={s.option}>
                  {arabicOptions ? (
                    <Arabic variant="inline" color={tint ? "paper" : "ink"} style={{ fontFamily: FONTS.quran, fontSize: step.kind === "missing" ? 26 : 20, lineHeight: step.kind === "missing" ? 48 : 40, textAlign: "center" }}>
                      {o.arabic ?? ""}
                    </Arabic>
                  ) : (
                    <Text color={tint ? "paper" : "ink"} style={[s.center, { fontSize: 15, lineHeight: 21 }]}>
                      {o.english}
                    </Text>
                  )}
                </Glass>
              </Pressable>
            );
          })}
        </View>
        {retry ? (
          <Text variant="label" color="inkFaint">
            Once more, from earlier
          </Text>
        ) : null}
      </ScrollView>
      <View style={s.foot}>{chosen === null ? <GlassButton label="Choose one" disabled onPress={() => {}} /> : <GlassButton primary label="Continue" onPress={next} />}</View>
    </Screen>
  );
}
