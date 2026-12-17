import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Button } from "@/components/Button";
import { Confetti } from "@/components/Confetti";
import { Glass } from "@/components/Glass";
import { LevelRing } from "@/components/LevelRing";
import { RecitedAyah, markLine } from "@/components/RecitedAyah";
import { ReciteModel } from "@/components/ReciteModel";
import { useFollowScroll } from "@/components/useFollowScroll";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { FREE_BASMALA, ayahList, cleanAyahs, countStrikes, failed, givesPartialCredit, offTrack, partWords, slipsLine, strikeLimit, testParts, wordKey, type TestPart } from "@/quran/memoTest";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { ayahKey, useRecite } from "@/recite/useRecite";
import { useQuranStatus } from "@/state/quranStatus";
import { passageKey, useRevision } from "@/state/revision";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { maybeAskForRating } from "@/lib/rating";
import { count } from "@/lib/usage";

/*
  The memorization test (owner, 15 Dec): to mark ayahs memorized, recite
  them once from memory. It opens in place, inside the sheet you marked
  from (owner: not a whole other page), with no scroll bar.

  The words start hidden and appear as they are said. A word the checker is
  unsure of stays a red blank, so you can try it again; a slip you correct
  never counts. A slip left in shows the word in red and is a strike, so is
  a word shown with "Show next word", and so is going off track (reciting
  another surah or ayah for a moment): the word you should be on turns red.
  One past the limit for the part's length (src/quran/memoTest.ts) ends the
  test there. Each part passed is kept for good and its ayahs marked.

  Al-Faatiha's basmala is shown and never tested. There is no way around
  the test (owner, 15 Dec: "Mark without a test" removed).
*/

export type TestRange = { surah: number; from: number; to: number };

const STUCK_MS = 8000;
/* How long off track before it counts: long enough for a stray word, short enough to catch a switch. */
const OFF_MS = 2500;

const useStyles = makeStyles((t) => ({
  wrap: { flex: 1 },
  body: { paddingHorizontal: MARGIN, gap: space(2.5), paddingBottom: space(3) },
  ayah: { fontFamily: FONTS.quran, fontSize: 26, lineHeight: 56, color: t.colors.ink, textAlign: "right", writingDirection: "rtl", paddingBottom: 10 },
  rule: { height: 1, backgroundColor: t.colors.rule },
  foot: { alignItems: "center", gap: space(1), paddingTop: space(1.5), paddingHorizontal: MARGIN },
  mic: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.lapis },
  ring: { position: "absolute", width: 68, height: 68, borderRadius: 34, backgroundColor: t.colors.lapis },
  card: { borderRadius: 20, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, padding: space(2.5), gap: space(1.25) },
  /* Glass (owner, 16 Dec: "make the white box glassy"); the sheet moves by translateY only, never fades. */
  intro: { borderRadius: 24, padding: space(2.5), gap: space(1) },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.colors.lapis, marginTop: 7 },
  sheet: { flex: 1, backgroundColor: t.colors.paper, paddingTop: space(1.5) },
  grabber: { alignSelf: "center", width: 36, height: 5, borderRadius: 2.5, backgroundColor: t.colors.rule, marginBottom: space(1) },
}));

type Result = null | "passed" | "failed" | "stopped";

export function MemorizeTest({
  range,
  onDone,
  bottomInset = 0,
  padded = true,
}: {
  range: TestRange;
  onDone: () => void;
  bottomInset?: number;
  /* False inside a sheet that already has side margins. */
  padded?: boolean;
}) {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const { surah, from, to } = range;
  const meta = SURAHS[surah - 1];
  const setAyahs = useQuranStatus((st) => st.setAyahs);
  const markPassed = useQuranStatus((st) => st.markPassed);
  const record = useRevision((st) => st.record);

  /* What needs testing, worked out once on opening. */
  const parts = useMemo<TestPart[]>(() => testParts(surah, from, to, new Set(useQuranStatus.getState().passed)), [surah, from, to]);
  const [partIndex, setPartIndex] = useState(0);
  const part = parts[partIndex] ?? null;
  const indexes = (p: { from: number; to: number }) => Array.from({ length: p.to - p.from + 1 }, (_, k) => meta.start + p.from - 1 + k);
  /* A part's ayahs as kept: Al-Faatiha's basmala goes with the part after it. */
  const kept = (p: { from: number; to: number }) => (surah === FREE_BASMALA && p.from === 2 ? [meta.start, ...indexes(p)] : indexes(p));
  const basmalaShown = surah === FREE_BASMALA && from === 1;

  /* Ayahs in the range that passed before are marked at once; nothing left to test, done. */
  useEffect(() => {
    const passed = new Set(useQuranStatus.getState().passed);
    const done = indexes({ from, to }).filter((i) => passed.has(i));
    /* Only Al-Faatiha's basmala asked for: nothing to recite, it is marked. */
    if (parts.length === 0 && basmalaShown) {
      markPassed([meta.start]);
      done.push(meta.start);
    }
    if (done.length > 0) setAyahs(done, "memorized", true);
    if (parts.length === 0) onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const passage = useMemo(() => (part ? { surah, fromAyah: part.from, toAyah: part.to } : null), [part, surah]);
  const r = useRecite(passage, { tajweed: false });
  const [result, setResult] = useState<Result>(null);
  /* Words revealed with "Show next word", per ayah, and every word given that way or missed by going off track (each a strike for good). */
  const [hints, setHints] = useState<Record<string, number>>({});
  const [given, setGiven] = useState<string[]>([]);
  const [stuck, setStuck] = useState(false);
  /* Ayahs kept from a test that ended early (partial credit). */
  const [credited, setCredited] = useState<number[]>([]);

  const ayahs = useMemo(
    () => (part ? Array.from({ length: part.to - part.from + 1 }, (_, i) => ({ n: part.from + i, words: ayahForDisplay(meta.start + part.from + i - 1).split(" ") })) : []),
    [part, meta.start],
  );
  const limit = useMemo(() => strikeLimit(part ? partWords(part) : 0), [part]);
  const on = (r.phase === "listening" || r.phase === "starting") && result === null;

  const shownTo = (key: string) => Math.max(r.heard[key] ?? 0, hints[key] ?? 0);
  /* The word the reciter should say next. */
  const nextWord = () => {
    const a = ayahs.find((x) => shownTo(`${surah}:${x.n}`) < x.words.length);
    return a ? { surah, ayah: a.n, word: shownTo(`${surah}:${a.n}`) + 1 } : null;
  };
  const tally = countStrikes(r.marks, given, result !== null);
  const strikes = tally.strikes;

  /* Off track: once it has lasted a moment, one strike, and the word you should be on turns red. */
  const begun = Object.keys(r.heard).length > 0;
  const due = (() => {
    const w = nextWord();
    if (!w) return [];
    const a = ayahs.find((x) => x.n === w.ayah);
    const out = [w];
    for (let k = 1; k <= 2 && a && w.word + k <= a.words.length; k++) out.push({ ...w, word: w.word + k });
    return out;
  })();
  const isOff = on && !!part && offTrack(part, { begun, tracker: r.tracker, place: r.place, level: r.speaking ? 1 : 0, next: due });
  const [offWord, setOffWord] = useState<{ surah: number; ayah: number; word: number } | null>(null);
  const offCounted = useRef(false);
  useEffect(() => {
    if (!isOff) {
      offCounted.current = false;
      setOffWord(null);
      return;
    }
    const id = setTimeout(() => {
      if (offCounted.current) return;
      offCounted.current = true;
      const w = nextWord();
      if (!w) return;
      haptics.hold();
      setOffWord(w);
      setGiven((g) => [...g, wordKey(w)]);
    }, OFF_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOff]);

  const { phase, stop } = r;
  /* Follow the reciter down the page: the word being said, else the next one owed. */
  const at = r.word && r.word.surah === surah && ayahs.some((a) => a.n === r.word!.ayah) ? r.word : nextWord();
  const atAyah = at ? ayahs.find((a) => a.n === at.ayah) : undefined;
  const follow = useFollowScroll(on, at ? `${surah}:${at.ayah}` : null, at && atAyah ? at.word / atAyah.words.length : 0);
  /* One past the limit, or a skipped passage: the test ends there. */
  useEffect(() => {
    if (result !== null || phase !== "listening") return;
    if (failed(countStrikes(r.marks, given, false), limit)) {
      haptics.hold();
      void stop().then(() => setResult("failed"));
    }
  }, [r.marks, given, limit, phase, result, stop]);

  /* Said through to the last word: settle for a moment, then judge with words still owed counted. */
  const last = ayahs[ayahs.length - 1];
  const reachedEnd = !!last && shownTo(`${surah}:${last.n}`) >= last.words.length;
  const marksRef = useRef(r.marks);
  marksRef.current = r.marks;
  const givenRef = useRef(given);
  givenRef.current = given;
  useEffect(() => {
    if (!reachedEnd || phase !== "listening" || result !== null || !part) return;
    const id = setTimeout(() => {
      void stop().then(() => {
        if (failed(countStrikes(marksRef.current, givenRef.current, true), limit)) {
          haptics.hold();
          setResult("failed");
          return;
        }
        haptics.sessionComplete();
        markPassed(kept(part));
        setAyahs(kept(part), "memorized", true);
        record(passageKey(surah, part.from, part.to), true);
        count("test:passed");
        setResult("passed");
        /* After the confetti has fallen (src/lib/rating.ts decides whether to ask). */
        setTimeout(() => void maybeAskForRating(), 3200);
      });
    }, 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reachedEnd, phase, result, part]);

  /* Any result: back to the top, where it is shown (owner, 16 Dec); a pass gets confetti. */
  const [party, setParty] = useState(0);
  useEffect(() => {
    if (result === null) return;
    follow.ref.current?.scrollTo({ y: 0, animated: true });
    if (result === "passed") setParty((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  /* Ended early or stopped: the ayahs said cleanly are kept and marked. */
  useEffect(() => {
    if ((result !== "failed" && result !== "stopped") || !part || !givesPartialCredit(surah)) return;
    const clean = cleanAyahs(
      surah,
      ayahs.map((a) => ({ n: a.n, words: a.words.length })),
      r.heard,
      r.marks,
      given,
    );
    setCredited(clean);
    if (clean.length === 0) return;
    const keep = clean.flatMap((n) => kept({ from: n, to: n }));
    markPassed(keep);
    setAyahs(keep, "memorized", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  /* Quiet and on track for a while: offer the next word, as a strike. */
  const progress = `${r.word ? wordKey(r.word) : ""}|${JSON.stringify(r.heard)}|${JSON.stringify(hints)}`;
  useEffect(() => {
    setStuck(false);
    if (phase !== "listening" || result !== null) return;
    const id = setTimeout(() => setStuck(true), STUCK_MS);
    return () => clearTimeout(id);
  }, [progress, phase, result]);
  const showNext = () => {
    const w = nextWord();
    if (!w) return;
    const key = `${surah}:${w.ayah}`;
    haptics.select();
    setHints((h) => ({ ...h, [key]: w.word }));
    setGiven((g) => (g.includes(wordKey(w)) ? g : [...g, wordKey(w)]));
  };

  const reset = () => {
    setResult(null);
    setHints({});
    setGiven([]);
    setOffWord(null);
    setCredited([]);
    offCounted.current = false;
  };
  const begin = () => {
    reset();
    count("test:start");
    void r.start();
  };
  const end = async () => {
    await r.stop();
    setResult("stopped");
  };
  const nextPart = () => {
    reset();
    setPartIndex((i) => i + 1);
  };

  if (!part) return null;

  const ready = r.available && r.model.kind === "ready";
  const lastPart = partIndex === parts.length - 1;
  /* Named by what it marks: Al-Faatiha's is ayahs 1 to 7, though its basmala is only shown (owner, 17 Dec: it said 2 to 7). */
  const first = basmalaShown && part.from === 2 ? 1 : part.from;
  const label = first === part.to ? `Ayah ${first}` : `Ayahs ${first} to ${part.to}`;
  const whole = first === 1 && part.to === meta.ayahs;
  const slips = slipsLine(strikes, limit);
  const status =
    r.phase === "denied"
      ? "Allow the microphone for Durus in Settings to take the test."
      : r.phase === "error"
        ? (r.error ?? "Listening did not start.")
        : on
          ? offWord || isOff
            ? `That is not ayah ${nextWord()?.ayah ?? part.from}. Go back to where you were. ${slips}.`
            : r.tracker === "locked"
              ? `Following you. ${slips}.`
              : `Listening. Start from ayah ${first}.`
          : result === null
            ? "Tap the microphone and recite from memory."
            : "";

  return (
    <View style={s.wrap}>
      <ScrollView ref={follow.ref} {...follow.scrollProps} style={{ flex: 1 }} contentContainerStyle={[s.body, !padded && { paddingHorizontal: 0 }]} showsVerticalScrollIndicator={false}>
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
          <Glass style={s.intro}>
            <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
              Recite from memory
            </Text>
            <Text style={{ textAlign: "center", fontSize: 18, lineHeight: 25 }}>Say it once, start to end, and it is marked memorized for good.</Text>
            <View style={{ gap: space(0.75), paddingTop: space(0.5) }}>
              {[
                "The words appear as you say them.",
                "A word to try again is underlined in red. Fixing it costs nothing.",
                limit === 1 ? "One slip left in is fine. A second ends the test." : `Up to ${limit} slips left in are fine. One more ends the test.`,
              ].map((line) => (
                <View key={line} style={{ flexDirection: "row", gap: space(1), alignItems: "flex-start" }}>
                  <View style={s.dot} />
                  <Text variant="label" color="inkSoft" style={{ flex: 1 }}>
                    {line}
                  </Text>
                </View>
              ))}
            </View>
          </Glass>
        ) : null}

        {result === "passed" ? (
          <View style={s.card}>
            <Text variant="pageTitle" color="lapis" style={{ textAlign: "center" }}>
              {lastPart ? "Passed" : `Part ${partIndex + 1} passed`}
            </Text>
            <Text color="inkSoft" style={{ textAlign: "center" }}>
              {lastPart ? `${whole ? `All of ${meta.en}` : label} marked memorized. Well done.` : `${label} marked memorized. ${parts.length - partIndex - 1} more to go.`}
            </Text>
            {lastPart ? <Button label="Done" onPress={onDone} /> : <Button label="Next part" onPress={nextPart} />}
            {!lastPart ? <Button label="Finish later" variant="quiet" onPress={onDone} /> : null}
          </View>
        ) : result === "failed" || result === "stopped" ? (
          <View style={s.card}>
            <Text style={{ textAlign: "center" }}>
              {result === "stopped" ? "Stopped before the end." : tally.skipped ? "A part was skipped, so the test ended." : `The test ended after ${strikes} slips.`}
            </Text>
            {credited.length > 0 ? (
              <Text color="lapis" style={{ textAlign: "center" }}>
                {`${credited.length} of ${ayahs.length} ayahs said cleanly: ${ayahList(credited)} marked memorized.`}
              </Text>
            ) : !givesPartialCredit(surah) ? (
              <Text color="inkSoft" style={{ textAlign: "center" }}>
                A short surah is marked once the whole of it is passed.
              </Text>
            ) : null}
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
              onPress={() => {
                onDone();
                setTimeout(() => router.push({ pathname: "/recite", params: { surah: String(surah), from: String(part.from), to: String(part.to) } }), 450);
              }}
            />
          </View>
        ) : null}

        {ready && basmalaShown && part.from === 2 ? (
          <View style={{ gap: space(1) }}>
            <RecitedAyah words={ayahForDisplay(meta.start).split(" ")} style={s.ayah} />
            <Text variant="label" color="inkFaint">1:1</Text>
            <View style={s.rule} />
          </View>
        ) : null}
        {ready
          ? ayahs.map((a, i) => {
              const key = `${surah}:${a.n}`;
              const hide = result === null || result === "stopped";
              return (
                <View key={a.n} style={{ gap: space(1) }} onLayout={follow.layoutFor(key)}>
                  {i > 0 ? <View style={s.rule} /> : null}
                  <RecitedAyah
                    words={a.words}
                    style={s.ayah}
                    hide={hide}
                    heard={shownTo(key)}
                    current={r.word && ayahKey(r.word) === key && on ? r.word.word : null}
                    marks={r.marks.filter((m) => m.confirmed && m.kind !== "tajweed" && ayahKey(m.at) === key)}
                    holdUnsettled
                    blanks={offWord && offWord.ayah === a.n ? [offWord.word] : []}
                  />
                  <Text variant="label" color="inkFaint">{`${surah}:${a.n}`}</Text>
                </View>
              );
            })
          : null}
      </ScrollView>

      <View style={[s.foot, !padded && { paddingHorizontal: 0 }, { paddingBottom: bottomInset + space(1) }]}>
        {ready && result !== "passed" && result !== "failed" ? (
          <>
            {stuck && on && !isOff ? <Button label="Show next word" variant="quiet" onPress={showNext} /> : null}
            {status ? (
              <Text variant="label" color={offWord || isOff ? "clay" : "inkSoft"} style={{ textAlign: "center" }}>
                {status}
              </Text>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={on ? "Stop" : "Start the test"} onPress={on ? () => void end() : begin} disabled={r.phase === "stopping"}>
              {on ? <LevelRing level={r.level} style={s.ring} base={0.12} gain={0.25} from={1.08} grow={0.4} /> : null}
              <View style={s.mic}>
                <Svg width={28} height={28} viewBox="0 0 24 24">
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
          </>
        ) : null}
      </View>
      <Confetti run={party} />
    </View>
  );
}

/* The test on its own sheet, for places with no sheet to turn into it (the reader, the Progress banner). */
export function MemorizeTestSheet({ range, onClose }: { range: TestRange | null; onClose: () => void }) {
  const s = useStyles();
  return (
    <Modal visible={range !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={s.sheet}>
        <View style={s.grabber} />
        {range ? <MemorizeTest range={range} onDone={onClose} bottomInset={space(2)} /> : null}
      </View>
    </Modal>
  );
}
