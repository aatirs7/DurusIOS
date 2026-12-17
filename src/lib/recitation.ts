import { useSyncExternalStore } from "react";

import { pauseAudio, playThen, prepareSound, resumeAudio, seekAudio, stopAudio } from "@/lib/wordAudio";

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
  /* "ayah" plays one ayah and stops; "surah" plays on to `last`; "loop" repeats `from` to `last` until stopped. */
  mode: "ayah" | "surah" | "loop";
  surah: number;
  /* 0 while the basmala before ayah 1 plays. */
  ayah: number;
  from: number;
  last: number;
  playing: boolean;
};

export type AyahSource = (ayah: number) => Promise<string | null>;

const OWNER = "recitation";
let state: Recitation | null = null;
let run = 0;
/* Paused between two sounds: the next one, ready to start on resume. */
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

/* A whole surah as one recording: where each ayah starts in it, in milliseconds, and whether it can be started part way. */
export type WholeSurah = { url: string; starts: number[]; seek: boolean };

export type RecitationExtras = {
  /* Played once before the first ayah: the basmala before a surah's ayah 1 (owner, 16 Dec). Skipped if it cannot be had. */
  intro?: () => Promise<string | null>;
  /*
    The surah as one recording (owner, 17 Dec: it was cutting from ayah to
    ayah). The single-ayah files end mid-echo, so however fast they follow one
    another it is heard. Used whenever it can be had; otherwise, or if it
    stops coming (offline), it goes on ayah by ayah from where it is.
  */
  whole?: () => Promise<WholeSurah | null>;
};

/* Turn back just before the next ayah is heard, and how long a turn may take before it is asked for again. */
const TURN_EARLY_MS = 80;
const TURN_WAIT_MS = 1500;

/* How long to wait for the whole surah's link before starting ayah by ayah. */
const WHOLE_WAIT_MS = 2500;

/*
  Play `from` to `last` of a surah. While the basmala before ayah 1 plays,
  the state's ayah is 0 (owner, 17 Dec: the basmala was heard with ayah 1 lit).
  Mode "loop" plays `from` to `last` over and over until stopped (owner, 17
  Dec: one ayah, or any run of them); a run goes back inside the surah's one
  recording, so it does not cut between its ayahs.
*/
export function playRecitation(mode: Recitation["mode"], surah: number, from: number, last: number, source: AyahSource, extras: RecitationExtras = {}) {
  const { intro, whole } = extras;
  const my = ++run;
  pending = null;
  set({ mode, surah, ayah: intro ? 0 : from, from, last, playing: true });
  const around = mode === "loop" && last > from;
  const end = () => {
    if (my !== run) return;
    run++;
    set(null);
  };
  const owner = {
    id: OWNER,
    /* Something else took the player (a word, the microphone, another screen). */
    onLost: () => {
      if (my !== run) return;
      run++;
      set(null);
    },
  };
  /* Paused while a link was on its way: what comes next waits for resume. */
  const whenPlaying = (go: () => void) => {
    if (my !== run) return;
    if (state && !state.playing) pending = go;
    else go();
  };
  const at = (ayah: number) => {
    if (state && (state.ayah !== ayah || !state.playing)) set({ ...state, ayah, playing: true });
  };

  const step = async (ayah: number) => {
    const url = await source(ayah).catch(() => null);
    if (my !== run) return;
    if (!url) return end();
    if (state && !state.playing) set({ ...state, ayah });
    whenPlaying(() => begin(ayah, url));
  };
  const begin = (ayah: number, url: string) => {
    if (my !== run) return;
    at(ayah);
    const ok = playThen(url, () => (my !== run ? undefined : ayah < last ? void step(ayah + 1) : around ? void step(from) : end()), owner, mode === "loop" && !around ? { loop: true } : undefined);
    if (!ok) return end();
    /* The next ayah loads while this one plays. */
    if (ayah < last || around)
      void source(ayah < last ? ayah + 1 : from)
        .then((next) => (next && my === run ? prepareSound(next) : undefined))
        .catch(() => undefined);
  };

  const playWhole = (w: WholeSurah) => {
    if (my !== run) return;
    at(from);
    /* Where a repeated run ends: the next ayah's start, or the end of the recording. */
    const until = around && last < w.starts.length ? w.starts[last] - TURN_EARLY_MS : Infinity;
    /* When it last went back; the old place can still be reported for a moment after. */
    let turned = 0;
    const ok = playThen(w.url, () => (around && my === run ? playWhole(w) : end()), owner, {
      fromMs: w.starts[from - 1] || undefined,
      onTime: (ms) => {
        if (my !== run || !state) return;
        if (ms >= until) {
          if (Date.now() - turned < TURN_WAIT_MS) return;
          turned = Date.now();
          set({ ...state, ayah: from });
          return seekAudio(w.starts[from - 1] ?? 0);
        }
        let a = state.ayah;
        while (a < last && ms >= w.starts[a]) a++;
        if (a !== state.ayah) set({ ...state, ayah: a });
      },
      onStall: () => {
        if (my === run) void step(state?.ayah || from);
      },
    });
    if (!ok) end();
  };

  const start = async () => {
    const wholeSoon = whole
      ? Promise.race([whole().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), WHOLE_WAIT_MS))]).then((w) =>
          w && w.starts.length >= last && (from === 1 || w.seek) ? w : null,
        )
      : Promise.resolve(null);
    const introUrl = intro ? await intro().catch(() => null) : null;
    if (my !== run) return;
    const main = async () => {
      const w = await wholeSoon;
      if (my !== run) return;
      if (w) whenPlaying(() => playWhole(w));
      else void step(from);
    };
    if (!introUrl) return void main();
    whenPlaying(() => {
      if (!playThen(introUrl, () => void main(), owner)) return end();
      /* What follows the basmala loads while it plays. */
      void wholeSoon
        .then((w) => w?.url ?? source(from))
        .then((next) => (next && my === run ? prepareSound(next) : undefined))
        .catch(() => undefined);
    });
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
    set({ ...state, playing: true });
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
