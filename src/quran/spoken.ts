import { useEffect, useState } from "react";

import { SURAHS } from "./tanzil";
import { getQuran, quranApiConfigured } from "./remote";

/*
  The translation spoken after each ayah (owner, 28 Dec). Which voices there
  are, and where their recordings are, is the server's to say (server/handler.ts
  /quran/spoken), so a voice can be taken away without an update. The answer is
  kept in memory for a while and never on the phone, and the recordings are
  only streamed: no answer, no translation.
*/
export type SpokenVoice = { id: string; language: string; credit: string; base: string };

const KEEP_MS = 60 * 60_000;
const WAIT_MS = 2500;
let kept: { at: number; voices: SpokenVoice[] } | null = null;
let asking: Promise<SpokenVoice[]> | null = null;

const isVoice = (v: Partial<SpokenVoice> | null): v is SpokenVoice =>
  !!v && typeof v.id === "string" && typeof v.language === "string" && typeof v.credit === "string" && typeof v.base === "string" && v.base.startsWith("https://");

export async function spokenVoices(now = Date.now()): Promise<SpokenVoice[]> {
  if (kept && now - kept.at < KEEP_MS) return kept.voices;
  if (!quranApiConfigured()) return [];
  asking ??= getQuran<{ voices?: SpokenVoice[] }>("spoken")
    .then((r) => {
      const voices = (r.voices ?? []).filter(isVoice);
      kept = { at: Date.now(), voices };
      return voices;
    })
    .catch(() => [])
    .finally(() => {
      asking = null;
    });
  return asking;
}

/* The chosen voice; null when it is not there, or the server does not say soon enough. */
export async function spokenVoice(id: string): Promise<SpokenVoice | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<SpokenVoice[]>((r) => {
    timer = setTimeout(() => r([]), WAIT_MS);
  });
  const voices = await Promise.race([spokenVoices(), late]);
  clearTimeout(timer);
  return voices.find((v) => v.id === id) ?? null;
}

const three = (n: number) => String(n).padStart(3, "0");
export function spokenUrl(voice: SpokenVoice, surah: number, ayah: number): string | null {
  if (ayah < 1 || ayah > (SURAHS[surah - 1]?.ayahs ?? 0)) return null;
  return `${voice.base}${three(surah)}${three(ayah)}.mp3`;
}

/* The voices to choose from; none until the server has said. */
export function useSpokenVoices(): SpokenVoice[] {
  const [voices, setVoices] = useState<SpokenVoice[]>(kept?.voices ?? []);
  useEffect(() => {
    let alive = true;
    void spokenVoices().then((v) => alive && setVoices(v));
    return () => {
      alive = false;
    };
  }, []);
  return voices;
}

/* For tests. */
export function forgetSpoken(): void {
  kept = null;
  asking = null;
}
