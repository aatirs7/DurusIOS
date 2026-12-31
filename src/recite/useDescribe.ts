import { useCallback, useEffect, useRef, useState } from "react";
import { useSharedValue } from "react-native-reanimated";

import { startVoice, type Voice } from "./voice";

/*
  Saying what an ayah is about, in English, for the Recite to find page
  (owner, 31 Dec: one button for both). Dictation, as in the search bar; what
  was said is handed over once, when they stop talking or say to go.
*/
export function useDescribe(onDone: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<"permission" | "failed" | null>(null);
  const level = useSharedValue(0);
  /* Held, so start and cancel never change: the page starts listening whenever they do. */
  const loud = useRef(level);
  loud.current = level;
  const voice = useRef<Voice | null>(null);
  /* Which start this is: a stop while it is still starting makes it an old one. */
  const turn = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;

  const cancel = useCallback(() => {
    turn.current++;
    voice.current?.cancel();
    voice.current = null;
    loud.current.value = 0;
    setOn(false);
    setText("");
    setError(null);
  }, []);

  /* `free`: waited for first, since only one listener can have the microphone. */
  const start = useCallback(
    async (free?: Promise<unknown>) => {
      cancel();
      const mine = turn.current;
      setOn(true);
      let heard = "";
      await free?.catch(() => undefined);
      if (turn.current !== mine) return;
      const v = await startVoice({
        onText: (t) => {
          if (turn.current !== mine || !t) return;
          heard = t;
          setText(t);
        },
        onLevel: (l) => {
          loud.current.value = l;
        },
        onEnd: (why) => {
          if (turn.current !== mine) return;
          voice.current = null;
          loud.current.value = 0;
          setOn(false);
          if (heard.trim()) done.current(heard.trim());
          else if (why === "permission") setError("permission");
          else if (why && why !== "silence" && why !== "cancelled") setError("failed");
        },
      }).catch(() => {
        if (turn.current === mine) {
          setOn(false);
          setError("failed");
        }
        return null;
      });
      if (turn.current !== mine) v?.cancel();
      else voice.current = v;
    },
    [cancel],
  );
  /* Done talking: the last words still come before it ends. */
  const finish = useCallback(() => voice.current?.stop(), []);

  useEffect(
    () => () => {
      turn.current++;
      voice.current?.cancel();
    },
    [],
  );
  return { on, text, error, level, start, finish, cancel };
}
