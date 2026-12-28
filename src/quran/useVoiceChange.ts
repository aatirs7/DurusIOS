import { useEffect, useRef } from "react";

import { getRecitation, type Recitation } from "@/lib/recitation";
import { usePrefs } from "@/state/prefs";

/* Going round the voices passes through others on the way: only the one it stops at is started. */
export const SETTLE_MS = 500;

/*
  Another reciter, or a spoken translation, chosen while listening: `again`
  goes on from the same ayah in it. One ayah by itself starts again for a
  translation only: for a reciter it may be the sample in their list.
*/
export function useVoiceChange(again: (at: Recitation) => void): void {
  const reciter = usePrefs((st) => st.reciterId ?? 7);
  const spoken = usePrefs((st) => st.spoken);
  const heard = useRef({ reciter, spoken });
  const act = useRef(again);
  act.current = again;
  useEffect(() => {
    const was = heard.current;
    if (was.reciter === reciter && was.spoken === spoken) return;
    const id = setTimeout(() => {
      heard.current = { reciter, spoken };
      const at = getRecitation();
      if (at && (at.mode !== "ayah" || was.spoken !== spoken)) act.current(at);
    }, SETTLE_MS);
    return () => clearTimeout(id);
  }, [reciter, spoken]);
}
