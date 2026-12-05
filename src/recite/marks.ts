import type { WordRef } from "@tilawa/core";

/* What the recitation screens share, apart from the engine. */

export type Mark = { id: string; kind: "wrong" | "missed" | "added" | "skipped"; at: WordRef; confirmed: boolean };

export type RecitePhase = "idle" | "starting" | "listening" | "stopping" | "denied" | "error";

/* "67:3" keys for per-ayah lookups. */
export const ayahKey = (w: { surah: number; ayah: number }) => `${w.surah}:${w.ayah}`;
