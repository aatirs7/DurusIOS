import type { InferenceBackend, WordVerifier, createWordVerifier } from "@tilawa/core";

import { COUNTS, KINDS, PAIRS, START } from "./sure";

/*
  One sound said for another (owner, 17 Dec: "it fails to catch basic
  mistakes like fa versus wa").

  Tilawa's v5 verifier hears these but is only asked about a fixed list of
  pairs. So after it has looked at a word, the same scores are asked one more
  question: how much likelier is the word with any one sound changed than the
  word as written? "Likelier" is over every way of timing it (CTC forward),
  with the words either side, in natural logs.

  That alone hears mistakes in good recitation, since the model mixes some
  sounds up. So each change is weighed (sure.ts): which two sounds, how clear
  the word was, how many of its other sounds are in doubt, whether the result
  is a word of the Quran. The weights were fitted on planted mistakes and
  correct recitation, and SURE set for about 3 wrong hints in 10,000 words.

  A hint that is wrong is worse than one not given (a friend, 17 Dec: "it
  corrects mistakes that aren't there", on فى after من, twice). So a word of
  two sounds is never judged: one faint consonant is all there is to go on.
  Nor is the ف after a hidden noon, which is said through the nose into it.

  Neither the weights nor the limit are to be moved to make a number look
  better (docs/tilawa-v5.md). This is a hint, to check; it never counts
  against memory.
*/
export const LETTER = "letter";
export const LENGTH = "vowel_length" as const;
const SURE = 2.25;
/* A word the listener itself was unsure of is not judged. */
const HEARD_WELL = 0.75;
const SHORTEST = 3;
/* Where the question cannot be asked, Tilawa's vowel hints stand if they are this sure. */
const NEED_VOWEL = 10;
const HIDDEN_NOON = "ں";
const CONSONANTS = [..."ءبتثجحخدذرزسشصضطظعغفقكلمنهوي"];
const SHORT = "aiu";
const LONG = "AIU";
const SOUNDS = [...CONSONANTS, ...SHORT, ...LONG];
/* Letters said from the same place in the mouth, or nearly (Tilawa's own table). */
const NEAR = ["قك", "صس", "ضد", "طت", "حه", "عء", "ذزد", "ثست", "ظذزض", "خحغ", "شس"];
/* Tokens in the model's output, with 0 for silence. */
const VOCAB = 38;
/* Changes that fit only this much better are not looked at. */
const WORTH = 1.5;
/* The ways of starting and ending are added up, so a word can come out a little over certain. */
const ROOM = 3;

const add = (a: number, b: number) => (a === -Infinity ? b : b === -Infinity ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b)));

type Index = Parameters<WordVerifier["verifyWord"]>[3];
export type Change = { at: number; sound: string; score: number };

/*
  Every one sound change to `ids[from..to)` that fits better than what is
  written, by how much, best first. Going forward and back through the frames
  once, a change needs only its own place walked again.

  The sound given is cut partway into the words either side, so any end of the
  one before and any beginning of the one after will do: asking for the whole
  of them made 4 good words in 10 fit badly. `cut`: before a pause it can stop
  short of the word's own last sound, so that may be missing too.
*/
export function changes(logProbs: ArrayLike<number>, frames: number, ids: number[], from: number, to: number, idOf: (sound: string) => number, cut = false): { written: number; found: Change[] } {
  const states = ids.length * 2 + 1;
  const token = (s: number) => (s & 1 ? ids[s >> 1] : 0);
  const end = 2 * to - (cut && to - from > 1 ? 3 : 1);
  const found: Change[] = [];
  const ahead = new Float64Array(frames * states).fill(-Infinity);
  for (let s = 0; s <= 2 * from + 1; s++) ahead[s] = logProbs[token(s)];
  for (let t = 1; t < frames; t++) {
    for (let s = 0; s < states; s++) {
      const was = (t - 1) * states + s;
      let v = ahead[was];
      if (s > 0) v = add(v, ahead[was - 1]);
      if (s > 1 && s & 1 && token(s) !== token(s - 2)) v = add(v, ahead[was - 2]);
      ahead[t * states + s] = v + logProbs[t * VOCAB + token(s)];
    }
  }
  let written = -Infinity;
  for (let s = end; s < states; s++) written = add(written, ahead[(frames - 1) * states + s]);
  /* Nothing is likelier than certain: a word that fits leaves no room for another. */
  if (!(-written >= WORTH - ROOM) || written === -Infinity) return { written, found };
  const ever = new Map<string, number>();
  for (const c of SOUNDS) {
    let p = 0;
    for (let t = 0; t < frames; t++) p += Math.exp(logProbs[t * VOCAB + idOf(c)]);
    /* Nor is a change likelier than its new sound being heard at all. */
    if (Math.log(p) - written > WORTH - ROOM) ever.set(c, idOf(c));
  }
  if (ever.size === 0) return { written, found };
  const back = new Float64Array(frames * states).fill(-Infinity);
  for (let s = end; s < states; s++) back[(frames - 1) * states + s] = logProbs[(frames - 1) * VOCAB + token(s)];
  for (let t = frames - 2; t >= 0; t--) {
    for (let s = 0; s < states; s++) {
      const next = (t + 1) * states + s;
      let v = back[next];
      if (s + 1 < states) v = add(v, back[next + 1]);
      if (s + 2 < states && s & 1 && token(s) !== token(s + 2)) v = add(v, back[next + 2]);
      back[t * states + s] = v + logProbs[t * VOCAB + token(s)];
    }
  }
  for (let k = from; k < to; k++) {
    const s = 2 * k + 1;
    for (const [sound, x] of ever) {
      if (x === ids[k]) continue;
      let here = -Infinity;
      let total = -Infinity;
      for (let t = 0; t < frames; t++) {
        let v = here;
        if (t === 0) v = k === from ? 0 : v;
        else {
          v = add(v, ahead[(t - 1) * states + s - 1]);
          if (s > 1 && ids[k - 1] !== x) v = add(v, ahead[(t - 1) * states + s - 2]);
        }
        here = v + logProbs[t * VOCAB + x];
        if (t === frames - 1) {
          if (s >= end) total = add(total, here);
          continue;
        }
        let on = back[(t + 1) * states + s + 1];
        if (s + 2 < states && ids[k + 1] !== x) on = add(on, back[(t + 1) * states + s + 2]);
        total = add(total, here + on);
      }
      /* The ways that end before this sound are the same with or without the change. */
      for (let e = end; e < s; e++) total = add(total, ahead[(frames - 1) * states + e]);
      if (total - written > WORTH) found.push({ at: k - from, sound, score: total - written });
    }
  }
  return { written, found: found.sort((a, b) => b.score - a.score).slice(0, 12) };
}

const vocabularies = new WeakMap<object, Set<string>>();
/* Every word of the Quran, as sounds. */
function wordsOf(index: Index): Set<string> {
  let words = vocabularies.get(index);
  if (!words) {
    words = new Set<string>();
    for (const w of index.words) words.add(index.phonemes.slice(w.start, w.end));
    vocabularies.set(index, words);
  }
  return words;
}

/*
  The engine cuts the first word of a session 0.1 to 0.3 s late, so its first
  sound was often missing (docs/tilawa-v5.md), and the last word as much too short. A little more is taken at an
  ayah's two ends; the ayah beside it may then be heard, and is allowed for.
  In frames of 40 ms.
*/
const WIDER = 4;
/* A longer piece than this is not looked at at all (Tilawa's limit, 3.8 s with its own margin). */
const LONGEST = 92;
type Site = Parameters<WordVerifier["verifyWord"]>[0];
export function widened(site: Site, index: Index): Site {
  const me = index.words[site.wi];
  const ends = (step: number) => {
    const w = index.words[site.wi + step];
    return !w || w.surah !== me.surah || w.ayah !== me.ayah;
  };
  let room = Math.max(0, LONGEST - (site.cropEndFrame40 - site.cropStartFrame40));
  const before = ends(-1) ? Math.min(WIDER, room, site.cropStartFrame40) : 0;
  room -= before;
  const after = ends(1) ? Math.min(WIDER, room) : 0;
  return { ...site, cropStartFrame40: site.cropStartFrame40 - before, cropEndFrame40: site.cropEndFrame40 + after };
}

/* What sort of change it is, as sure.ts names them; null for one that is not judged. */
export function kindOf(word: string, at: number, sound: string, before: string): string | null {
  const was = word[at];
  const vowel = (SHORT + LONG).includes(was);
  if (word.length < SHORTEST || vowel !== (SHORT + LONG).includes(sound)) return null;
  if (vowel) {
    const end = at === word.length - 1 ? "End" : "";
    if (was.toLowerCase() === sound.toLowerCase()) return (SHORT.includes(was) ? "short>long" : "long>short") + end;
    return (SHORT.includes(was) && SHORT.includes(sound) ? "vowel" : "vowelmix") + end;
  }
  /* A letter held double is two of the same: not one letter to swap. */
  if (word[at + 1] === was || word[at - 1] === was) return null;
  if (at === 0 && was === "ف" && before.endsWith(HIDDEN_NOON)) return null;
  if (at === 0 && (was + sound === "وف" || was + sound === "فو")) return "wafa";
  return NEAR.some((g) => g.includes(was) && g.includes(sound)) ? "close" : "far";
}

/* How sure to be of one change, given the others. Over SURE it is worth a hint. */
export function sureness(c: Change, all: Change[], kind: string, pair: string, real: boolean, confidence: number, fit: number): number {
  const size = Math.min(c.score, 15) / 5;
  const next = Math.max(0, ...all.filter((o) => o.at === c.at && o.sound !== c.sound).map((o) => o.score));
  const doubts = all.filter((o) => o.at !== c.at && o.score > 3).length;
  const things = [size, (confidence - 0.9) * 10, -fit * 3, Math.min(10, Math.max(-5, c.score - next)) / 5, Math.min(doubts, 8) / 4, real ? 1 : 0];
  const [from, more] = KINDS[kind];
  return things.reduce((sum, v, i) => sum + v * COUNTS[i], START + from + more * size + (PAIRS[pair] ?? 0));
}

/* Tilawa's own vowel hints, not shown. */
type Finding = Awaited<ReturnType<WordVerifier["verifyWord"]>>[number];
const isVowel = (f: Finding) => f.judgment?.errorClass === "short_vowel" || f.judgment?.errorClass === LENGTH;
const unsure = (f: Finding): Finding => (isVowel(f) && f.judgment.state === "confirmed" ? { ...f, judgment: { ...f.judgment, state: "uncertain" as const } } : f);

type Heard = { logProbs: ArrayLike<number>; frames: number };

/* Tilawa's verifier with the question above added. If that question ever fails, Tilawa's own answer stands. */
export function withLetters(create: typeof createWordVerifier, spec: WordVerifier["spec"], backend: InferenceBackend): WordVerifier {
  let heard: Heard | null = null;
  const base = create(spec, {
    ...backend,
    async run(feeds) {
      const out = await backend.run(feeds);
      const logProbs = out.log_probs?.data as ArrayLike<number> | undefined;
      const n = out.lengths_20ms?.data as ArrayLike<number | bigint> | undefined;
      heard = logProbs ? { logProbs, frames: n ? Number(n[0]) : Math.floor(logProbs.length / VOCAB) } : null;
      return out;
    },
    release: () => backend.release(),
  });
  const ids = new Map([...spec.tokens].map((c, i) => [c, i + 1]));
  const encode = (text: string) => [...text].map((c) => ids.get(c) ?? 0);

  /* One word at a time: `heard` belongs to the word being looked at. */
  let turn: Promise<unknown> = Promise.resolve();
  const verifyWord: WordVerifier["verifyWord"] = (given, slice, total, index, cfg) => {
    const site = widened(given, index);
    const run = turn.then(async () => {
      heard = null;
      const word = index.phonemes.slice(index.words[site.wi].start, index.words[site.wi].end);
      const own = (await base.verifyWord(site, slice, total, index, cfg)).map((f) => (word.length < SHORTEST || f.judgment?.errorClass === LENGTH || !((f.judgment?.score ?? 0) >= NEED_VOWEL) ? unsure(f) : f));
      const h = heard as Heard | null;
      const asked = (cfg.classes ?? [LETTER]) as readonly string[];
      if (!h || !asked.includes(LETTER)) return own;
      /* Vowels are weighed here with the rest: Tilawa's own vowel hints are held back, so that a word has one answer. */
      const found = own.map(unsure);
      if (word.length < SHORTEST || site.confidence < HEARD_WELL) return found;
      try {
        /* The words either side, whether or not the listener placed them. */
        const beside = (step: number) => {
          const [w, me] = [index.words[site.wi + step], index.words[site.wi]];
          return w && w.surah === me.surah ? index.phonemes.slice(w.start, w.end) : "";
        };
        const before = beside(-1);
        const { written, found: all } = changes(h.logProbs, h.frames, encode(before + word + beside(1)), before.length, before.length + word.length, (c) => ids.get(c) ?? 0, site.boundary?.pausedAfter);
        const forms = [index.isolatedWordForms?.[site.wi], index.waslForms?.[site.wi]].filter((f): f is string => !!f);
        let best: { said: string; kind: string; score: number; sure: number } | null = null;
        for (const c of all) {
          if (c.score < 2) break;
          const kind = kindOf(word, c.at, c.sound, site.prevWi === null ? "" : before);
          const said = word.slice(0, c.at) + c.sound + word.slice(c.at + 1);
          /* Not where another reading of the word has the other sound, or the word said on its own or joined does. */
          if (!kind || site.isExactForm(said) || forms.some((f) => f === said || f[c.at] === c.sound || f[c.at - word.length + f.length] === c.sound)) continue;
          const sure = sureness(c, all, kind, word[c.at] + c.sound, kind === "wafa" || wordsOf(index).has(said), site.confidence, written / h.frames);
          if (sure > SURE && (!best || sure > best.sure)) best = { said, kind, score: c.score, sure };
        }
        if (!best) return found;
        const errorClass = best.kind.startsWith("vowel") ? "short_vowel" : best.kind.includes(">") ? LENGTH : LETTER;
        const judgment = { errorClass, state: site.confidence >= (cfg.minConf ?? HEARD_WELL) ? "confirmed" : "uncertain", confidence: site.confidence, score: best.score, expected: word, observed: best.said };
        return [...found, { wi: site.wi, occurrence: site.occurrence, siteKey: `letter${site.wi}`, judgment: judgment as unknown as (typeof found)[number]["judgment"] }];
      } catch {
        return own;
      }
    });
    turn = run.catch(() => undefined);
    return run;
  };
  return { spec, backend, verifyWord, release: () => base.release() };
}
