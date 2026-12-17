import type { InferenceBackend, WordVerifier, createWordVerifier } from "@tilawa/core";

/*
  One letter said for another (owner, 17 Dec: "it fails to catch basic
  mistakes like fa versus wa").

  Tilawa's v5 verifier hears these but is only asked about a fixed list of
  pairs, and most, و and ف among them, are not on it. So after it has looked
  at a word, the same scores are asked one more question: do they fit another
  word better than the one written? Any و or ف that opens a word is tried as
  the other. For every other consonant only words that are themselves said
  somewhere in the Quran are tried, which is what keeps it from hearing
  mistakes in good recitation. "Better" is how much likelier
  the whole spelling is over every way of timing it (CTC forward), with the
  words either side, in natural logs.

  A hint that is wrong is worse than one not given (a friend, 17 Dec: "it
  corrects mistakes that aren't there", on فى after من, twice). So Tilawa's
  own vowel hints have to clear a limit here too, and a word of two sounds is
  never judged: one faint consonant is all there is to go on. Nor is the ف
  after a hidden noon, which is said through the nose into it.

  The limits were set on one set of recordings, made faster, higher and
  duller as well as plain, and then checked on others; they are not to be
  moved to make a number look better (docs/tilawa-v5.md). A letter is a hint,
  shown like a vowel to check; it never counts against memory.
*/
export const LETTER = "letter";
/* و and ف open so many words that the swap is the commonest slip, and the model tells them apart well. */
const NEED_WA_FA = 7;
const NEED = 12;
const NEED_VOWEL = 10;
const SHORTEST = 3;
const HIDDEN_NOON = "ں";
const CONSONANTS = [..."ءبتثجحخدذرزسشصضطظعغفقكلمنهوي"];
const waFa = (i: number, a: string, b: string) => i === 0 && (a + b === "وف" || a + b === "فو");
/* Tokens in the model's output, with 0 for silence. */
const VOCAB = 38;

const add = (a: number, b: number) => (a === -Infinity ? b : b === -Infinity ? a : a > b ? a + Math.log1p(Math.exp(b - a)) : b + Math.log1p(Math.exp(a - b)));

/* Natural log of the probability of `ids` given `frames` rows of log-probabilities. */
export function spelled(logProbs: ArrayLike<number>, frames: number, ids: number[], vocab = VOCAB): number {
  if (frames < ids.length || ids.length === 0) return -Infinity;
  const states = ids.length * 2 + 1;
  const token = (s: number) => (s & 1 ? ids[s >> 1] : 0);
  let was = new Float64Array(states).fill(-Infinity);
  let now = new Float64Array(states);
  was[0] = logProbs[0];
  was[1] = logProbs[token(1)];
  for (let t = 1; t < frames; t++) {
    for (let s = 0; s < states; s++) {
      let v = was[s];
      if (s > 0) v = add(v, was[s - 1]);
      if (s > 1 && s & 1 && token(s) !== token(s - 2)) v = add(v, was[s - 2]);
      now[s] = v + logProbs[t * vocab + token(s)];
    }
    [was, now] = [now, was];
  }
  return add(was[states - 1], was[states - 2]);
}

type Index = Parameters<WordVerifier["verifyWord"]>[3];
type Other = { said: string; letter: string; at: number; need: number };

/* Every word of the Quran, as sounds, and for each word the ones a single consonant away. */
const vocabularies = new WeakMap<object, { words: Set<string>; near: Map<string, Other[]> }>();
export function nearWords(index: Index, word: string): Other[] {
  let v = vocabularies.get(index);
  if (!v) {
    const words = new Set<string>();
    for (const w of index.words) words.add(index.phonemes.slice(w.start, w.end));
    vocabularies.set(index, (v = { words, near: new Map() }));
  }
  let near = v.near.get(word);
  if (!near) {
    near = [];
    for (let i = 0; i < word.length; i++) {
      /* A letter held double is two of the same: not one letter to swap. */
      if (!CONSONANTS.includes(word[i]) || word[i + 1] === word[i] || word[i - 1] === word[i]) continue;
      for (const letter of CONSONANTS) {
        const said = word.slice(0, i) + letter + word.slice(i + 1);
        const pair = waFa(i, word[i], letter);
        if (letter !== word[i] && (pair || v.words.has(said))) near.push({ said, letter, at: i, need: pair ? NEED_WA_FA : NEED });
      }
    }
    v.near.set(word, near);
  }
  return near;
}

type Heard = { logProbs: ArrayLike<number>; frames: number };

/* Log of the most a letter was heard, all frames added up. */
function ever(h: Heard, id: number): number {
  let p = 0;
  for (let t = 0; t < h.frames; t++) p += Math.exp(h.logProbs[t * VOCAB + id]);
  return Math.log(p);
}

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
  const verifyWord: WordVerifier["verifyWord"] = (site, slice, total, index, cfg) => {
    const run = turn.then(async () => {
      heard = null;
      const length = index.words[site.wi].end - index.words[site.wi].start;
      const found = (await base.verifyWord(site, slice, total, index, cfg)).map((f) =>
        f.judgment?.errorClass === "short_vowel" && f.judgment.state === "confirmed" && (length < SHORTEST || !((f.judgment.score ?? 0) >= NEED_VOWEL))
          ? { ...f, judgment: { ...f.judgment, state: "uncertain" as const } }
          : f,
      );
      const h = heard as Heard | null;
      if (!h || length < SHORTEST || (cfg.classes && !(cfg.classes as readonly string[]).includes(LETTER))) return found;
      try {
        const text = (wi: number | null) => (wi === null ? "" : index.phonemes.slice(index.words[wi].start, index.words[wi].end));
        const word = text(site.wi);
        const before = text(site.prevWi);
        const after = text(site.nextWi);
        const alone = index.isolatedWordForms?.[site.wi] ?? word;
        const others = nearWords(index, word);
        if (others.length === 0) return found;
        const written = spelled(h.logProbs, h.frames, encode(before + word + after));
        let best: { said: string; score: number; over: number } | null = null;
        for (const o of others) {
          /* A spelling is never likelier than certain, nor than its new letter being heard at all: most words stop here. */
          if (o.at === 0 && word[0] === "ف" && before.endsWith(HIDDEN_NOON)) continue;
          if (-written < o.need || ever(h, ids.get(o.letter) ?? 0) - written < o.need) continue;
          /* Not where another reading of the word has the other letter, or the word said on its own does (its edge unmerged). */
          if (site.isExactForm(o.said) || alone[o.at] === o.letter || alone[o.at - word.length + alone.length] === o.letter) continue;
          const score = spelled(h.logProbs, h.frames, encode(before + o.said + after)) - written;
          if (score >= o.need && (!best || score - o.need > best.over)) best = { said: o.said, score, over: score - o.need };
        }
        if (!best) return found;
        const judgment = { errorClass: LETTER, state: site.confidence >= (cfg.minConf ?? 0.75) ? "confirmed" : "uncertain", confidence: site.confidence, score: best.score, expected: word, observed: best.said };
        return [...found, { wi: site.wi, occurrence: site.occurrence, siteKey: `letter${site.wi}`, judgment: judgment as unknown as (typeof found)[number]["judgment"] }];
      } catch {
        return found;
      }
    });
    turn = run.catch(() => undefined);
    return run;
  };
  return { spec, backend, verifyWord, release: () => base.release() };
}
