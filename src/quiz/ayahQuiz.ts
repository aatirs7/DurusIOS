import { SURAHS } from "@/quran/tanzil";

/*
  Test yourself on the ayahs you have marked memorized and understood.

  Four kinds of question, all multiple choice like the Learn drills:
  - meaning: an ayah in Arabic, choose its meaning (needs the translation)
  - which:   a meaning, choose the ayah that says it (needs the translation)
  - next:    an ayah, choose the one that follows it (memorization)
  - missing: an ayah with one word gone, choose the word (memorization)

  Wrong options come from the same surah first, so telling them apart takes
  knowing the ayah, not guessing the surah. Ayahs missed before, and ayahs
  not asked for a while, come up first (src/state/ayahQuiz.ts keeps that).

  Pure: the screen passes in the marks, the text and the translations.
*/

export type QuizKind = "meaning" | "which" | "next" | "missing";

export type QuizOption = { id: string; arabic?: string; english?: string };

export type QuizQuestion = {
  kind: QuizKind;
  /* The ayah being tested, as a global index (0 to 6235). */
  ayah: number;
  surah: number;
  number: number;
  /* What the question shows. */
  arabic?: string;
  english?: string;
  options: QuizOption[];
  answer: string;
};

export type QuizHistory = Record<number, { right: number; wrong: number; last: number }>;

export type QuizSource = {
  /* Global index to the ayah's Arabic as the reader shows it. */
  text: (g: number) => string;
  /* Global index to its translation, when it is on the phone. */
  english: (g: number) => string | null;
};

/* Where a global index sits. */
export function locate(g: number): { surah: number; number: number } {
  let lo = 0;
  let hi = SURAHS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SURAHS[mid].start <= g) lo = mid;
    else hi = mid - 1;
  }
  return { surah: SURAHS[lo].n, number: g - SURAHS[lo].start + 1 };
}

/* The ayahs marked both memorized and understood, optionally in one surah. */
export function quizPool(memorized: Uint8Array, understood: Uint8Array, surah?: number): number[] {
  const out: number[] = [];
  const from = surah ? SURAHS[surah - 1].start : 0;
  const to = surah ? from + SURAHS[surah - 1].ayahs : memorized.length;
  for (let g = from; g < to; g++) if (memorized[g] === 1 && understood[g] === 1) out.push(g);
  return out;
}

/* A small seeded random, so a session can be rebuilt and tested. */
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/*
  Ayahs to draw wrong options from: the same surah first (nearest first), then
  the other surahs in the pool, then the neighbouring surahs.
*/
function nearby(g: number, pool: number[], count: number, ok: (h: number) => boolean): number[] {
  const { surah } = locate(g);
  const x = SURAHS[surah - 1];
  const out: number[] = [];
  const add = (h: number) => {
    if (h !== g && !out.includes(h) && ok(h)) out.push(h);
  };
  for (let d = 1; d < x.ayahs && out.length < count * 3; d++) {
    if (g - d >= x.start) add(g - d);
    if (g + d < x.start + x.ayahs) add(g + d);
  }
  for (const h of pool) if (out.length < count * 4) add(h);
  for (let s = surah; s < SURAHS.length && out.length < count * 4; s++) for (let h = SURAHS[s].start; h < SURAHS[s].start + SURAHS[s].ayahs && out.length < count * 4; h++) add(h);
  return out;
}

const OPTIONS = 4;

/* Pick the wrong options from a list of candidates, keeping a few nearest and a few random. */
function pickWrong(cands: number[], r: () => number): number[] {
  const near = cands.slice(0, 2);
  const rest = shuffle(cands.slice(2), r).slice(0, OPTIONS - 1 - near.length);
  return [...near, ...rest].slice(0, OPTIONS - 1);
}

function words(t: string): string[] {
  return t.split(" ").filter(Boolean);
}

export function buildQuestion(kind: QuizKind, g: number, pool: number[], src: QuizSource, r: () => number): QuizQuestion | null {
  const { surah, number } = locate(g);
  const base = { kind, ayah: g, surah, number };
  const x = SURAHS[surah - 1];

  if (kind === "meaning" || kind === "which") {
    const en = src.english(g);
    if (!en) return null;
    const wrong = pickWrong(
      nearby(g, pool, OPTIONS, (h) => {
        const e = src.english(h);
        return !!e && e !== en;
      }),
      r,
    );
    if (wrong.length < 2) return null;
    const ids = shuffle([g, ...wrong], r);
    if (kind === "meaning") return { ...base, arabic: src.text(g), options: ids.map((h) => ({ id: String(h), english: src.english(h) ?? "" })), answer: String(g) };
    return { ...base, english: en, options: ids.map((h) => ({ id: String(h), arabic: src.text(h) })), answer: String(g) };
  }

  if (kind === "next") {
    /* Needs a next ayah in the same surah. */
    if (number >= x.ayahs) return null;
    /* A repeated ayah (Ar-Rahman's refrain) has more than one next: skip it. */
    const shown = src.text(g);
    for (let h = x.start; h < x.start + x.ayahs; h++) if (h !== g && src.text(h) === shown) return null;
    const right = g + 1;
    const wrong = pickWrong(
      nearby(right, pool, OPTIONS, (h) => h !== g && src.text(h) !== src.text(right)),
      r,
    );
    if (wrong.length < 2) return null;
    const ids = shuffle([right, ...wrong], r);
    return { ...base, arabic: src.text(g), options: ids.map((h) => ({ id: String(h), arabic: src.text(h) })), answer: String(right) };
  }

  /* missing: hide one word of four letters or more if there is one, so it is not a particle. */
  const ws = words(src.text(g));
  if (ws.length < 3) return null;
  const strip = (w: string) => w.replace(/[ً-ٰٟۖ-ۭ]/g, "");
  const long = ws.map((w, i) => [w, i] as const).filter(([w]) => strip(w).length >= 4);
  const [hidden, at] = long.length ? long[Math.floor(r() * long.length)] : [ws[1], 1];
  /* Wrong words: other words from the surah, different from the answer. */
  const seen = new Set([strip(hidden)]);
  const others: string[] = [];
  for (const h of shuffle(nearby(g, pool, OPTIONS, () => true).slice(0, 12), r)) {
    for (const w of shuffle(words(src.text(h)), r)) {
      if (others.length >= OPTIONS - 1) break;
      if (strip(w).length >= 3 && !seen.has(strip(w))) {
        seen.add(strip(w));
        others.push(w);
      }
    }
  }
  if (others.length < 2) return null;
  const shown = ws.map((w, i) => (i === at ? "_____" : w)).join(" ");
  const opts = shuffle([hidden, ...others], r).map((w) => ({ id: w, arabic: w }));
  return { ...base, arabic: shown, options: opts, answer: hidden };
}

/*
  How overdue an ayah is for a question: never asked or often missed comes
  first, then the longest since last asked.
*/
function priority(g: number, h: QuizHistory, now: number, r: () => number): number {
  const e = h[g];
  if (!e) return 1000 + r();
  const missed = e.wrong - e.right * 0.5;
  const days = (now - e.last) / 86_400_000;
  return missed * 10 + Math.min(days, 60) + r();
}

/*
  A session of up to `size` questions over the pool. Meaning questions lead
  when translations are on the phone; the kinds then take turns so one ayah
  is not asked the same way twice in a row.
*/
export function buildSession(pool: number[], src: QuizSource, history: QuizHistory, opts: { size?: number; seed?: number; now?: number } = {}): QuizQuestion[] {
  const size = opts.size ?? 10;
  const r = rng(opts.seed ?? Date.now());
  const now = opts.now ?? Date.now();
  if (pool.length === 0) return [];
  const order = pool
    .map((g) => [g, priority(g, history, now, r)] as const)
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g);
  const hasEnglish = pool.some((g) => src.english(g));
  const kinds: QuizKind[] = hasEnglish ? ["meaning", "next", "which", "missing"] : ["next", "missing"];
  const out: QuizQuestion[] = [];
  let k = 0;
  /* Small pools go round more than once, each time asked another way. */
  for (let round = 0; out.length < size && round < 4; round++) {
    for (const g of order) {
      if (out.length >= size) break;
      for (let tries = 0; tries < kinds.length; tries++) {
        const q = buildQuestion(kinds[(k + tries) % kinds.length], g, pool, src, r);
        if (q && !out.some((o) => o.ayah === q.ayah && o.kind === q.kind)) {
          out.push(q);
          k = (k + tries + 1) % kinds.length;
          break;
        }
      }
    }
  }
  return out;
}

export const PROMPTS: Record<QuizKind, string> = {
  meaning: "What does this ayah mean?",
  which: "Which ayah says this?",
  next: "Which ayah comes next?",
  missing: "Which word is missing?",
};
