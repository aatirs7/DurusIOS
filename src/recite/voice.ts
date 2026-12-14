/*
  Voice search: say what you are looking for and it types itself into the
  search box. Apple's speech recognition, on the phone where the phone
  supports it (recent iPhones do), otherwise Apple's server. Only called once
  canSpeak() is true (src/recite/native.ts).
*/

import { setMicOpen } from "@/lib/wordAudio";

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
  const subs = [
    M.addListener("result", (e) => h.onText(e.results[0]?.transcript ?? "", e.isFinal)),
    M.addListener("volumechange", (e) => h.onLevel?.(Math.max(0, Math.min(1, (e.value + 2) / 12)))),
    M.addListener("error", (e) => finish(e.error === "no-speech" ? "silence" : e.error)),
    M.addListener("end", () => finish()),
  ];
  function finish(error?: string) {
    if (ended) return;
    ended = true;
    subs.forEach((s) => s.remove());
    setMicOpen(false);
    h.onEnd(error);
  }
  try {
    M.start({
      lang: "en-US",
      interimResults: true,
      continuous: false,
      requiresOnDeviceRecognition: M.supportsOnDeviceRecognition(),
      addsPunctuation: false,
      contextualStrings: ["Quran", "surah", "ayah", "Allah", "Yusuf", "Musa", "Ibrahim", "Maryam", "Isa", "Nuh", "Yunus", "Kahf", "Yasin", "Rahman", "Mulk", "Baqarah", "Fatiha", "sabr", "tawakkul", "dua", "jannah", "taqwa"],
      volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
      iosTaskHint: "search",
    });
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
