import type { TextStyle } from "react-native";

import { usePrefs } from "@/state/prefs";
import { useFontsReady } from "@/theme/lazyFonts";

/*
  The written translation while one is spoken after each ayah: the one the
  voice reads, so what is read is what is heard (owner, 28 Dec). The
  reader's own choice is kept, and is back when the voice is turned off.
  Which text each voice reads was checked against its recordings.
*/
const READS: Record<string, number> = { en: 20, ur: 234 };

export const writtenFor = (st: { translationId?: number; spoken?: string }) => READS[st.spoken ?? ""] ?? st.translationId ?? 20;
export const useTranslationId = () => usePrefs(writtenFor);

/* A translation chosen by hand wins: a voice that reads another one is turned off. */
export function chooseTranslation(id: number): void {
  const st = usePrefs.getState();
  st.setTranslationId(id);
  if (st.spoken && READS[st.spoken] !== id) st.setSpoken(undefined);
}

/* Urdu runs from the right, in a face that has its letters. null for any other text. */
const FACE = "NotoNaskhArabic_400Regular";
const LETTERS = /[\u0600-\u06ff]/;
export function useUrdu(text: string | null | undefined): TextStyle | null {
  const urdu = !!text && LETTERS.test(text.slice(0, 40));
  const ready = useFontsReady(urdu ? [FACE] : []);
  return urdu ? { ...(ready ? { fontFamily: FACE } : {}), fontSize: 18, lineHeight: 36, writingDirection: "rtl", textAlign: "right" } : null;
}
