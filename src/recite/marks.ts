import type { WordRef } from "@tilawa/core";

/* What the recitation screens share, apart from the engine. */

export type Mark = {
  id: string;
  kind: "wrong" | "missed" | "added" | "skipped" | "tajweed";
  at: WordRef;
  confirmed: boolean;
  /* For a tajweed mark: what to listen for, in plain words. */
  note?: string;
};

/* Tilawa's pronunciation classes, as a learner would hear them from a teacher. */
export const TAJWEED: Record<string, string> = {
  short_vowel: "check the short vowel",
  consonant_h_ha: "ح or ه: check the letter",
  consonant_ain_hamza: "ع or ء: check the letter",
  consonant_sad_sin: "ص or س: check the letter",
  consonant_dad_dal: "ض or د: check the letter",
  consonant_ta_ta: "ط or ت: check the letter",
  consonant_qaf_kaf: "ق or ك: check the letter",
  consonant_dhal_zay: "ذ or ز: check the letter",
  consonant_tha_sin: "ث or س: check the letter",
  missing_shadda: "hold the shadda",
  madd_natural: "hold the madd longer",
  tafkheem: "make the letter heavy",
  ghunna: "hold the ghunna",
  qalqalah: "bounce the qalqalah",
};

export type RecitePhase = "idle" | "starting" | "listening" | "stopping" | "denied" | "error";

/* "67:3" keys for per-ayah lookups. */
export const ayahKey = (w: { surah: number; ayah: number }) => `${w.surah}:${w.ayah}`;
