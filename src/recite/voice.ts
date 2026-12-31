/*
  Voice search: say what you are looking for and it types itself into the
  search box. Apple's speech recognition, on the phone where the phone
  supports it (recent iPhones do), otherwise Apple's server. Only called once
  canSpeak() is true (src/recite/native.ts).
*/

import { setMicOpen } from "@/lib/wordAudio";

import { EXPECT, bestSpoken } from "./spoken";

type Speech = typeof import("expo-speech-recognition");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const speech = (): Speech => require("expo-speech-recognition") as Speech;

export type VoiceHandlers = {
  /* The words so far; `final` once the phrase is done. */
  onText(text: string, final: boolean): void;
  /* Listening stopped, by silence, stop(), or an error. */
  onEnd(error?: string): void;
  onLevel?(level: number): void;
};

export type Voice = { stop(): void; cancel(): void };

/* A pause does not end it (owner, 31 Dec): this long after the last new word does, longer before the first. */
const DONE_MS = 5000;
const FIRST_MS = 10000;

/*
  Everything said so far. Recent iPhones close a phrase at every short pause and
  start the next from nothing, so the closed ones are kept and added to. At the
  end the last phrase, or all of it, can come once more: not said twice.
*/
export function phrases() {
  let kept = "";
  let last = "";
  const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return (text: string, final: boolean): string => {
    const t = text.trim();
    if (!t) return kept;
    if (kept && plain(t).startsWith(plain(kept))) {
      if (final) kept = last = t;
      return t;
    }
    if (last && plain(t) === plain(last)) return kept;
    const all = kept ? `${kept} ${t}` : t;
    if (final) {
      kept = all;
      last = t;
    }
    return all;
  };
}

export async function startVoice(h: VoiceHandlers): Promise<Voice | null> {
  const { ExpoSpeechRecognitionModule: M } = speech();
  const perm = await M.requestPermissionsAsync();
  if (!perm.granted) {
    h.onEnd("permission");
    return null;
  }
  let ended = false;
  /* Any recitation playing stops, and none starts, while the microphone is open (src/lib/wordAudio.ts). */
  setMicOpen(true);
  const said = phrases();
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let heard = "";
  const wait = (ms: number) => {
    clearTimeout(quiet);
    quiet = setTimeout(() => M.stop(), ms);
  };
  const subs = [
    M.addListener("result", (e) => {
      const text = said(bestSpoken(e.results.map((r) => r.transcript)), e.isFinal);
      if (text && text !== heard) wait(DONE_MS);
      heard = text;
      h.onText(text, e.isFinal);
    }),
    M.addListener("volumechange", (e) => h.onLevel?.(Math.max(0, Math.min(1, (e.value + 2) / 12)))),
    M.addListener("error", (e) => finish(e.error === "no-speech" ? "silence" : e.error)),
    M.addListener("end", () => finish()),
  ];
  function finish(error?: string) {
    if (ended) return;
    ended = true;
    clearTimeout(quiet);
    subs.forEach((s) => s.remove());
    setMicOpen(false);
    h.onEnd(error);
  }
  try {
    M.start({
      lang: "en-US",
      interimResults: true,
      /* Not ended by the phone: it would at the first short pause. */
      continuous: true,
      requiresOnDeviceRecognition: M.supportsOnDeviceRecognition(),
      addsPunctuation: false,
      maxAlternatives: 4,
      contextualStrings: EXPECT,
      volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
      iosTaskHint: "search",
    });
    wait(FIRST_MS);
  } catch {
    /* Did not start: let go of the microphone (and allow playback) at once. */
    finish("error");
    return null;
  }
  return {
    stop: () => M.stop(),
    cancel: () => {
      M.abort();
      finish("cancelled");
    },
  };
}
