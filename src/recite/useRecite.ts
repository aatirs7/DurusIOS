import type { EngineEvent, WordRef } from "@tilawa/core";
import { useCallback, useEffect, useRef, useState } from "react";

import { listen, type Listening, type Passage } from "./engine";
import { micPermission } from "./mic";
import { useModelState } from "./model";
import type { Mark, RecitePhase } from "./marks";
import { TAJWEED, ayahKey } from "./marks";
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

const KIND: Record<string, Mark["kind"]> = { wrong_word: "wrong", omitted_word: "missed", added_word: "added", skipped_passage: "skipped" };


export function useRecite(passage: Passage | null, opts: { tajweed?: boolean } = {}) {
  const tajweedRef = useRef(!!opts.tajweed);
  tajweedRef.current = !!opts.tajweed;
  const model = useModelState();
  const [phase, setPhase] = useState<RecitePhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [tracker, setTracker] = useState<string>("acquiring");
  const [word, setWord] = useState<WordRef | null>(null);
  /* The furthest word heard in each ayah, for revealing hidden text. */
  const [heard, setHeard] = useState<Record<string, number>>({});
  const [marks, setMarks] = useState<Mark[]>([]);
  const live = useRef<Listening | null>(null);
  /* Each start is numbered; stop() moves the number on, so a start still opening lets go of the microphone as soon as it lands. */
  const attempt = useRef(0);
  const passageRef = useRef(passage);
  passageRef.current = passage;

  const onEvent = useCallback((e: EngineEvent) => {
    if (e.type === "position") {
      setTracker(e.state);
      /* In a passage the engine says where the reciter should be; free recitation, where they are. */
      const w = (passageRef.current && e.state === "locked" ? e.expected : null) ?? (e.state === "locked" || e.state === "ambiguous" ? e.observed[0]?.word : null) ?? null;
      if (!w) return;
      setWord(w);
      setHeard((h) => {
        const k = ayahKey(w);
        if ((h[k] ?? 0) >= w.word) return h;
        const next = { ...h, [k]: w.word };
        /* Moving into a later ayah means the earlier ones were said through. */
        const p = passageRef.current;
        if (p && w.surah === p.surah) for (let a = p.fromAyah; a < w.ayah; a++) next[`${p.surah}:${a}`] = Math.max(next[`${p.surah}:${a}`] ?? 0, 999);
        return next;
      });
    } else if (e.type === "checker") {
      const note = TAJWEED[e.errorClass];
      const kind = KIND[e.errorClass] ?? (note ? "tajweed" : undefined);
      if (!kind) return;
      setMarks((m) => {
        const rest = m.filter((x) => x.id !== e.id);
        if (e.state === "resolved" || e.state === "uncertain") return rest;
        return [...rest, { id: e.id, kind, at: e.location, confirmed: e.state === "confirmed", note }];
      });
    }
  }, []);

  const start = useCallback(async () => {
    if (live.current || !canRecite() || model.kind !== "ready") return;
    const my = ++attempt.current;
    setPhase("starting");
    setError(null);
    setWord(null);
    setHeard({});
    setMarks([]);
    setTracker("acquiring");
    try {
      const allowed = (await micPermission(true)) === "granted";
      /* Stopped while asking: stop() has already put the phase back. */
      if (my !== attempt.current) return;
      if (!allowed) return setPhase("denied");
      const l = await listen(passageRef.current, onEvent, setLevel, { tajweed: tajweedRef.current });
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
  }, [model.kind, onEvent]);

  const stop = useCallback(async () => {
    const l = live.current;
    if (!l) {
      attempt.current++;
      setLevel(0);
      setPhase((p) => (p === "starting" ? "idle" : p));
      return;
    }
    setPhase("stopping");
    await l.stop();
    live.current = null;
    setLevel(0);
    setPhase("idle");
  }, []);

  /* Leaving the screen stops the microphone. */
  useEffect(
    () => () => {
      attempt.current++;
      void live.current?.stop();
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
    tracker,
    word,
    heard,
    marks,
    /* Confirmed marks only: the ones worth showing. */
    shownMarks: marks.filter((m) => m.confirmed),
    start,
    stop,
  };
}
