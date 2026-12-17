import { requireOptionalNativeModule } from "expo";

/*
  Word audio for the Quranic Words track: the capability check, and nothing
  more yet.

  The track is listening first (spec 7.2, drill 1: listen, choose the meaning),
  but no audio module is in the current native build: package.json has no
  expo-audio or expo-av, and an over-the-air update cannot add native code.
  Requiring an uninstalled package would fail at bundle time, so this only
  ASKS whether the native side is there, and the drills run text first until
  it is.

  To switch audio on, in the next batched native build:
    1. npx expo install expo-audio (and add it to app.json plugins if needed),
    2. play wordAudioUrl(lemma.audio) from src/data/wordsContent.ts
       (Quran Foundation word-by-word audio, audio.qurancdn.com/wbw/...),
    3. set PLAYER_WIRED to true.
  Quran Foundation's rule (2026-11-20): a downloaded recording, or a word
  clipped from one, may stay on the phone for at most ONE WEEK, no exceptions,
  even offline. So store each file with its download time, delete it after
  seven days on app open, and download it again quietly in the background on
  the next open (or stream it). Clipping a word's span from verse audio with
  their timing segments is allowed.
  canPlayWordAudio() then turns drill 1 on by itself on phones with the build,
  and older binaries that take the same update stay text first.
*/
const PLAYER_WIRED = true;

let cached: boolean | null = null;

export function canPlayWordAudio(): boolean {
  if (cached !== null) return cached;
  try {
    cached = PLAYER_WIRED && requireOptionalNativeModule("ExpoAudio") !== null;
  } catch {
    cached = false;
  }
  return cached;
}

/*
  Every sound in the app goes through here: a word, a word cut from a verse
  file, an ayah, a surah played ayah after ayah. One shared player, so two
  recitations can never overlap; a new sound replaces the last one at once.

  The audio session (the owner, 14 Dec 2026: an ayah started quiet, jumped
  loud, then went quiet). iOS has one audio session for the whole app, and
  the microphone features leave it set for recording: the recitation engine
  (src/recite/mic.ts) and Apple's speech recognition both set "play and
  record" in "measurement" mode, which turns off the phone's output
  processing, and the speech recogniser leaves the session active. Playback
  used to set its mode only once, when the player was first made, without
  waiting for it, and with "mix with others", which in expo-audio changes the
  category but keeps the old mode. So a sound could start under the
  microphone's settings and change part way through.

  Now the playback mode is set again before the first sound after any
  microphone use (and the first sound of all), and the sound waits for it:
  once with "do not mix", the only path on which expo-audio puts the mode
  back to default, then with "mix with others" as before. While a microphone
  is open nothing plays, so playback never pulls the session from under it.

  The player keeps the session active between sounds. Otherwise expo-audio
  lets it go 0.1 s after every pause or finish, which can land under the next
  ayah while it is still loading.
*/
type Sub = { remove(): void };
type Player = {
  replace(src: string): void;
  seekTo(s: number, toleranceBeforeMs?: number, toleranceAfterMs?: number): Promise<void>;
  play(): void;
  pause(): void;
  addListener(e: "playbackStatusUpdate", f: (s: { didJustFinish?: boolean }) => void): Sub;
  /* Read by the end watch below; seconds. */
  currentTime?: number;
  duration?: number;
  playing?: boolean;
  isLoaded?: boolean;
  isBuffering?: boolean;
  loop?: boolean;
};
type Audio = typeof import("expo-audio");

let audioLib: Audio | null | undefined;
function lib(): Audio | null {
  if (audioLib !== undefined) return audioLib;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    audioLib = canPlayWordAudio() ? (require("expo-audio") as Audio) : null;
  } catch {
    audioLib = null;
  }
  return audioLib;
}

let player: Player | null = null;
/* A second player holding the sound due next, already loading, so it starts the moment this one ends
   (owner, 17 Dec: the recitation was cutting from ayah to ayah). It never plays until it takes over. */
let spare: { player: Player; url: string } | null = null;
/* Bumped by every new sound and every stop; a step that finds it moved on does nothing. */
let gen = 0;
let clipTimer: ReturnType<typeof setTimeout> | null = null;
let endSub: Sub | null = null;
/* A second way to notice a sound has ended (owner, 16 Dec: Listen stopped after the basmala with the
   button still on pause): the finish event does not always arrive, so the position is checked too. */
let endWatch: ReturnType<typeof setInterval> | null = null;
/* Follows where a long recording is (onTime), and notices one that never arrives (onStall). */
let timeWatch: ReturnType<typeof setInterval> | null = null;
const TIME_MS = 100;
/* Who started what is playing, and what to tell them when something else takes over. */
let owner: { id: string; onLost?: () => void } | null = null;
let micOpen = false;
/* The session needs the playback mode again (first sound, or a microphone was used). */
let dirty = true;
/* Paused by the listener: a sound still loading must not start when it lands. */
let held = false;

async function playbackMode(audio: Audio) {
  const base = { playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: false, shouldRouteThroughEarpiece: false };
  await audio.setAudioModeAsync({ ...base, interruptionMode: "doNotMix" }).catch(() => undefined);
  await audio.setAudioModeAsync({ ...base, interruptionMode: "mixWithOthers" }).catch(() => undefined);
}

/* Drop the current sound's timers and listeners; silence it unless a new sound is about to replace it. */
function halt(next: string | null, replacing: boolean) {
  gen++;
  held = false;
  if (clipTimer) clearTimeout(clipTimer);
  clipTimer = null;
  endSub?.remove();
  endSub = null;
  if (endWatch) clearInterval(endWatch);
  endWatch = null;
  if (timeWatch) clearInterval(timeWatch);
  timeWatch = null;
  if (!replacing) {
    try {
      player?.pause();
    } catch {
      /* Nothing playing. */
    }
  }
  const lost = owner;
  owner = null;
  if (lost && lost.id !== next) lost.onLost?.();
}

type Start = {
  /* Start here and stop there, in milliseconds: a word cut from a verse file. */
  fromMs?: number;
  toMs?: number;
  /* Over and over until stopped. */
  loop?: boolean;
  /* Where the sound is, in milliseconds, ten times a second while it plays. */
  onTime?: (ms: number) => void;
  /* Nothing has come for a while (offline, or the link is dead). Not called for a pause or a phone call. */
  onStall?: () => void;
  /* Called when the sound finishes on its own (not when it is stopped or replaced). */
  onEnd?: () => void;
  /* A player of a sequence (the surah player): told when another sound or a stop takes over. */
  owner?: { id: string; onLost?: () => void };
};

const STALL_MS = 7000;
const LOAD_CHECK_MS = 50;

/* Load the sound due next on the spare player. */
export function prepareSound(url: string) {
  const audio = lib();
  if (!audio || micOpen || spare?.url === url) return;
  try {
    if (spare) {
      spare.player.replace(url);
      spare.url = url;
    } else spare = { player: audio.createAudioPlayer(url, { keepAudioSessionActive: true }) as unknown as Player, url };
  } catch {
    /* It loads when its turn comes. */
  }
}

/* Start a sound. False when this build has no audio module, or a microphone is open. */
/* Whether any recitation has played since launch (the offline question asks after it). */
let played = false;
export function playedThisLaunch(): boolean {
  return played;
}

export function startSound(url: string, o: Start = {}): boolean {
  const audio = lib();
  if (!audio || micOpen) return false;
  /* The mode has to be set first: silence the old sound now rather than let it run on meanwhile. */
  halt(o.owner?.id ?? null, !dirty);
  owner = o.owner ?? null;
  const my = gen;
  const go = () => {
    if (my !== gen) return;
    try {
      if (spare && spare.url === url && player) {
        /* Already loaded on the spare: the two change places. */
        const old = player;
        player = spare.player;
        spare = { player: old, url: "" };
        old.pause();
      } else if (!player) player = audio.createAudioPlayer(url, { keepAudioSessionActive: true }) as unknown as Player;
      else {
        /* Starting part way: a playing player would start the new sound at its top by itself. */
        if (o.fromMs) player.pause();
        player.replace(url);
      }
      const p = player;
      /* Shared, so a loop left on would play the next sound for ever. */
      if (p.loop || o.loop) p.loop = o.loop === true;
      let started = false;
      const onEnd = o.onEnd;
      if (onEnd) {
        let done = false;
        let sub: Sub | null = null;
        const finish = () => {
          if (done || my !== gen) return;
          done = true;
          sub?.remove();
          if (endSub === sub) endSub = null;
          if (endWatch) clearInterval(endWatch);
          endWatch = null;
          onEnd();
        };
        try {
          sub = p.addListener("playbackStatusUpdate", (st) => {
            if (st.didJustFinish) finish();
          });
          endSub = sub;
        } catch {
          /* No status events: the watch below still notices the end. */
        }
        /* Stopped at (or within a quarter second of) its end for two checks in a row: it has finished. */
        let atEnd = 0;
        /* Loaded but still at its start and silent, though nobody paused it: play was lost, so ask again, a few
           times at most. Only at the start, so a sound iOS interrupted midway is never pushed back on. */
        let notStarted = 0;
        let nudges = 0;
        endWatch = setInterval(() => {
          if (my !== gen) return;
          const d = p.duration;
          const t = p.currentTime;
          if (held || !started || typeof d !== "number" || typeof t !== "number" || d <= 0 || p.playing) {
            atEnd = 0;
            notStarted = 0;
            return;
          }
          notStarted = t < 0.05 && d > 0.3 ? notStarted + 1 : 0;
          if (notStarted >= 2 && nudges < 5) {
            nudges++;
            notStarted = 0;
            try {
              p.play();
            } catch {
              /* Gone. */
            }
            return;
          }
          atEnd = t >= d - 0.25 ? atEnd + 1 : 0;
          if (atEnd >= 2) finish();
        }, 700);
      }
      if (o.onTime || o.onStall) {
        let idle = 0;
        timeWatch = setInterval(() => {
          if (my !== gen) return;
          if (held) idle = 0;
          else if (p.playing) {
            idle = 0;
            if (started && typeof p.currentTime === "number") o.onTime?.(p.currentTime * 1000);
          } else if (!started || p.isBuffering || p.isLoaded === false) {
            idle += TIME_MS;
            if (idle >= STALL_MS && o.onStall) {
              if (timeWatch) clearInterval(timeWatch);
              timeWatch = null;
              o.onStall();
            }
          }
        }, TIME_MS);
      }
      const begin = () => {
        if (my !== gen) return;
        started = true;
        if (held) return;
        p.play();
        played = true;
        if (o.toMs !== undefined) {
          clipTimer = setTimeout(
            () => {
              if (my !== gen) return;
              try {
                p.pause();
              } catch {
                /* Already stopped. */
              }
            },
            Math.max(200, o.toMs - (o.fromMs ?? 0) + 60),
          );
        }
      };
      /* A replaced sound starts at its beginning; only a clip needs a seek. */
      if (o.fromMs) {
        const at = o.fromMs / 1000;
        const jump = () => void p.seekTo(at, 0, 0).catch(() => undefined).then(begin);
        if (p.isLoaded !== false) jump();
        else {
          /* A streamed sound can only be moved once it has loaded. */
          const wait = setInterval(() => {
            if (my !== gen) return clearInterval(wait);
            if (p.isLoaded === false) return;
            clearInterval(wait);
            jump();
          }, LOAD_CHECK_MS);
        }
      } else begin();
    } catch {
      /* The sound could not load; nothing plays. */
    }
  };
  if (dirty) {
    void playbackMode(audio).then(() => {
      dirty = false;
      go();
    });
  } else go();
  return true;
}

export function playWordAudio(url: string | null): boolean {
  return url ? startSound(url) : false;
}

/* Any Quran Foundation recording (a word, or a whole ayah from the reader). */
export const playAudio = playWordAudio;

/*
  Play a recording and hear back when it finishes on its own (not when it is
  stopped or replaced), so a list can move to the next ayah or reset its icon.
*/
export function playThen(url: string, onEnd: () => void, owner?: Start["owner"], more?: Pick<Start, "fromMs" | "loop" | "onTime" | "onStall">): boolean {
  return startSound(url, { ...more, onEnd, owner });
}

/* Stop whatever is playing, for example when the reader's zoom closes. */
export function stopAudio() {
  halt(null, false);
}

/* Move within the sound that is playing. */
export function seekAudio(ms: number) {
  try {
    void player?.seekTo(ms / 1000, 0, 0).catch(() => undefined);
  } catch {
    /* Nothing playing. */
  }
}

/* Hold the current sound where it is, keeping its place and its end listener; a sound still loading waits. */
export function pauseAudio() {
  held = true;
  try {
    player?.pause();
  } catch {
    /* Nothing playing. */
  }
}

/* Carry on from where pauseAudio left it. */
export function resumeAudio(): boolean {
  const audio = lib();
  if (!audio || !player || micOpen) return false;
  held = false;
  const my = gen;
  const go = () => {
    if (my !== gen || held) return;
    try {
      player?.play();
    } catch {
      /* Gone. */
    }
  };
  if (dirty) {
    void playbackMode(audio).then(() => {
      dirty = false;
      go();
    });
  } else go();
  return true;
}

/*
  A microphone is opening or has closed (src/recite/mic.ts, voice.ts).
  Opening stops any sound, and nothing plays until it closes; after it, the
  next sound sets the playback mode again.
*/
export function setMicOpen(open: boolean) {
  if (open) halt(null, false);
  micOpen = open;
  dirty = true;
}

/*
  One word cut from a verse recording (Quran Foundation's timing segments),
  for verse files downloaded for offline listening: seek to the word, then
  play, and pause at its end. Allowed by Quran Foundation as a Derived Material.
*/
export function playClip(uri: string, fromMs: number, toMs: number): boolean {
  return startSound(uri, { fromMs, toMs });
}
