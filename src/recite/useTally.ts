import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useSharedValue, type SharedValue } from "react-native-reanimated";

import { count } from "@/lib/usage";

import { micPermission } from "./mic";
import { countAloud, type Lines, type Tally, type Why } from "./tally";

/*
  Counting aloud, for a screen. Leaving the screen or the app lets go of the
  microphone. `onSaid` is called for each phrase as it is heard.
*/
export type TallyPhase = "off" | "starting" | "on" | "denied" | "error";
const SAID: Record<Why, string> = {
  interrupted: "Something else took the microphone.",
  slow: "This phone is too busy to keep up right now.",
  failed: "Listening stopped.",
};

export function useTally(onSaid: (id: string) => void): { phase: TallyPhase; error: string | null; level: SharedValue<number>; start: (lines: Lines) => Promise<void>; expect: (lines: Lines) => void; stop: () => Promise<void> } {
  const [phase, setPhase] = useState<TallyPhase>("off");
  const [error, setError] = useState<string | null>(null);
  const level = useSharedValue(0);
  const said = useRef(onSaid);
  said.current = onSaid;
  const live = useRef<Tally | null>(null);
  /* Which start this is: a stop while it is still starting makes it an old one. */
  const turn = useRef(0);
  const lines = useRef<Lines>([]);
  const alive = useRef(true);

  const stop = useCallback(async () => {
    turn.current++;
    const t = live.current;
    live.current = null;
    if (alive.current) setPhase((p) => (p === "on" || p === "starting" ? "off" : p));
    level.value = 0;
    await t?.stop();
  }, [level]);

  const start = useCallback(
    async (first: Lines) => {
      const mine = ++turn.current;
      const old = live.current;
      live.current = null;
      lines.current = first;
      setError(null);
      setPhase("starting");
      await old?.stop();
      try {
        const allowed = await micPermission(true);
        if (turn.current !== mine) return;
        if (allowed !== "granted") return setPhase("denied");
        const t = await countAloud(first, {
          said: (id) => said.current(id),
          level: (l) => {
            level.value = l;
          },
          trouble: (why) => {
            if (turn.current !== mine) return;
            void stop();
            setError(SAID[why]);
            setPhase("error");
          },
        });
        if (turn.current !== mine) return void t.stop();
        /* The page may have moved on while it started. */
        if (lines.current !== first) t.expect(lines.current);
        live.current = t;
        setPhase("on");
        count("dhikr:listen");
      } catch {
        if (turn.current !== mine) return;
        setError("Listening did not start.");
        setPhase("error");
      }
    },
    [level, stop],
  );
  const expect = useCallback((next: Lines) => {
    lines.current = next;
    live.current?.expect(next);
  }, []);

  useEffect(() => {
    alive.current = true;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") void stop();
    });
    return () => {
      alive.current = false;
      sub.remove();
      void stop();
    };
  }, [stop]);
  return { phase, error, level, start, expect, stop };
}
