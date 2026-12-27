import type { EngineEvent, WordRef } from "@tilawa/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSharedValue } from "react-native-reanimated";

import { listen, type Listening, type Passage } from "./engine";
import { micPermission } from "./mic";
import { useModelState } from "./model";
import type { Mark, RecitePhase } from "./marks";
import { afterResaying, applyChecker, heardTo, jumpsAhead, saidOn, saidTo, takeBack, wentBack } from "./marks";
import { ayahWordCount } from "@/quran/memoTest";
import { SURAHS } from "@/quran/tanzil";
import { canRecite } from "./native";
import { STALL_LINE } from "./watchdog";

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



const wordsIn = (surah: number, ayah: number) => ayahWordCount(SURAHS[surah - 1].start + ayah - 1);

export function useRecite(passage: Passage | null, opts: { said?: boolean; wait?: boolean } = {}) {
  /* `said`: only ayahs actually said fill in (reciting along); otherwise everything before the place reached does (the test, which starts at its first ayah). */
  const saidRef = useRef(!!opts.said);
  saidRef.current = !!opts.said;
  /* `wait`: with `said`, a jump ahead is not followed (jumpsAhead, src/recite/marks.ts). */
  const waitRef = useRef(!!opts.wait);
  waitRef.current = !!opts.wait;
  /* Waiting after a jump, and the checker's marks raised meanwhile: they are about the jump, not the reciting, and are never shown or counted. */
  const held = useRef(false);
  /* With `said`: the last place followed, and a second go at something already said (afterResaying, src/recite/marks.ts). */
  const lastAt = useRef<WordRef | null>(null);
  const again = useRef<{ from: WordRef; old: Set<string> } | null>(null);
  const dropped = useRef(new Set<string>());
  const model = useModelState();
  const [phase, setPhase] = useState<RecitePhase>("idle");
  const [error, setError] = useState<string | null>(null);
  /* Listening ended by itself (a call, the car taking the audio, no sound arriving: src/recite/watchdog.ts). What to say; null once started again. */
  const [stalled, setStalled] = useState<string | null>(null);
  const stallAt = useRef(0);
  const stopRef = useRef<() => Promise<boolean>>(async () => true);
  /* Whether the last stop settled what was heard (Listening.stop, src/recite/engine.ts). */
  const settled = useRef(true);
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
      if (saidRef.current && waitRef.current && p && jumpsAhead(now.current.heard, w, p, wordsIn)) {
        if (!held.current) {
          held.current = true;
          /* What the checker was only wondering about as the jump began goes with it. */
          const open = now.current.marks.filter((m) => !m.final);
          if (open.length > 0) {
            for (const m of open) dropped.current.add(m.id);
            now.current.marks = now.current.marks.filter((m) => m.final);
            setMarks(now.current.marks);
          }
        }
        return;
      }
      held.current = false;
      if (saidRef.current && p) {
        if (lastAt.current && wentBack(lastAt.current, w)) again.current = { from: w, old: new Set(now.current.marks.map((m) => m.id)) };
        else if (lastAt.current && again.current && !saidOn(lastAt.current, w)) again.current = null;
        lastAt.current = w;
        if (again.current) {
          const left = afterResaying(now.current.marks, again.current.old, again.current.from, w);
          if (left.length !== now.current.marks.length) {
            /* Taken down for good: the engine settling the old one later does not bring it back. */
            for (const m of now.current.marks) if (!left.includes(m)) dropped.current.add(m.id);
            now.current.marks = left;
            setMarks(left);
          }
        }
      }
      setWord(w);
      /* Moving into a later ayah means the earlier ones were said through. */
      now.current.heard = saidRef.current && p ? saidTo(now.current.heard, w, p, wordsIn) : heardTo(now.current.heard, w, p);
      setHeard(now.current.heard);
    } else if (e.type === "checker") {
      if (dropped.current.has(e.id)) return;
      const p = passageRef.current;
      if (saidRef.current && waitRef.current && p && !now.current.marks.some((m) => m.id === e.id) && (held.current || jumpsAhead(now.current.heard, e.location, p, wordsIn))) {
        dropped.current.add(e.id);
        return;
      }
      now.current.marks = applyChecker(now.current.marks, e);
      setMarks(now.current.marks);
    }
  }, []);

  const start = useCallback(async () => {
    if (live.current || !canRecite() || model.kind !== "ready") return;
    const my = ++attempt.current;
    setPhase("starting");
    setError(null);
    settled.current = true;
    setStalled(null);
    setWord(null);
    setPlace(null);
    held.current = false;
    lastAt.current = null;
    again.current = null;
    dropped.current = new Set();
    now.current = { heard: {}, marks: [] };
    setHeard({});
    setMarks([]);
    setTracker("acquiring");
    try {
      const allowed = (await micPermission(true)) === "granted";
      /* Stopped while asking: stop() has already put the phase back. */
      if (my !== attempt.current) return;
      if (!allowed) return setPhase("denied");
      const l = await listen(passageRef.current, onEvent, setLevel, {
        vowels: saidRef.current,
        /* Stopped cleanly, so what was said is still settled and judged; the screen ends its own session on seeing `stalled`. */
        onStall: () => {
          if (my !== attempt.current) return;
          stallAt.current = my;
          setStalled(STALL_LINE);
          void stopRef.current();
        },
      });
      /* Stopped (or left) while it was opening: close it again at once. */
      if (my !== attempt.current || live.current) {
        await l.stop();
        return;
      }
      live.current = l;
      setPhase("listening");
      /* It stalled before it was handed over. */
      if (stallAt.current === my) void stopRef.current();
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
      return settled.current;
    }
    setPhase("stopping");
    try {
      /* Only a plain false is unsettled. */
      if ((await l.stop()) === false) settled.current = false;
    } catch {
      /* Whatever went wrong, the screen gets its button back. */
      settled.current = false;
    }
    if (live.current === l) live.current = null;
    setLevel(0);
    setPhase("idle");
    return settled.current;
  }, [setLevel]);
  stopRef.current = stop;

  /* Leaving the screen stops the microphone. */
  useEffect(
    () => () => {
      attempt.current++;
      closing.current =
        live.current?.stop().then(
          (ok) => void (ok === false && (settled.current = false)),
          () => void (settled.current = false),
        ) ?? null;
      live.current = null;
    },
    [],
  );

  return {
    available: canRecite(),
    model,
    phase,
    error,
    stalled,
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
    /* False when the last stop could not settle what was heard: nothing from it is marked memorized. */
    wasSettled: useCallback(() => settled.current, []),
  };
}
