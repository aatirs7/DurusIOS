import { requireOptionalNativeModule } from "expo";
import { Asset } from "expo-asset";
import { Platform } from "react-native";

import { clockMs } from "./listenSpeed";
import { nextBuild } from "./nextBuild";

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
  volume?: number;
  /* Speed, keeping the pitch (expo-audio corrects it unless told not to). */
  setPlaybackRate?(rate: number, pitchCorrectionQuality?: "low" | "medium" | "high"): void;
  playbackRate?: number;
  setActiveForLockScreen?(active: boolean, about?: object, options?: object): void;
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
/* The stop is timed from this close, and the sound fades over the last of it. */
const STOP_NEAR_MS = 350;
const FADE_MS = 120;
const FADE_STEP_MS = 20;
/*
  Speed (18 Dec). Each native player keeps the speed it was last given, for
  every sound after, so it is said again for each sound: a recitation's own,
  and 1 for everything else (a word, a clip, a test). The pitch is kept by
  the player; "high" is its best way of doing so, set per sound, which is why
  a speed other than 1 is said again even when the player already has it.
*/
const RATE_QUALITY = "high" as const;
const rates = new WeakMap<Player, number>();
/* The speed of the sound that is playing. */
let rate = 1;
/* The native side goes back to 1 by itself in a few places (a sound repeated by the player, one replaced while playing, the media services restarting): looked for, and put right. */
let rateWatch: ReturnType<typeof setInterval> | null = null;
let stopWatch: ReturnType<typeof setInterval> | null = null;
function loud(p: Player, volume: number) {
  try {
    if ((p.volume ?? 1) !== volume) p.volume = volume;
  } catch {
    /* It plays as it is. */
  }
}
const RATE_CHECK_MS = 250;
function setRate(p: Player, next: number, again = false) {
  if (!again && next === 1 && (rates.get(p) ?? 1) === 1) return;
  try {
    p.setPlaybackRate?.(next, RATE_QUALITY);
    rates.set(p, next);
  } catch {
    /* It plays at the speed it has. */
  }
}
function watchRate(p: Player, my: number) {
  if (rateWatch) clearInterval(rateWatch);
  rateWatch = null;
  if (rate === 1) return;
  rateWatch = setInterval(() => {
    if (my !== gen || !p.playing || typeof p.playbackRate !== "number") return;
    if (Math.abs(p.playbackRate - rate) > 0.01) setRate(p, rate, true);
  }, RATE_CHECK_MS);
}
/* Who started what is playing, and what to tell them when something else takes over. */
let owner: { id: string; onLost?: () => void } | null = null;
let micOpen = false;
/* The session needs the playback mode again (first sound, or a microphone was used). */
let dirty = true;
/* Paused by the listener: a sound still loading must not start when it lands. */
let held = false;

/*
  A recitation goes on with the screen locked or another app in front (28
  Dec). It needs the "audio" background mode, in the iPhone builds after 20;
  those have Apple's sign in module too, which is how they are told apart. On
  build 20 the sound is held on leaving and carries on coming back, as before.
*/
export function newBuild(): boolean {
  try {
    return Platform.OS === "ios" && requireOptionalNativeModule("ExpoAppleAuthentication") !== null;
  } catch {
    return false;
  }
}

/*
  The lock screen and AirPods buttons (January build, iPhone). iOS shows them
  only for an app whose sound does not mix with others', so a recitation asks
  for that there, and everything else (a word, a clip) mixes as before. What
  the buttons do is decided in src/lib/recitation.ts.
*/
export type LockScreen = { title: string; artist: string; next: boolean; previous: boolean };
export type LockCommand = "play" | "pause" | "toggle" | "next" | "previous";
let lock: LockScreen | null = null;
let onCommand: ((c: LockCommand) => void) | null = null;
const heard = new WeakSet<Player>();
export const lockScreenReady = () => Platform.OS === "ios" && nextBuild();

/* The app's icon, as the picture beside the ayah on the lock screen (owner, 2 Jan). In the app already, so it is there with no connection. */
let art: string | undefined;
let artAsked = false;
function askArt() {
  if (artAsked) return;
  artAsked = true;
  void (async () => {
    try {
       
      const icon = Asset.fromModule(require("../../assets/brand/icon.png") as number);
      await icon.downloadAsync();
      art = icon.localUri ?? undefined;
      if (art && lock) showLock();
    } catch {
      /* The lock screen shows its plain square. */
    }
  })();
}

function showLock() {
  const p = player;
  if (!p?.setActiveForLockScreen || !lockScreenReady()) return;
  askArt();
  try {
    if (!heard.has(p)) {
      heard.add(p);
      (p as unknown as { addListener(e: string, f: (s: { command?: LockCommand }) => void): Sub }).addListener("remoteCommand", (e) => {
        if (p === player && e.command) onCommand?.(e.command);
      });
    }
    if (lock) p.setActiveForLockScreen(true, { title: lock.title, artist: lock.artist, ...(art ? { artworkUrl: art } : {}) }, { remoteEvents: true, showNext: lock.next, showPrevious: lock.previous });
    else p.setActiveForLockScreen(false);
  } catch {
    /* It plays without them. */
  }
}
export function setLockScreen(next: LockScreen | null) {
  if (next === lock || (next && lock && next.title === lock.title && next.artist === lock.artist && next.next === lock.next && next.previous === lock.previous)) return;
  lock = next;
  showLock();
}
export function onLockCommand(f: (c: LockCommand) => void) {
  onCommand = f;
}
/* Whether sound is coming out now: a phone call stops it without telling anyone here. */
export function audioSounding(): boolean {
  return player?.playing === true;
}

/* How the session was last set: alone, or mixing with other apps. */
let alone = false;
const wantsAlone = (id: string | undefined) => id === "recitation" && lockScreenReady();

async function playbackMode(audio: Audio, byItself: boolean) {
  const base = { playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: newBuild(), shouldRouteThroughEarpiece: false };
  await audio.setAudioModeAsync({ ...base, interruptionMode: "doNotMix" }).catch(() => undefined);
  if (!byItself) await audio.setAudioModeAsync({ ...base, interruptionMode: "mixWithOthers" }).catch(() => undefined);
  alone = byItself;
}

/* Drop the current sound's timers and listeners; silence it unless a new sound is about to replace it. */
function halt(next: string | null, replacing: boolean) {
  gen++;
  held = false;
  if (clipTimer) clearTimeout(clipTimer);
  clipTimer = null;
  endSub?.remove();
  endSub = null;
  restop = null;
  if (endWatch) clearInterval(endWatch);
  endWatch = null;
  if (timeWatch) clearInterval(timeWatch);
  timeWatch = null;
  if (stopWatch) clearInterval(stopWatch);
  stopWatch = null;
  if (rateWatch) clearInterval(rateWatch);
  rateWatch = null;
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
  /* How fast, 1 when not given: only a recitation is ever played faster or slower. */
  rate?: number;
  /* Where the sound is, in milliseconds, ten times a second while it plays. */
  onTime?: (ms: number) => void;
  /*
    A place in the recording where this sound is over, though more follows (one
    ayah out of a surah, owner, 28 Dec: the next one was heard starting). It
    goes quiet over the last moment before it and `onStop` is called right at
    it, not at the next look a tenth of a second on.
  */
  stopAt?: { ms: number; onStop: () => void };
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

/* Set by the sound that is playing: gives it another place to stop at, or none. */
let restop: ((stop: Start["stopAt"]) => void) | null = null;
export function stopAudioAt(stop: Start["stopAt"]) {
  restop?.(stop);
}
/* A sound on repeat ends after this round instead. */
export function endAudioLoop() {
  try {
    if (player?.loop) player.loop = false;
  } catch {
    /* Nothing playing. */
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
  const byItself = wantsAlone(o.owner?.id);
  if (byItself !== alone) dirty = true;
  halt(o.owner?.id ?? null, !dirty);
  owner = o.owner ?? null;
  const my = gen;
  const speed = o.rate && o.rate > 0 ? o.rate : 1;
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
        /* Starting part way: a playing player would start the new sound at its top by itself. And it would start it at speed 1. */
        if (o.fromMs || speed !== 1) player.pause();
        player.replace(url);
      }
      const p = player;
      /* The buttons follow the sound from one player to the other. */
      if (lock) showLock();
      /* Shared, so a loop left on would play the next sound for ever. */
      if (p.loop || o.loop) p.loop = o.loop === true;
      rate = speed;
      setRate(p, speed);
      watchRate(p, my);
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
      /* A sound that faded out leaves the player quiet. */
      loud(p, 1);
      let stop = o.stopAt;
      restop = (next) => {
        if (my !== gen) return;
        stop = next;
        if (stopWatch) clearInterval(stopWatch);
        stopWatch = null;
        loud(p, 1);
      };
      /* Close to the stop: looked at often, by the player's own place, so a pause or another speed changes nothing. */
      const nearStop = () => {
        const to = stop;
        if (!to || stopWatch) return;
        stopWatch = setInterval(() => {
          if (my !== gen || typeof p.currentTime !== "number") return;
          const left = (to.ms - p.currentTime * 1000) / rate;
          if (left <= FADE_STEP_MS / 2) {
            if (stopWatch) clearInterval(stopWatch);
            stopWatch = null;
            try {
              p.pause();
            } catch {
              /* Already stopped. */
            }
            to.onStop();
          } else if (!held) loud(p, Math.min(1, left / FADE_MS));
        }, FADE_STEP_MS);
      };
      if (o.onTime || o.onStall || stop) {
        let idle = 0;
        let was = -1;
        const stalled = () => {
          idle += TIME_MS;
          if (idle < STALL_MS || !o.onStall) return;
          if (timeWatch) clearInterval(timeWatch);
          timeWatch = null;
          o.onStall();
        };
        timeWatch = setInterval(() => {
          if (my !== gen) return;
          if (held) idle = 0;
          else if (p.playing) {
            /* Said to be playing, but not moving: a file that is not there. */
            const moved = typeof p.currentTime !== "number" || p.currentTime !== was;
            was = p.currentTime ?? -1;
            if (!moved) return stalled();
            idle = 0;
            if (started && typeof p.currentTime === "number") {
              const ms = p.currentTime * 1000;
              o.onTime?.(ms);
              if (my === gen && stop && ms >= stop.ms - STOP_NEAR_MS * rate) nearStop();
            }
          } else if (!started || p.isBuffering || p.isLoaded === false || p.currentTime === 0) stalled();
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
            Math.max(200, clockMs(o.toMs - (o.fromMs ?? 0), speed) + 60),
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
    void playbackMode(audio, byItself).then(() => {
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
export function playThen(url: string, onEnd: () => void, owner?: Start["owner"], more?: Pick<Start, "fromMs" | "loop" | "onTime" | "onStall" | "rate" | "stopAt">): boolean {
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

/* A new speed for the sound that is playing or held, from now on; it keeps its place. */
export function setAudioRate(next: number) {
  if (!player || !(next > 0)) return;
  rate = next;
  setRate(player, next, true);
  watchRate(player, gen);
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
    void playbackMode(audio, wantsAlone(owner?.id)).then(() => {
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
