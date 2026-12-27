import { useSyncExternalStore } from "react";

import { marginMs, speedOf } from "@/lib/listenSpeed";
import { pauseAudio, playThen, prepareSound, resumeAudio, seekAudio, setAudioRate, stopAudio } from "@/lib/wordAudio";
import { usePrefs } from "@/state/prefs";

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
/* The run is one ayah repeated by the player itself, which only repeats at speed 1: how to start it again when another speed is chosen. */
let relap: (() => void) | null = null;
const listeners = new Set<() => void>();

/*
  The word being said (owner, 17 Dec: light the exact part, not the whole
  ayah), apart from the state above, so only the ayah being heard is drawn
  again as it moves. undefined: no word times for this ayah.
*/
let word: number | undefined;
const wordListeners = new Set<() => void>();
function setWord(next: number | undefined) {
  if (next === word) return;
  word = next;
  for (const f of wordListeners) f();
}
/* The word being said in this ayah, counted from 1 as Quran Foundation does; undefined when it is not playing or has no word times. */
export function useRecitedWord(surah: number, ayah: number): number | undefined {
  return useSyncExternalStore(
    (f) => {
      wordListeners.add(f);
      listeners.add(f);
      return () => {
        wordListeners.delete(f);
        listeners.delete(f);
      };
    },
    () => (state && state.surah === surah && state.ayah === ayah ? word : undefined),
    () => undefined,
  );
}
/* The same for something outside React (the mushaf's words): told at once, then at every word. Returns a way to stop. */
export function watchRecitedWord(f: (at: Recitation | null, word: number | undefined) => void): () => void {
  const tell = () => f(state, word);
  wordListeners.add(tell);
  listeners.add(tell);
  tell();
  return () => {
    wordListeners.delete(tell);
    listeners.delete(tell);
  };
}
/* Lit a touch before it is heard rather than after. */
const LEAD_MS = 60;
/*
  The word said at this moment. `words` is flat: word, from, to, and again for a phrase gone back to.
  `ms` is the place in the recording, which is the same at any speed; only the touch before grows when it plays faster.
*/
export function wordAt(words: number[] | null | undefined, ms: number, speed = 1): number | undefined {
  if (!words?.length) return undefined;
  const lead = marginMs(LEAD_MS, speed);
  let w = words[0];
  for (let i = 0; i < words.length && words[i + 1] <= ms + lead; i += 3) w = words[i];
  return w;
}

/* How fast recitations play: the listener's choice (18 Dec), for every recitation and nothing else. */
export const recitationSpeed = (): number => speedOf(usePrefs.getState().listenSpeed);
/* Where to turn back or stop before `ms` of a recording, at this speed. */
export const turnAt = (ms: number, speed: number): number => ms - marginMs(TURN_EARLY_MS, speed);

/* Quran Foundation's word times for one ayah's file, flat as in wordAt. */
export function fileTimes(segments: [number, number, number, number][] | null | undefined): number[] {
  return (segments ?? []).flatMap(([, w, from, to]) => [w, from, to]);
}
/* Those times, if their words are the ones on the page: in four ayahs Quran Foundation writes two words as one, so the count is off. */
export function timesFor(times: number[] | null | undefined, words: number): number[] {
  let top = 0;
  for (let i = 0; i < (times?.length ?? 0); i += 3) top = Math.max(top, times![i]);
  return top === words ? times! : [];
}

function set(next: Recitation | null) {
  state = next;
  if (!next) word = undefined;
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
export type WholeSurah = { url: string; starts: number[]; seek: boolean; words?: number[][] };

/* A part of a longer recording. */
export type Cut = { url: string; fromMs: number; toMs: number };

export type RecitationExtras = {
  /* Played once before the first ayah: the basmala before a surah's ayah 1 (owner, 16 Dec). Skipped if it cannot be had. */
  intro?: () => Promise<string | Cut | null>;
  /*
    The surah as one recording (owner, 17 Dec: it was cutting from ayah to
    ayah). The single-ayah files end mid-echo, so however fast they follow one
    another it is heard. Used whenever it can be had; otherwise, or if it
    stops coming (offline), it goes on ayah by ayah from where it is.
  */
  whole?: () => Promise<WholeSurah | null>;
  /* There are no files ayah by ayah in this voice: the recording is waited for, however long it takes. */
  only?: boolean;
  /* Each word's times in an ayah's own file, flat as in wordAt; ayah 0 is the basmala. */
  words?: (ayah: number) => number[] | null | undefined;
  /* Came to its end by itself: not stopped, not interrupted, not failed. */
  onDone?: () => void;
};

/* Turn back just before the next ayah is heard, and how long a turn may take before it is asked for again. */
const TURN_EARLY_MS = 80;
const TURN_WAIT_MS = 1500;

/* A cut's end already stops short by that much (ayahCut in src/quran/listen.ts): only what a faster speed adds is taken off. */
export const cutEnd = (toMs: number, speed: number): number => toMs - (marginMs(TURN_EARLY_MS, speed) - TURN_EARLY_MS);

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
  const { intro, whole, only, words, onDone } = extras;
  const my = ++run;
  pending = null;
  /* The first word is lit while the sound is on its way. */
  word = 1;
  set({ mode, surah, ayah: intro ? 0 : from, from, last, playing: true });
  const loop = mode === "loop";
  /* One ayah's own file is repeated by the player itself, but the player repeats at speed 1: at any other speed it is started again from here. */
  const around = loop && (last > from || recitationSpeed() !== 1);
  relap = loop && !around ? () => playRecitation(mode, surah, from, last, source, extras) : null;
  const end = () => {
    if (my !== run) return;
    run++;
    set(null);
  };
  const done = () => {
    if (my !== run) return;
    end();
    onDone?.();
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
  /* Follows the words of an ayah's own file. */
  const follow = (ayah: number) => {
    const times = words?.(ayah);
    setWord(wordAt(times, 0));
    return times?.length ? { onTime: (ms: number) => void (my === run && state?.ayah === ayah && setWord(wordAt(times, ms, recitationSpeed()))) } : {};
  };
  const begin = (ayah: number, url: string) => {
    if (my !== run) return;
    at(ayah);
    const ok = playThen(url, () => (my !== run ? undefined : ayah < last ? void step(ayah + 1) : around ? void step(from) : done()), owner, { ...(loop && !around ? { loop: true } : {}), ...follow(ayah), rate: recitationSpeed() });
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
    setWord(wordAt(w.words?.[from - 1], 0));
    /* Where to stop or go back: the next ayah's start, or the end of the recording. */
    const next = last < w.starts.length ? w.starts[last] : Infinity;
    /* When it last went back; the old place can still be reported for a moment after. */
    let turned = 0;
    const ok = playThen(w.url, () => (loop && my === run ? playWhole(w) : done()), owner, {
      fromMs: w.starts[from - 1] || undefined,
      rate: recitationSpeed(),
      onTime: (ms) => {
        if (my !== run || !state) return;
        const speed = recitationSpeed();
        if (ms < turnAt(next, speed)) turned = 0;
        else {
          if (!loop) {
            /* Only this much was asked for. */
            stopAudio();
            return done();
          }
          if (Date.now() - turned < TURN_WAIT_MS) return;
          turned = Date.now();
          setWord(wordAt(w.words?.[from - 1], 0));
          set({ ...state, ayah: from });
          return seekAudio(w.starts[from - 1] ?? 0);
        }
        let a = state.ayah;
        while (a < last && ms >= w.starts[a]) a++;
        const said = wordAt(w.words?.[a - 1], ms, speed);
        if (a !== state.ayah) {
          word = said;
          set({ ...state, ayah: a });
        } else setWord(said);
      },
      onStall: () => {
        if (my === run) void step(state?.ayah || from);
      },
    });
    if (!ok) end();
  };

  const start = async () => {
    const wholeSoon = whole
      ? (only ? whole().catch(() => null) : Promise.race([whole().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), WHOLE_WAIT_MS))])).then((w) =>
          w && w.starts.length >= last && (from === 1 || w.seek) ? w : null,
        )
      : Promise.resolve(null);
    const opening = intro ? await intro().catch(() => null) : null;
    if (my !== run) return;
    const main = async () => {
      const w = await wholeSoon;
      if (my !== run) return;
      if (w) whenPlaying(() => playWhole(w));
      else void step(from);
    };
    if (!opening) return void main();
    whenPlaying(() => {
      const lit = follow(0);
      const rate = recitationSpeed();
      if (typeof opening === "string") {
        if (!playThen(opening, () => void main(), owner, { ...lit, rate })) return end();
      } else {
        /* Its part of the recording is over once; what is still reported after that is let go. */
        let over = false;
        const go = () => {
          if (over || my !== run) return;
          over = true;
          /* Held, not stopped: stopping gives up the player, and this run with it. */
          pauseAudio();
          void main();
        };
        if (!playThen(opening.url, go, owner, { fromMs: opening.fromMs || undefined, rate, onTime: (ms) => (ms >= cutEnd(opening.toMs, recitationSpeed()) ? go() : over ? undefined : lit.onTime?.(ms)) })) return end();
      }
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

/* A new speed chosen while something plays, or is paused: it goes on from where it is. */
usePrefs.subscribe((now, was) => {
  if (now.listenSpeed === was.listenSpeed || !state) return;
  const speed = speedOf(now.listenSpeed);
  if (!relap || speed === 1) return setAudioRate(speed);
  const paused = !state.playing;
  relap();
  if (paused) pauseRecitation();
});

/* Stop, and forget the run. Safe to call when nothing is playing. */
export function stopRecitation() {
  run++;
  pending = null;
  stopAudio();
  if (state) set(null);
}
