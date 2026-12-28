import type { CheckerEvent, WordRef } from "@tilawa/core";

/* What the recitation screens share, apart from the engine. */

export type Mark = {
  id: string;
  kind: "wrong" | "missed" | "added" | "skipped" | "tajweed";
  at: WordRef;
  confirmed: boolean;
  /* Settled as a mistake by the checker (not just owed): what the memorization test counts. */
  final?: boolean;
  /* For a tajweed mark: what to listen for, in plain words. */
  note?: string;
};

const KIND: Record<string, Mark["kind"]> = { wrong_word: "wrong", omitted_word: "missed", added_word: "added", skipped_passage: "skipped" };

/*
  The checker's verdicts, as marks. A mistake is "suspected" first and ends
  confirmed, resolved (the reciter corrected it) or uncertain. Shown: a
  confirmed one, and a suspected word left out once the reciter has read on
  past it ("due", a word still owed). Taken down if it then ends resolved
  or uncertain. A plain suspicion is the checker thinking aloud, never shown.
*/
export function applyChecker(marks: Mark[], e: Pick<CheckerEvent, "id" | "state" | "errorClass" | "location" | "due"> & Partial<Pick<CheckerEvent, "expected" | "observed">>): Mark[] {
  const note = vowelNote(e.expected, e.observed, e.errorClass) ?? TAJWEED[e.errorClass];
  const kind = KIND[e.errorClass] ?? (note ? "tajweed" : undefined);
  if (!kind) return marks;
  const rest = marks.filter((x) => x.id !== e.id);
  if (e.state === "resolved" || e.state === "uncertain") return rest;
  return [...rest, { id: e.id, kind, at: e.location, confirmed: e.state === "confirmed" || e.due === true, final: e.state === "confirmed", note }];
}

/*
  How far into each ayah the reciter has got: the furthest word heard, and
  999 for an ayah said through (a passage moving into a later ayah).
  In a passage, a place outside it is ignored, so a repeated line heard
  elsewhere (Ar-Rahman's refrain) never fills ayahs nobody said (16 Dec).
*/
export function heardTo(heard: Record<string, number>, w: WordRef, passage: { surah: number; fromAyah: number; toAyah?: number } | null): Record<string, number> {
  if (passage && (w.surah !== passage.surah || w.ayah < passage.fromAyah || (passage.toAyah !== undefined && w.ayah > passage.toAyah))) return heard;
  const k = ayahKey(w);
  if ((heard[k] ?? 0) >= w.word) return heard;
  const next = { ...heard, [k]: w.word };
  if (passage && w.surah === passage.surah) for (let a = passage.fromAyah; a < w.ayah; a++) next[`${passage.surah}:${a}`] = Math.max(next[`${passage.surah}:${a}`] ?? 0, 999);
  return next;
}

/*
  Reciting along in the reader and the mushaf (owner, 17 Dec: starting at the
  sixth ayah filled in the first five): only what was said counts. The ayah
  just before the one being said was said through, if any of it was heard.
  An ayah jumped over stays as it was, unless it is so short (three words)
  that it can pass between two looks at the engine.
*/
export function saidTo(
  heard: Record<string, number>,
  w: WordRef,
  passage: { surah: number; fromAyah: number; toAyah?: number },
  wordsIn: (surah: number, ayah: number) => number,
): Record<string, number> {
  if (w.surah !== passage.surah || w.ayah < passage.fromAyah || (passage.toAyah !== undefined && w.ayah > passage.toAyah)) return heard;
  const at = (a: number) => heard[`${w.surah}:${a}`] ?? 0;
  const next = { ...heard };
  let moved = false;
  const put = (a: number, n: number) => {
    if (at(a) >= n) return;
    next[`${w.surah}:${a}`] = n;
    moved = true;
  };
  put(w.ayah, w.word);
  let a = w.ayah - 1;
  while (a >= passage.fromAyah && at(a) === 0 && w.ayah - a <= 2 && wordsIn(w.surah, a) <= 3) a--;
  if (a >= passage.fromAyah && at(a) > 0) for (; a < w.ayah; a++) put(a, 999);
  return moved ? next : heard;
}

/*
  Reciting with the words hidden waits for the ayah that is owed (a friend's
  ask, 18 Dec: skipping from the first ayah to the fourth took him there and
  called it a mistake). A place more than one ayah past the furthest one said
  is a jump: it is not followed, nothing appears and nothing is marked, until
  the reciter is back where they were. Going back is never a jump, nor is the
  first ayah said (start anywhere). Ayahs short enough to pass between two
  looks at the engine may lie in between, as in saidTo.
*/
export function jumpsAhead(
  heard: Record<string, number>,
  w: { surah: number; ayah: number },
  passage: { surah: number },
  wordsIn: (surah: number, ayah: number) => number,
): boolean {
  if (w.surah !== passage.surah) return false;
  let last = 0;
  for (const k of Object.keys(heard)) {
    const [s, a] = k.split(":").map(Number);
    if (s === w.surah && heard[k] > 0 && a > last) last = a;
  }
  if (last === 0 || w.ayah <= last + 1) return false;
  if (w.ayah - last > 3) return true;
  for (let a = last + 1; a < w.ayah; a++) if (wordsIn(w.surah, a) > 3) return true;
  return false;
}

/*
  Saying it again (a friend's ask, 18 Dec: "I can just say the verse again,
  and it corrects it and removes the red"). Going back at least two words, or
  to an earlier ayah, starts a second go from there. The marks that were up
  when it started come down as the reciter passes each one again; a word
  still wrong is marked afresh by the checker. One word back is not enough:
  the engine's place can waver by a word. And it has to be said through: a
  long step forward (the place had only wavered back for a moment) ends the
  second go, and takes nothing down.
*/
type Place = { surah: number; ayah: number; word: number };
const before = (a: Place, b: Place) => a.ayah < b.ayah || (a.ayah === b.ayah && a.word < b.word);
export function wentBack(last: Place, w: Place): boolean {
  return w.surah === last.surah && (w.ayah < last.ayah || (w.ayah === last.ayah && w.word <= last.word - 2));
}
/* A step forward small enough to have been said: a few words on, or into the next ayah. */
const STEP = 6;
export function saidOn(last: Place, w: Place): boolean {
  if (w.surah !== last.surah) return false;
  if (w.ayah === last.ayah) return w.word - last.word <= STEP;
  return w.ayah < last.ayah || (w.ayah === last.ayah + 1 && w.word <= STEP);
}
/* The marks left once the reciter has said again from `from` up to `to`. `old`: the ids up when the second go began. */
export function afterResaying(marks: Mark[], old: ReadonlySet<string>, from: Place, to: Place): Mark[] {
  return marks.filter((m) => !(old.has(m.id) && m.at.surah === from.surah && !before(m.at, from) && !before(to, m.at)));
}

/* Words the engine showed and takes back: the reciter turned out to have started at another ayah. Their ayahs go dark again. */
export function takeBack(heard: Record<string, number>, words: WordRef[]): Record<string, number> {
  const next = { ...heard };
  for (const w of words) delete next[ayahKey(w)];
  return next;
}

/* Which vowel or letter is written and which was heard, when that is all that differs: "damma, heard as fatha". Tilawa writes a word's sounds one letter each, its short vowels as a, i and u. */
const VOWEL: Record<string, string> = { a: "fatha", i: "kasra", u: "damma" };
const LETTERS: Record<string, string> = {
  "ء": "hamza", "ب": "ba", "ت": "ta", "ث": "tha", "ج": "jim", "ح": "ha", "خ": "kha", "د": "dal", "ذ": "dhal", "ر": "ra", "ز": "zay", "س": "sin", "ش": "shin", "ص": "sad",
  "ض": "dad", "ط": "ta", "ظ": "dha", "ع": "ayn", "غ": "ghayn", "ف": "fa", "ق": "qaf", "ك": "kaf", "ل": "lam", "م": "mim", "ن": "nun", "ه": "ha", "و": "waw", "ي": "ya",
};
/* The name and the letter itself, since two names can be spelled alike; the mark after it keeps the line reading left to right. */
const named = (c: string) => LETTERS[c] && `${LETTERS[c]} ${c}\u200e`;
/* Tilawa writes a long vowel as A, I or U. */
function lengthNote(expected = "", observed = ""): string | null {
  const at = [...expected].findIndex((c, i) => c !== observed[i]);
  if (at < 0 || expected.length !== observed.length) return null;
  return "AIU".includes(expected[at]) ? "long vowel, heard short" : "short vowel, heard long";
}
export function vowelNote(expected?: string, observed?: string, errorClass = "short_vowel"): string | null {
  if (errorClass === "vowel_length") return lengthNote(expected, observed);
  const names = errorClass === "short_vowel" ? (c: string) => VOWEL[c] : errorClass === "letter" ? named : null;
  if (!names || !expected || !observed || expected.length !== observed.length) return null;
  const at = [...expected].flatMap((c, i) => (c === observed[i] ? [] : [i]));
  if (at.length !== 1) return null;
  const [want, got] = [names(expected[at[0]]), names(observed[at[0]])];
  return want && got ? `${want}, heard as ${got}` : null;
}

/* Tilawa's pronunciation classes, as a learner would hear them from a teacher. */
export const TAJWEED: Record<string, string> = {
  short_vowel: "check the short vowel",
  letter: "check the letter",
  vowel_length: "check the vowel's length",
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
