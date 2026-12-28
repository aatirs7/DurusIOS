import { useEffect, useRef } from "react";

import { getRecitation, type Recitation } from "@/lib/recitation";
import { usePrefs } from "@/state/prefs";

/* Going round the voices passes through others on the way: only the one it stops at is started. */
export const SETTLE_MS = 500;

/* Another reciter, or a spoken translation, chosen while listening: `again` goes on from the same ayah in it. */
export function useVoiceChange(again: (at: Recitation) => void): void {
  const voice = usePrefs((st) => `${st.reciterId ?? 7}/${st.spoken ?? ""}`);
  const heard = useRef(voice);
  const act = useRef(again);
  act.current = again;
  useEffect(() => {
    if (heard.current === voice) return;
    const id = setTimeout(() => {
      heard.current = voice;
      const at = getRecitation();
      if (at && at.mode !== "ayah") act.current(at);
    }, SETTLE_MS);
    return () => clearTimeout(id);
  }, [voice]);
}
