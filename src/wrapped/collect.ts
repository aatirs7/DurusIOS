import { coverageFor } from "@/data/wordsMap";
import { WORDS } from "@/data/wordsContent";
import { useBarakah } from "@/state/barakah";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { useSession } from "@/state/session";
import { useTimeSpent } from "@/state/timeSpent";
import { useWordsKnown } from "@/state/wordsKnown";

import { figuresOf, type Figures } from "./figures";

/* Everything the story reads has come back from the phone's storage. */
export function ready(): boolean {
  return [usePrefs, useQuranStatus, useTimeSpent, useBarakah, useSession].every((s) => s.getState()._hydrated);
}

export function myFigures(): Figures {
  const { known, taught, started } = useWordsKnown.getState();
  const c = started && known.length > 0 ? coverageFor(known, taught) : null;
  return figuresOf({
    readLog: usePrefs.getState().readLog ?? {},
    spent: useTimeSpent.getState().days,
    passedAt: useQuranStatus.getState().passedAt ?? {},
    barakah: useBarakah.getState().events,
    words: known.length,
    share: c ? c.known / c.total : 0,
    began: [useSession.getState().onboardedAt, useBarakah.getState().since, useTimeSpent.getState().since],
  });
}

export const lightFigures = (): Figures => figuresOf({ readLog: {}, spent: {}, passedAt: {}, barakah: [], words: 0, share: 0, began: ["2026-12-28"] });

const byFreq = () => [...WORDS.lemmas].sort((a, b) => b.freq - a.freq);

/* The most frequent of the words they know, as written in the Quran. */
export function knownFaces(max: number): string[] {
  const known = new Set(useWordsKnown.getState().known);
  return byFreq().filter((l) => known.has(l.cardId)).slice(0, max).map((l) => l.face);
}

/* The ten most frequent words Durus teaches, and how much of the Quran's text they are. */
export function tenCommon(): { faces: string[]; percent: number } {
  const ten = byFreq().slice(0, 10);
  const c = coverageFor(ten.map((l) => l.cardId), []);
  return { faces: ten.map((l) => l.face), percent: c ? Math.floor((c.known / c.total) * 100) : 0 };
}
