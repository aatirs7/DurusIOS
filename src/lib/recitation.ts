import { useSyncExternalStore } from "react";

import { marginMs, speedOf } from "@/lib/listenSpeed";
import { audioSounding, endAudioLoop, pauseAudio, playThen, prepareSound, resumeAudio, seekAudio, setAudioRate, stopAudio, stopAudioAt, type LockCommand } from "@/lib/wordAudio";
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
  /* The ayah has been recited and its translation is being spoken. */
  speaking?: boolean;
};

/* An ayah's own file, or its part of a longer recording. */
export type AyahSource = (ayah: number) => Promise<string | Cut | null>;

const OWNER = "recitation";
let state: Recitation | null = null;
let run = 0;
/* Paused between two sounds: the next one, ready to start on resume. */
let pending: (() => void) | null = null;
/* The run is one ayah repeated by the player itself, which only repeats at speed 1: how to start it again when another speed is chosen. */
let relap: (() => void) | null = null;
/* The translation aloud was turned on, off or to another voice: the run goes on from where it is (owner, 29 Dec: it began again). */
let revoice: (() => void) | null = null;
/* One ayah on or back, for the lock screen and AirPods. */
let hop: ((by: 1 | -1) => void) | null = null;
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
/* Whether this ayah's translation is being spoken. */
export function useSpeaking(surah: number, ayah: number): boolean {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => !!state?.speaking && state.surah === surah && state.ayah === ayah,
    () => false,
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

/* Told whenever what is being recited changes. */
export function onRecitation(f: (at: Recitation | null) => void): () => void {
  const tell = () => f(state);
  listeners.add(tell);
  return () => void listeners.delete(tell);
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

/*
  Where an ayah taken out of a longer recording is over, given where the next
  begins (owner, 28 Dec: the next one was heard starting). In nine reciters the
  next ayah is heard from about its mark on, for one of them from up to 0.14 s
  before it, so it stops ahead of that. Never before its own last word is over,
  as marked, unless that runs up to the mark itself.
*/
const CLEAR_MS = 200;
export function endOf(nextStart: number, words?: number[] | null): number {
  if (!Number.isFinite(nextStart)) return Infinity;
  let said = 0;
  for (let i = 0; i < (words?.length ?? 0); i += 3) said = Math.max(said, words![i + 2]);
  return Math.max(nextStart - CLEAR_MS, Math.min(said, nextStart - TURN_EARLY_MS));
}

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
  /*
    Said after each ayah, always at its own speed: the translation, spoken
    (owner, 28 Dec), in the voice chosen at that moment. null: nothing for
    this ayah. While `aloud` says there is a voice the surah goes ayah by
    ayah, since nothing can be said in the middle of one recording; both are
    asked again when the choice changes. Without `aloud` it is always said.
  */
  after?: (ayah: number) => Promise<string | null>;
  aloud?: () => Promise<boolean>;
  /* Came to its end by itself: not stopped, not interrupted, not failed. */
  onDone?: () => void;
};

/* Turn back just before the next ayah is heard, and how long a turn may take before it is asked for again. */
const TURN_EARLY_MS = 80;
const TURN_WAIT_MS = 1500;

/* Translations that never came before they are left out for the rest of the run. */
const AFTER_TRIES = 2;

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
  const { intro, whole, only, words, after, aloud, onDone } = extras;
  const my = ++run;
  pending = null;
  /* The first word is lit while the sound is on its way. */
  word = 1;
  set({ mode, surah, ayah: intro ? 0 : from, from, last, playing: true });
  const loop = mode === "loop";
  /* One ayah's own file is repeated by the player itself, but the player repeats at speed 1: at any other speed it is started again from here. */
  const itself = () => loop && last === from && recitationSpeed() === 1 && !voice;
  const again = () => playRecitation(mode, surah, from, last, source, extras);
  /* The translation is being said after each ayah; `spoke`: it has been, at some point of this run. */
  let voice = !!after && !aloud;
  let spoke = false;
  let lost = 0;
  /* The surah's one recording, once it is here; `dead`: it stopped coming. */
  let recording: WholeSurah | null = null;
  let dead = false;
  let asked: Promise<WholeSurah | null> | null = null;
  const getWhole = () =>
    (asked ??= (whole ? whole().catch(() => null) : Promise.resolve(null)).then((w) => {
      if (!w) asked = null;
      return (recording = w);
    }));
  const fits = (w: WholeSurah | null, first: number): w is WholeSurah => !!w && !dead && w.starts.length >= last && (first === 1 || w.seek);
  /* What is sounding: an ayah's own sound, its translation, or the one recording. */
  let now: "ayah" | "said" | "whole" | null = null;
  /* Moves on with every sound, so the end of one already left is let go. */
  let turn = 0;
  /* Moved by a button: places still reported from where it was are let go for a moment. */
  let moved: { from: number; to: number; at: number } | null = null;
  relap = null;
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
    if (state && (state.ayah !== ayah || !state.playing || state.speaking)) set({ ...state, ayah, playing: true, speaking: undefined });
  };

  const step = async (ayah: number) => {
    const mine = turn;
    const sound = await source(ayah).catch(() => null);
    if (my !== run || mine !== turn) return;
    /* A voice with no files of its own, whose translation was turned off while this was asked for. */
    if (!sound && spoke && !voice && fits(recording, ayah)) return whenPlaying(() => playWhole(recording!, ayah));
    if (!sound) return end();
    if (state && !state.playing) set({ ...state, ayah, speaking: undefined });
    whenPlaying(() => begin(ayah, sound));
  };
  /* A file, or a part of a recording, once; `over` is called at its end. */
  const playOnce = (sound: string | Cut, over: () => void, more: { loop?: boolean; onTime?: (ms: number) => void } = {}): boolean => {
    const rate = recitationSpeed();
    if (typeof sound === "string") return playThen(sound, over, owner, { ...more, rate });
    /* A part is over once; what is still reported after that is let go. */
    let ended = false;
    const go = () => {
      if (ended || my !== run) return;
      ended = true;
      /* Held, not stopped: stopping gives up the player, and this run with it. */
      pauseAudio();
      over();
    };
    return playThen(sound.url, go, owner, {
      fromMs: sound.fromMs || undefined,
      rate,
      onTime: (ms) => (ended ? undefined : more.onTime?.(ms)),
      ...(Number.isFinite(sound.toMs) ? { stopAt: { ms: sound.toMs, onStop: go } } : {}),
    });
  };
  /* Follows the words of an ayah's own file. */
  const follow = (ayah: number) => {
    const times = words?.(ayah);
    setWord(wordAt(times, 0));
    return times?.length ? { onTime: (ms: number) => void (my === run && state?.ayah === ayah && setWord(wordAt(times, ms, recitationSpeed()))) } : {};
  };
  const next = (ayah: number) => {
    if (my !== run) return;
    turn++;
    now = null;
    const to = ayah < last ? ayah + 1 : loop ? from : null;
    if (to === null) return done();
    /* The translation was turned off on the way: back into the one recording, which does not cut between ayahs. */
    if (!spoke || voice || !whole) return void step(to);
    const mine = turn;
    const go = (w: WholeSurah | null) => {
      if (my !== run || mine !== turn) return;
      if (voice || !fits(w, to)) return void step(to);
      if (state && !state.playing) set({ ...state, ayah: to, speaking: undefined });
      whenPlaying(() => playWhole(w, to));
    };
    if (recording || !only) go(recording);
    else void getWhole().then(go);
  };
  /* What is due next loads while this plays. */
  const ready = (coming: Promise<string | Cut | null>) =>
    void coming.then((s) => (s && my === run ? prepareSound(typeof s === "string" ? s : s.url) : undefined)).catch(() => undefined);
  const readyAyah = (ayah: number) => {
    if (ayah < last || (loop && !itself())) ready(source(ayah < last ? ayah + 1 : from));
  };
  const begin = (ayah: number, sound: string | Cut) => {
    if (my !== run) return;
    at(ayah);
    const mine = ++turn;
    now = "ayah";
    const alone = itself();
    relap = alone ? again : null;
    const ok = playOnce(sound, () => void (mine === turn && over(ayah)), { ...(alone ? { loop: true } : {}), ...follow(ayah) });
    if (!ok) return end();
    readyNext(ayah);
  };
  const translation = (ayah: number) => (voice && after && lost < AFTER_TRIES ? after(ayah).catch(() => null) : null);
  /* What follows the ayah being heard: its translation, or the next ayah. */
  const readyNext = (ayah: number) => {
    const said = translation(ayah);
    if (said) void said.then((url) => (url ? ready(said) : my === run && readyAyah(ayah)));
    else readyAyah(ayah);
  };
  /* The Arabic of an ayah is over. */
  const over = (ayah: number) => {
    if (my !== run) return;
    const said = translation(ayah);
    if (said) void speak(ayah, said);
    else next(ayah);
  };
  /* The translation of an ayah just recited: no Arabic word is lit, and its speed is its own. */
  const speak = async (ayah: number, said: Promise<string | null>) => {
    const mine = ++turn;
    now = "said";
    const url = await said;
    if (my !== run || mine !== turn) return;
    if (!url || !voice) return next(ayah);
    whenPlaying(() => {
      if (my !== run || mine !== turn || !state) return;
      word = 0;
      set({ ...state, speaking: true });
      const ok = playThen(url, () => void (mine === turn && next(ayah)), owner, {
        rate: 1,
        /* It is not coming (offline, or taken away): the recitation goes on. */
        onStall: () => {
          if (mine !== turn) return;
          lost++;
          next(ayah);
        },
      });
      if (!ok) return end();
      readyAyah(ayah);
    });
  };

  const playWhole = (w: WholeSurah, first = from) => {
    if (my !== run) return;
    const mine = ++turn;
    now = "whole";
    relap = null;
    at(first);
    setWord(wordAt(w.words?.[first - 1], 0));
    /* Where to stop or go back: the next ayah's start, or the end of the recording. */
    const next = last < w.starts.length ? w.starts[last] : Infinity;
    /* When it last went back; the old place can still be reported for a moment after. */
    let turned = 0;
    const finish = () => {
      if (my !== run || mine !== turn) return;
      if (voice) over(state?.ayah || last);
      else if (loop) playWhole(w);
      else done();
    };
    const ok = playThen(w.url, finish, owner, {
      fromMs: w.starts[first - 1] || undefined,
      rate: recitationSpeed(),
      /* Only this much was asked for. */
      ...(!loop && next !== Infinity ? { stopAt: ownEnd(w) } : {}),
      onTime: (ms) => {
        if (my !== run || mine !== turn || !state) return;
        if (moved) {
          const there = ms >= moved.from - 400 && ms < moved.to;
          if (!there && Date.now() - moved.at < TURN_WAIT_MS) return;
          moved = null;
        }
        const speed = recitationSpeed();
        if (ms < turnAt(next, speed)) turned = 0;
        else if (loop && !voice) {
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
        if (my !== run || mine !== turn) return;
        dead = true;
        void step(state?.ayah || from);
      },
    });
    if (!ok) end();
  };
  /* Where the one recording stops by itself: at the end of what was asked for. */
  const ownEnd = (w: WholeSurah) => {
    if (loop || last >= w.starts.length) return undefined;
    const mine = turn;
    return {
      ms: endOf(w.starts[last], w.words?.[last - 1]),
      onStop: () => {
        if (my !== run || mine !== turn) return;
        stopAudio();
        done();
      },
    };
  };
  /* With a translation to say: at the end of the ayah it is in. */
  const ayahEnd = (w: WholeSurah, ayah: number) => {
    const until = w.starts[ayah];
    if (until === undefined) return undefined;
    const mine = turn;
    return {
      ms: endOf(until, w.words?.[ayah - 1]),
      onStop: () => {
        if (my !== run || mine !== turn) return;
        pauseAudio();
        over(ayah);
      },
    };
  };

  let asks = 0;
  const change = async () => {
    const ask = ++asks;
    if (!aloud) return;
    const on = usePrefs.getState().spoken ? await aloud().catch(() => false) : false;
    if (my !== run || ask !== asks) return;
    voice = on;
    if (on) {
      spoke = true;
      lost = 0;
    }
    const ayah = state?.ayah ?? 0;
    /* Its basmala is playing, or its first sound is on its way: what comes next asks. */
    if (!now || ayah === 0) return;
    if (now === "said") {
      /* Another voice says it instead; turned off, the recitation goes on at once. */
      pauseAudio();
      if (pending) pending = null;
      if (on) over(ayah);
      else next(ayah);
    } else if (now === "whole") {
      if (recording) stopAudioAt(on ? ayahEnd(recording, ayah) : ownEnd(recording));
      if (on) readyNext(ayah);
    } else {
      if (on && relap) {
        relap = null;
        endAudioLoop();
      }
      if (on) return readyNext(ayah);
      if (!whole) return readyAyah(ayah);
      const w = await getWhole();
      if (my !== run || ask !== asks) return;
      if (fits(w, 2)) prepareSound(w.url);
      else readyAyah(ayah);
    }
  };
  revoice = () => void change();

  hop = (by) => {
    if (my !== run || !state) return;
    const here = state.ayah;
    /* The basmala before it: on, to the first ayah. */
    if (here === 0 && by < 0) return;
    let to = here === 0 ? from : here + by;
    if (to > last) {
      if (!loop) return;
      to = from;
    } else if (to < from) to = loop ? last : from;
    pending = null;
    const w = fits(recording, to) ? recording : null;
    if (now === "whole" && w?.seek) {
      moved = { from: w.starts[to - 1], to: w.starts[to] ?? Infinity, at: Date.now() };
      word = wordAt(w.words?.[to - 1], 0);
      set({ ...state, ayah: to, playing: true });
      stopAudioAt(voice ? ayahEnd(w, to) : ownEnd(w));
      seekAudio(w.starts[to - 1]);
      resumeAudio();
      return;
    }
    turn++;
    now = null;
    pauseAudio();
    word = 1;
    set({ ...state, ayah: to, playing: true, speaking: undefined });
    if (w && !voice) playWhole(w, to);
    else void step(to);
  };

  const start = async () => {
    if (aloud && usePrefs.getState().spoken) await change();
    if (my !== run) return;
    /* At hand if the translation is turned off on the way. */
    if (whole && voice) void getWhole();
    const wholeSoon = whole && !voice
      ? (only ? getWhole() : Promise.race([getWhole(), new Promise<null>((r) => setTimeout(() => r(null), WHOLE_WAIT_MS))])).then((w) => (fits(w, from) ? w : null))
      : Promise.resolve(null);
    const opening = intro ? await intro().catch(() => null) : null;
    /* `turn` has moved on: a button already took it further. */
    if (my !== run || turn) return;
    const main = async () => {
      const w = await wholeSoon;
      if (my !== run || turn) return;
      whenPlaying(() => (w && !voice ? playWhole(w) : void step(from)));
    };
    if (!opening) return void main();
    whenPlaying(() => {
      if (turn) return;
      if (!playOnce(opening, () => void main(), follow(0))) return end();
      /* What follows the basmala loads while it plays. */
      ready(wholeSoon.then((w) => w?.url ?? source(from)));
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

/* A button on the lock screen or AirPods. After a phone call the sound has stopped though nobody paused it here, so play starts it again. */
export function recitationCommand(c: LockCommand) {
  if (!state) return;
  if (c === "next" || c === "previous") return hop?.(c === "next" ? 1 : -1);
  if (c === "pause" || (c === "toggle" && state.playing && audioSounding())) return pauseRecitation();
  if (state.playing) resumeAudio();
  else resumeRecitation();
}

/* A new speed chosen while something plays, or is paused: it goes on from where it is. */
usePrefs.subscribe((now, was) => {
  /* A translation keeps its own speed; the next ayah takes the new one. */
  if (now.listenSpeed === was.listenSpeed || !state || state.speaking) return;
  const speed = speedOf(now.listenSpeed);
  if (!relap || speed === 1) return setAudioRate(speed);
  const paused = !state.playing;
  relap();
  if (paused) pauseRecitation();
});

usePrefs.subscribe((now, was) => {
  if (now.spoken !== was.spoken && state) revoice?.();
});

/* Stop, and forget the run. Safe to call when nothing is playing. */
export function stopRecitation() {
  run++;
  pending = null;
  stopAudio();
  if (state) set(null);
}
