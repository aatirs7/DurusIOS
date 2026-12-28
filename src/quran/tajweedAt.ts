import { runs, type TajweedRule } from "./mushafPage";

/*
  Which tajweed rule a coloured letter is under, by its real name (owner, 17
  Dec: tapping a coloured word explains its rule). The page keeps only the
  colour, which several rules share, so the rule is read from the letter and
  the ones around it. Checked letter by letter against Quran Foundation's own
  marks for all 604 pages (17 Dec), 72,000 of them. They differ on 504:
  - 495 are the madd of a plural waw ("qaaluu" before a hamza), which the
    source calls muttasil. The hamza is in the next word, so it is munfasil.
  - On 9 a letter ends one nasal rule and begins another: the first is named.
  The names are those of TAJWEED_RULES.
*/
const MARK = /[\u0610-\u061A\u064B-\u065F\u06D6-\u06E4\u06E7\u06E8\u06EA-\u06ED]/;
const SHADDAH = "\u0651";
const HAMZA = /[\u0621\u0623-\u0626\u0654\u0655]/;
/* The three tanweens, however they are written: also as a vowel with the small meem of iqlaab. */
const TANWEEN = /[\u064B-\u064D\u08F0-\u08F2\u0656\u0657\u065E\u06E2\u06ED]/;
const ALIF = /^[\u0627\u0649]/;
const NOON = "\u0646";
const MEEM = "\u0645";
const BAA = "\u0628";
const LAAM = "\u0644";
const WASL = "\u0671";

type Unit = { text: string; letter: string; rule: TajweedRule | null; run: number };

function units(word: string): Unit[] {
  const out: Unit[] = [];
  runs(word).forEach((r, run) => {
    for (const c of r.text) {
      const last = out[out.length - 1];
      if (MARK.test(c) && last) {
        last.text += c;
        /* A tanween coloured by itself: its rule is the letter's (src/quran/tajweedPrint.ts). */
        if (r.rule && !last.rule) {
          last.rule = r.rule;
          last.run = run;
        }
      }
      else if (c !== " " && c !== "\u0640") out.push({ text: c, letter: c, rule: r.rule, run });
    }
  });
  return out;
}

export function unitRules(word: string, before: string | null, after: string | null): { unit: string; run: number; name: string | null }[] {
  const us = units(word);
  const prev = before ? units(before) : [];
  const next = after ? units(after) : [];
  return us.map((u, i) => ({ unit: u.text, run: u.run, name: u.rule ? nameOf(us, i, prev, next) : null }));
}

function nameOf(us: Unit[], i: number, prev: Unit[], next: Unit[]): string | null {
  const u = us[i];
  const then = us[i + 1] ?? null;
  switch (u.rule) {
    case "q":
      return "Qalqalah";
    case "n":
      return "Madd tabee'i";
    case "p":
      return "Madd 'aarid";
    case "l":
      return "Madd laazim";
    case "o":
      return HAMZA.test(u.text) || (then && HAMZA.test(then.text)) ? "Madd muttasil" : "Madd munfasil";
    case "s":
      if (u.letter === WASL) return "Hamzat wasl";
      /* A noon or tanween not heard as itself: by the letter it goes into, past the silent alif a tanween sits on. */
      if (noonSound(u)) {
        const on = [...us.slice(i + 1), ...next];
        const to = on[0] && ALIF.test(on[0].text) && TANWEEN.test(u.text) ? on[1] : on[0];
        if (to?.letter === BAA) return "Iqlaab";
        if (to) return to.letter === LAAM || to.letter === "\u0631" ? "Idghaam without ghunnah" : "Idghaam with ghunnah";
      }
      /* At the end of a word (bal, qul) it merges into the raa after it, which is not the laam of al-. */
      if (u.letter === LAAM) return then ? "Laam shamsiyyah" : "Silent letters";
      return "Silent letters";
    case "g":
      return hum(us, i, prev, next);
  }
  return null;
}

/* The nasal rules: a noon or tanween, or a meem, with what comes after it; or the letter it goes into. */
const saakin = (u: Unit | null, letter: string) => !!u && u.letter === letter && !/[\u064E-\u0651\u064B-\u064D]/.test(u.text);
const noonSound = (u: Unit | null) => !!u && (saakin(u, NOON) || TANWEEN.test(u.text));
function meeting(first: Unit, second: Unit): string | null {
  if (noonSound(first)) return second.letter === BAA ? "Iqlaab" : "\u064A\u0646\u0645\u0648\u0649".includes(second.letter) ? "Idghaam with ghunnah" : "Ikhfaa";
  if (saakin(first, MEEM)) return second.letter === BAA ? "Ikhfaa shafawi" : second.letter === MEEM ? "Idghaam shafawi" : null;
  return null;
}
const met = (a: Unit, b: Unit | undefined) => (b ? meeting(a, b) : null);
function hum(us: Unit[], i: number, prev: Unit[], next: Unit[]): string {
  const u = us[i];
  /* The silent alif a tanween sits on goes with the tanween. */
  if (ALIF.test(u.text) && i > 0 && TANWEEN.test(us[i - 1].text)) return met(us[i - 1], next[0]) ?? "Ghunnah";
  /* The sound before it, past the silent alif a tanween sits on. */
  const back = [...prev, ...us.slice(0, i)].reverse();
  const was = back[0] && ALIF.test(back[0].text) && back[1] && TANWEEN.test(back[1].text) ? back[1] : back[0];
  const into = was ? meeting(was, u) : null;
  if (into) return into;
  if (u.text.includes(SHADDAH) && (u.letter === NOON || u.letter === MEEM)) return "Ghunnah";
  const on = [...us.slice(i + 1), ...next];
  const then = on[0] && ALIF.test(on[0].text) && TANWEEN.test(u.text) ? on[1] : on[0];
  const out = then ? meeting(u, then) : null;
  if (out) return out;
  /* A letter marked with the one after it: the rule of that one. */
  if (us[i + 1]?.run === u.run) return hum(us, i + 1, prev, next);
  return "Ghunnah";
}

/* The rules in a word, the one on the coloured piece touched first; each once. */
export function rulesOf(word: { text: string; before?: string; after?: string }, run: number | null): string[] {
  const all = unitRules(word.text, word.before ?? null, word.after ?? null).filter((u) => u.name !== null);
  const first = all.filter((u) => u.run === run);
  return [...new Set([...first, ...all].map((u) => u.name!))];
}
