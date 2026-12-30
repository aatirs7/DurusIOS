import { useEffect, useRef } from "react";

import { getRecitation, type Recitation } from "@/lib/recitation";
import { usePrefs } from "@/state/prefs";

/* Going down the reciters passes through others on the way: only the one it stops at is started. */
export const SETTLE_MS = 500;

/*
  Another reciter chosen while listening: `again` goes on from the same ayah
  in that voice. Not for one ayah by itself, which may be the sample in their
  list. The spoken translation needs none of this: the recitation takes it up
  where it is (src/lib/recitation.ts).
*/
export function useVoiceChange(again: (at: Recitation) => void): void {
  const reciter = usePrefs((st) => st.reciterId ?? 7);
  const heard = useRef(reciter);
  const act = useRef(again);
  act.current = again;
  useEffect(() => {
    if (heard.current === reciter) return;
    const id = setTimeout(() => {
      heard.current = reciter;
      const at = getRecitation();
      if (at && at.mode !== "ayah") act.current(at);
    }, SETTLE_MS);
    return () => clearTimeout(id);
  }, [reciter]);
}
