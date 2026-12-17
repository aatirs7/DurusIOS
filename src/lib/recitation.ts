import { useSyncExternalStore } from "react";

import { pauseAudio, playThen, resumeAudio, stopAudio } from "@/lib/wordAudio";

/*
  Listening to the Quran: one ayah (the speaker in the long-press zoom) or a
  surah, ayah after ayah (the reader's Listen). One run at a time on the one
  shared player (src/lib/wordAudio.ts), so a new run, a word tapped, the
  microphone opening or Stop always ends the last run, and the screens that
  show it (the zoom's speaker, the reader's mini player) hear about it here.

  `source` turns an ayah number into what to play: the downloaded verse file
  when there is one, else the streamed recording. It is asked one ayah ahead,
  so the next link is ready before the current ayah ends.
*/

export type Recitation = {
  /* "ayah" plays one ayah and stops; "surah" plays on to `last`. */
  mode: "ayah" | "surah";
  surah: number;
  ayah: number;
  last: number;
  playing: boolean;
};

export type AyahSource = (ayah: number) => Promise<string | null>;

const OWNER = "recitation";
let state: Recitation | null = null;
let run = 0;
/* Paused between two ayahs: the next one, ready to start on resume. */
let pending: (() => void) | null = null;
const listeners = new Set<() => void>();

function set(next: Recitation | null) {
  state = next;
  for (const f of listeners) f();
}

export function getRecitation(): Recitation | null {
  return state;
}

export function useRecitation(): Recitation | null {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => state,
    () => state,
  );
}

/* Play `from` to `last` of a surah, one ayah after another. */
/* intro: played once before the first ayah (the basmala before a surah's ayah 1; owner, 16 Dec). Skipped if it cannot be had. */
export function playRecitation(mode: Recitation["mode"], surah: number, from: number, last: number, source: AyahSource, intro?: () => Promise<string | null>) {
  const my = ++run;
  pending = null;
  set({ mode, surah, ayah: from, last, playing: true });
  const end = () => {
    if (my !== run) return;
    run++;
    set(null);
  };
  const step = async (ayah: number) => {
    const url = await source(ayah).catch(() => null);
    if (my !== run) return;
    if (!url) return end();
    if (state && !state.playing) {
      /* Paused while the link was on its way: wait for resume. */
      pending = () => begin(ayah, url);
      set({ ...state, ayah });
      return;
    }
    begin(ayah, url);
  };
  const begin = (ayah: number, url: string) => {
    if (my !== run) return;
    if (state) set({ ...state, ayah, playing: true });
    const ok = playThen(url, () => (my === run && ayah < last ? void step(ayah + 1) : end()), {
      id: OWNER,
      /* Something else took the player (a word, the microphone, another screen). */
      onLost: () => {
        if (my !== run) return;
        run++;
        set(null);
      },
    });
    if (!ok) return end();
    if (ayah < last) void source(ayah + 1).catch(() => null);
  };
  const start = async () => {
    const url = intro ? await intro().catch(() => null) : null;
    if (my !== run) return;
    if (url) {
      void source(from).catch(() => null);
      const ok = playThen(url, () => (my === run ? void step(from) : undefined), {
        id: OWNER,
        onLost: () => {
          if (my !== run) return;
          run++;
          set(null);
        },
      });
      if (ok) return;
    }
    void step(from);
  };
  void start();
}

export function pauseRecitation() {
  if (!state?.playing) return;
  pauseAudio();
  set({ ...state, playing: false });
}

export function resumeRecitation() {
  if (!state || state.playing) return;
  if (pending) {
    const go = pending;
    pending = null;
    return go();
  }
  if (resumeAudio()) set({ ...state, playing: true });
}

/* Stop, and forget the run. Safe to call when nothing is playing. */
export function stopRecitation() {
  run++;
  pending = null;
  stopAudio();
  if (state) set(null);
}
