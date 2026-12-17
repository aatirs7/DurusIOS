import type { EngineEvent, WordRef } from "@tilawa/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSharedValue } from "react-native-reanimated";

import { listen, type Listening, type Passage } from "./engine";
import { micPermission } from "./mic";
import { useModelState } from "./model";
import type { Mark, RecitePhase } from "./marks";
import { applyChecker, heardTo, saidTo, takeBack } from "./marks";
import { ayahWordCount } from "@/quran/memoTest";
import { SURAHS } from "@/quran/tanzil";
import { canRecite } from "./native";

/*
  One hook for every recitation feature: recite to find, follow along,
  hidden-text practice and revision. It owns the microphone and the session
  and hands back plain state: where the reciter is, what they have said, and
  what was marked.

  Word numbers are Tilawa's, which match the reader's words one to one
  (ayahForDisplay split on spaces, basmala split off; checked for all 6,236
  ayahs on 4 Dec 2026).

  Marks are hints, never verdicts: the engine catches about four in five
  mistakes and is sometimes wrong, so the screens say "check this word" and
  the learner decides.
*/

export { ayahKey, type Mark, type RecitePhase } from "./marks";



export function useRecite(passage: Passage | null, opts: { said?: boolean } = {}) {
  /* `said`: only ayahs actually said fill in (reciting along); otherwise everything before the place reached does (the test, which starts at its first ayah). */
  const saidRef = useRef(!!opts.said);
  saidRef.current = !!opts.said;
  const model = useModelState();
  const [phase, setPhase] = useState<RecitePhase>("idle");
  const [error, setError] = useState<string | null>(null);
  /* The microphone level: a shared value for the rings (LevelRing), and only whether someone is speaking as state, for the off track check. */
  const level = useSharedValue(0);
  const [speaking, setSpeaking] = useState(false);
  const speakingRef = useRef(false);
  const setLevel = useCallback(
    (l: number) => {
      level.value = l;
      const sp = l > 0.05;
      if (sp !== speakingRef.current) {
        speakingRef.current = sp;
        setSpeaking(sp);
      }
    },
    [level],
  );
  const [tracker, setTracker] = useState<string>("acquiring");
  const [word, setWord] = useState<WordRef | null>(null);
  /* Where the engine hears the reciter, anywhere in the Quran, even outside the passage (the memorization test's off track check). */
  const [place, setPlace] = useState<WordRef | null>(null);
  /* The furthest word heard in each ayah, for revealing hidden text. */
  const [heard, setHeard] = useState<Record<string, number>>({});
  const [marks, setMarks] = useState<Mark[]>([]);
  /* The same two, up to the moment: for judging right after a stop. */
  const now = useRef<{ heard: Record<string, number>; marks: Mark[] }>({ heard: {}, marks: [] });
  const live = useRef<Listening | null>(null);
  /* A microphone closing because the screen was left: stop() waits for it too, so what it settles is not missed. */
  const closing = useRef<Promise<void> | null>(null);
  /* Each start is numbered; stop() moves the number on, so a start still opening lets go of the microphone as soon as it lands. */
  const attempt = useRef(0);
  const passageRef = useRef(passage);
  passageRef.current = passage;

  const onEvent = useCallback((e: EngineEvent) => {
    if (e.type === "position") {
      setTracker(e.state);
      /* Only a sure lock: an ambiguous place may just be the same words elsewhere (a basmala). */
      const seen = e.state === "locked" ? (e.observed[0]?.word ?? null) : null;
      setPlace((p) => (p && seen && p.surah === seen.surah && p.ayah === seen.ayah && p.word === seen.word ? p : seen));
      /* In a passage the engine says where the reciter should be; free recitation, where they are. */
      /* In a passage, only a sure place moves it on: the engine's guess can be a repeated line anywhere in the surah, and would fill ayahs never said (16 Dec). */
      const p = passageRef.current;
      if (saidRef.current && e.withdrawn) {
        now.current.heard = takeBack(now.current.heard, e.withdrawn);
        setHeard(now.current.heard);
      }
      const w = p
        ? e.state === "locked"
          ? (e.expected ?? null)
          : null
        : ((e.state === "locked" || e.state === "ambiguous" ? e.observed[0]?.word : null) ?? null);
      if (!w) return;
      setWord(w);
      /* Moving into a later ayah means the earlier ones were said through. */
      now.current.heard =
        saidRef.current && p ? saidTo(now.current.heard, w, p, (surah, ayah) => ayahWordCount(SURAHS[surah - 1].start + ayah - 1)) : heardTo(now.current.heard, w, p);
      setHeard(now.current.heard);
    } else if (e.type === "checker") {
      now.current.marks = applyChecker(now.current.marks, e);
      setMarks(now.current.marks);
    }
  }, []);

  const start = useCallback(async () => {
    if (live.current || !canRecite() || model.kind !== "ready") return;
    const my = ++attempt.current;
    setPhase("starting");
    setError(null);
    setWord(null);
    setPlace(null);
    now.current = { heard: {}, marks: [] };
    setHeard({});
    setMarks([]);
    setTracker("acquiring");
    try {
      const allowed = (await micPermission(true)) === "granted";
      /* Stopped while asking: stop() has already put the phase back. */
      if (my !== attempt.current) return;
      if (!allowed) return setPhase("denied");
      const l = await listen(passageRef.current, onEvent, setLevel, { vowels: saidRef.current });
      /* Stopped (or left) while it was opening: close it again at once. */
      if (my !== attempt.current || live.current) {
        await l.stop();
        return;
      }
      live.current = l;
      setPhase("listening");
    } catch (e) {
      if (my !== attempt.current) return;
      setError(e instanceof Error ? e.message : "Listening did not start.");
      setPhase("error");
    }
  }, [model.kind, onEvent, setLevel]);

  const stop = useCallback(async () => {
    const l = live.current;
    if (!l) {
      attempt.current++;
      setLevel(0);
      setPhase((p) => (p === "starting" ? "idle" : p));
      await closing.current;
      return;
    }
    setPhase("stopping");
    await l.stop();
    live.current = null;
    setLevel(0);
    setPhase("idle");
  }, [setLevel]);

  /* Leaving the screen stops the microphone. */
  useEffect(
    () => () => {
      attempt.current++;
      closing.current = live.current?.stop() ?? null;
      live.current = null;
    },
    [],
  );

  return {
    available: canRecite(),
    model,
    phase,
    error,
    level,
    speaking,
    tracker,
    word,
    place,
    heard,
    marks,
    /* Confirmed marks only: the ones worth showing. */
    shownMarks: marks.filter((m) => m.confirmed),
    start,
    stop,
    /* What was heard and marked, up to this moment. */
    latest: useCallback(() => now.current, []),
  };
}
