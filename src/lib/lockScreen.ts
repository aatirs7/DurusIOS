import { useEffect } from "react";

import { reciterName } from "@/quran/reciters";
import { SURAHS } from "@/quran/tanzil";
import { usePrefs } from "@/state/prefs";

import { getRecitation, onRecitation, recitationCommand, type Recitation } from "./recitation";
import { onLockCommand, setLockScreen, type LockScreen } from "./wordAudio";

/* What the lock screen says while a recitation is on: the ayah and who recites it, and which ways it can go. */
export function lockWords(at: Recitation | null, reciterId: number): LockScreen | null {
  if (!at) return null;
  const many = at.last > at.from;
  const loop = at.mode === "loop";
  return {
    title: `${SURAHS[at.surah - 1].en} ${at.surah}:${at.ayah || at.from}`,
    artist: reciterName(reciterId),
    next: many && (loop || at.ayah < at.last),
    previous: many && (loop || at.ayah > at.from),
  };
}

export function useLockScreen(): void {
  useEffect(() => {
    onLockCommand(recitationCommand);
    const show = () => setLockScreen(lockWords(getRecitation(), usePrefs.getState().reciterId ?? 7));
    const off = onRecitation(show);
    show();
    return off;
  }, []);
}
