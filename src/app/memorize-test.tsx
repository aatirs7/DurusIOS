import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { BackBar } from "@/components/BackBar";
import { Button } from "@/components/Button";
import { RecitedAyah, markLine } from "@/components/RecitedAyah";
import { ReciteModel } from "@/components/ReciteModel";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { countStrikes, failed, partWords, strikeLimit, testParts, wordKey, type TestPart } from "@/quran/memoTest";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { ayahKey, useRecite } from "@/recite/useRecite";
import { useQuranStatus } from "@/state/quranStatus";
import { passageKey, useRevision } from "@/state/revision";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  The memorization test (owner, 15 Dec): to mark ayahs memorized, recite
  them once from memory. The words start hidden and appear as they are
  said. A slip the reciter corrects never counts; slips left in, and words
  shown with "Show next word", are strikes, and one past the limit for the
  part's length (src/quran/memoTest.ts) ends the test there. Each part passed
  is kept for good and its ayahs marked memorized at once.

  "Mark without a test" is always there (owner: for people who cannot
  recite into the microphone); those ayahs show as not yet confirmed.

  Opened by useMarkMemorized with ?surah=67&from=1&to=30.
*/

const STUCK_MS = 8000;

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: MARGIN, gap: space(2.5) },
  ayah: { fontFamily: FONTS.quran, fontSize: 26, lineHeight: 56, color: t.colors.ink, textAlign: "right", writingDirection: "rtl" },
  rule: { height: 1, backgroundColor: t.colors.rule },
  dock: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: space(1) },
  mic: { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
  ring: { position: "absolute", width: 76, height: 76, borderRadius: 38, backgroundColor: t.colors.lapis },
  card: { borderRadius: 20, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2.5), gap: space(1.25) },
  link: { alignSelf: "center", paddingVertical: space(1), paddingHorizontal: space(2) },
}));

type Result = null | "passed" | "failed" | "stopped";

export default function MemorizeTest() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const q = useLocalSearchParams<{ surah?: string; from?: string; to?: string }>();
  const surah = Math.min(114, Math.max(1, Number(q.surah) || 1));
  const meta = SURAHS[surah - 1];
  const from = Math.min(meta.ayahs, Math.max(1, Number(q.from) || 1));
  const to = Math.min(meta.ayahs, Math.max(from, Number(q.to) || from));
  const setAyahs = useQuranStatus((st) => st.setAyahs);
  const markPassed = useQuranStatus((st) => st.markPassed);
  const record = useRevision((st) => st.record);

  /* What needs testing, worked out once on opening. */
  const parts = useMemo<TestPart[]>(() => testParts(surah, from, to, new Set(useQuranStatus.getState().passed)), [surah, from, to]);
  const [partIndex, setPartIndex] = useState(0);
  const part = parts[partIndex] ?? null;

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/map"));
  const indexes = (p: { from: number; to: number }) => Array.from({ length: p.to - p.from + 1 }, (_, k) => meta.start + p.from - 1 + k);

  /* Ayahs in the range that passed before are marked at once; nothing left to test, done. */
  useEffect(() => {
    const passed = new Set(useQuranStatus.getState().passed);
    const done = indexes({ from, to }).filter((i) => passed.has(i));
    if (done.length > 0) setAyahs(done, "memorized", true);
    if (parts.length === 0) leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const passage = useMemo(() => (part ? { surah, fromAyah: part.from, toAyah: part.to } : null), [part, surah]);
  const r = useRecite(passage, { tajweed: false });
  const [result, setResult] = useState<Result>(null);
  const [hints, setHints] = useState<Record<string, number>>({});
  const [stuck, setStuck] = useState(false);

  const ayahs = useMemo(
    () => (part ? Array.from({ length: part.to - part.from + 1 }, (_, i) => ({ n: part.from + i, words: ayahForDisplay(meta.start + part.from + i - 1).split(" ") })) : []),
    [part, meta.start],
  );
  const words = useMemo(() => (part ? partWords(part) : 0), [part]);
  const limit = strikeLimit(words);
  const on = (r.phase === "listening" || r.phase === "starting") && result === null;

  /* How far each ayah is shown: heard, or revealed with "Show next word". */
  const shownTo = (key: string) => Math.max(r.heard[key] ?? 0, hints[key] ?? 0);
  /* Each word shown with "Show next word" is a strike for good, even once said. */
  const [hintKeys, setHintKeys] = useState<string[]>([]);
  const tally = countStrikes(r.marks, hintKeys, result !== null);
  const strikes = tally.strikes;

  const { phase, stop } = r;
  /* One past the limit, or a skipped passage: the test ends there. */
  useEffect(() => {
    if (result !== null || phase !== "listening") return;
    if (failed(countStrikes(r.marks, hintKeys, false), limit)) {
      haptics.hold();
      void stop().then(() => setResult("failed"));
    }
  }, [r.marks, hintKeys, limit, phase, result, stop]);

  /* Said through to the last word: settle for a moment, then judge with words still owed counted. */
  const last = ayahs[ayahs.length - 1];
  const reachedEnd = !!last && shownTo(`${surah}:${last.n}`) >= last.words.length;
  const marksRef = useRef(r.marks);
  marksRef.current = r.marks;
  const hintsRef = useRef(hintKeys);
  hintsRef.current = hintKeys;
  useEffect(() => {
    if (!reachedEnd || phase !== "listening" || result !== null || !part) return;
    const id = setTimeout(() => {
      void stop().then(() => {
        const end = countStrikes(marksRef.current, hintsRef.current, true);
        if (failed(end, limit)) {
          haptics.hold();
          setResult("failed");
          return;
        }
        haptics.sessionComplete();
        markPassed(indexes(part));
        setAyahs(indexes(part), "memorized", true);
        record(passageKey(surah, part.from, part.to), true);
        setResult("passed");
      });
    }, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reachedEnd, phase, result, part]);

  /* Quiet for a while: offer the next word, as a strike. */
  const progress = `${r.word ? wordKey(r.word) : ""}|${JSON.stringify(r.heard)}|${JSON.stringify(hints)}`;
  useEffect(() => {
    setStuck(false);
    if (phase !== "listening" || result !== null) return;
    const id = setTimeout(() => setStuck(true), STUCK_MS);
    return () => clearTimeout(id);
  }, [progress, phase, result]);
  const showNext = () => {
    const a = ayahs.find((x) => shownTo(`${surah}:${x.n}`) < x.words.length);
    if (!a) return;
    const key = `${surah}:${a.n}`;
    haptics.select();
    const w = shownTo(key) + 1;
    setHints((h) => ({ ...h, [key]: w }));
    setHintKeys((k) => [...k, `${key}:${w}`]);
  };

  const begin = () => {
    setResult(null);
    setHints({});
    setHintKeys([]);
    void r.start();
  };
  const end = async () => {
    await r.stop();
    setResult("stopped");
  };
  const nextPart = () => {
    setResult(null);
    setHints({});
    setHintKeys([]);
    setPartIndex((i) => i + 1);
  };
  const withoutTest = () => {
    haptics.select();
    void r.stop();
    setAyahs(indexes({ from, to }), "memorized", true);
    leave();
  };

  if (!part) return <Screen><BackBar fallback="/map" /></Screen>;

  const ready = r.available && r.model.kind === "ready";
  const lastPart = partIndex === parts.length - 1;
  const label = part.from === part.to ? `Ayah ${part.from}` : `Ayahs ${part.from} to ${part.to}`;
  const status =
    r.phase === "denied"
      ? "Allow the microphone for Durus in Settings to take the test."
      : r.phase === "error"
        ? (r.error ?? "Listening did not start.")
        : on
          ? r.tracker === "locked"
            ? `Following you. ${strikes} of ${limit} ${limit === 1 ? "slip" : "slips"} used`
            : `Listening. Start from ayah ${part.from}.`
          : result === null
            ? "Tap the microphone and recite from memory."
            : "";

  return (
    <Screen>
      <BackBar fallback="/map" />
      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 170 }]}>
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text variant="eyebrow" color="inkSoft">
            Memorization test
          </Text>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            {meta.en}
          </Text>
          <Text variant="label" color="inkSoft">
            {parts.length > 1 ? `Part ${partIndex + 1} of ${parts.length}. ${label}` : label}
          </Text>
        </View>

        {!r.available ? (
          <View style={s.card}>
            <Text style={{ textAlign: "center" }}>Reciting needs the latest version of Durus from the App Store.</Text>
          </View>
        ) : r.model.kind !== "ready" ? (
          <ReciteModel />
        ) : result === null && !on ? (
          <View style={s.card}>
            <Text style={{ textAlign: "center" }}>Recite it once from memory to mark it memorized.</Text>
            <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
              {`The words appear as you say them. A slip you correct yourself never counts. ${limit === 1 ? "One slip left in is fine" : `Up to ${limit} slips left in are fine`}; one more ends the test. You only take it once.`}
            </Text>
          </View>
        ) : null}

        {result === "passed" ? (
          <View style={s.card}>
            <Text color="lapis" style={{ textAlign: "center" }}>
              {lastPart ? "Passed. Marked memorized." : `Part ${partIndex + 1} passed and marked memorized.`}
            </Text>
            {lastPart ? <Button label="Done" onPress={leave} /> : <Button label="Next part" onPress={nextPart} />}
            {!lastPart ? <Button label="Finish later" variant="quiet" onPress={leave} /> : null}
          </View>
        ) : result === "failed" || result === "stopped" ? (
          <View style={s.card}>
            <Text style={{ textAlign: "center" }}>
              {result === "stopped" ? "Stopped before the end." : tally.skipped ? "A part was skipped, so the test ended." : `The test ended after ${strikes} slips.`}
            </Text>
            {r.shownMarks
              .filter((m) => m.kind !== "tajweed")
              .map((m) => (
                <Text key={m.id} variant="label" color="inkSoft">
                  {markLine(m)}
                </Text>
              ))}
            <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
              Practise it with the words showing, then try again whenever you are ready.
            </Text>
            <Button label="Try again" onPress={begin} />
            <Button
              label="Practise this part"
              variant="quiet"
              onPress={() => router.replace({ pathname: "/recite", params: { surah: String(surah), from: String(part.from), to: String(part.to) } })}
            />
          </View>
        ) : null}

        {ready
          ? ayahs.map((a, i) => {
              const key = `${surah}:${a.n}`;
              return (
                <View key={a.n} style={{ gap: space(1) }}>
                  {i > 0 ? <View style={s.rule} /> : null}
                  <RecitedAyah
                    words={a.words}
                    style={s.ayah}
                    hide={result === null || result === "stopped"}
                    heard={shownTo(key)}
                    current={r.word && ayahKey(r.word) === key && on ? r.word.word : null}
                    marks={r.shownMarks.filter((m) => m.kind !== "tajweed" && ayahKey(m.at) === key)}
                  />
                  <Text variant="label" color="inkFaint">{`${surah}:${a.n}`}</Text>
                </View>
              );
            })
          : null}

        {result !== "passed" ? (
          <Pressable accessibilityRole="button" onPress={withoutTest} style={s.link}>
            <Text variant="label" color="inkSoft" style={{ textAlign: "center", textDecorationLine: "underline" }}>
              Mark without a test
            </Text>
            <Text variant="label" color="inkFaint" style={{ textAlign: "center" }}>
              It shows as not yet confirmed
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {ready && result !== "passed" && result !== "failed" ? (
        <View style={[s.dock, { bottom: insets.bottom + space(2) }]} pointerEvents="box-none">
          {stuck && on ? <Button label="Show next word" variant="quiet" onPress={showNext} /> : null}
          {status ? (
            <Text variant="label" color="inkSoft" style={{ textAlign: "center", paddingHorizontal: MARGIN }}>
              {status}
            </Text>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop" : "Start the test"} onPress={on ? () => void end() : begin} disabled={r.phase === "stopping"}>
            {on ? <View pointerEvents="none" style={[s.ring, { opacity: 0.12 + r.level * 0.25, transform: [{ scale: 1.08 + r.level * 0.4 }] }]} /> : null}
            <View style={s.mic}>
              <Svg width={30} height={30} viewBox="0 0 24 24">
                {on ? (
                  <Path d="M8 8h8v8H8z" fill={theme.colors.paper} />
                ) : (
                  <>
                    <Path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z" fill={theme.colors.paper} />
                    <Path d="M6 11a6 6 0 0 0 12 0M12 17v3.5" stroke={theme.colors.paper} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                  </>
                )}
              </Svg>
            </View>
          </Pressable>
        </View>
      ) : null}
    </Screen>
  );
}
