/*
  The nasal rules coloured as the printed Tajweed Quran does it (28 Dec, a
  friend saw "hudan min" was wrong). Quran Foundation marks whole letters on
  both sides of a rule; the print, seen in Quran.com's typeface of its pages,
  colours only what the rule changes:
  - a noon or tanween merged into the next letter: the noon, or the tanween's
    two strokes alone, grey. The letter it goes into is green with a hum
    (yaa, noon, meem, waw) and plain without (laam, raa).
  - hidden (ikhfaa): the noon, or the strokes, green. The next letter plain.
  - turned into a meem before baa: the small meem green, a noon grey, the baa plain.
  - meem before baa: the meem green. Meem into meem: the second green, the first plain.
  - noon or meem with a shaddah: green.
  Only what the source marks as nasal or merged is touched, and never a
  letter or a mark itself. What none of these fits keeps the source's colour.
*/
const MARK = /[\u0610-\u061A\u064B-\u065F\u06D6-\u06E4\u06E7\u06E8\u06EA-\u06ED]/;
const SKIP = /[\u0640\u200B-\u200D\u2060\uFEFF \u00A0\u06DE\u06E9]/;
/* The two strokes, however they are written, and the small meem that stands for the second before baa. */
const STROKES = /[\u064B-\u064D\u08F0-\u08F2\u0656\u0657\u065E]/;
const SMALL_MEEM = /[\u06E2\u06ED]/;
const VOWEL = /[\u064B-\u0651]/;
const NOON = "\u0646";
const MEEM = "\u0645";
const BAA = "\u0628";
const HUM = "\u064A\u0649\u0646\u0645\u0648";
const NO_HUM = "\u0644\u0631";

type Char = { c: string; rule: string | null };
type Unit = { chars: Char[]; letter: string; text: string };

function parse(word: string): { chars: Char[]; units: Unit[] } {
  const chars: Char[] = [];
  const units: Unit[] = [];
  for (const m of word.matchAll(/\{([a-z])([^}]*)\}|([^{}]+)/g)) {
    for (const c of m[1] ? m[2] : m[3]) {
      const x: Char = { c, rule: m[1] ?? null };
      chars.push(x);
      const last = units[units.length - 1];
      if (MARK.test(c) && last) {
        last.chars.push(x);
        last.text += c;
      } else if (!SKIP.test(c)) units.push({ chars: [x], letter: c, text: c });
    }
  }
  return { chars, units };
}

const tanween = (u: Unit) => STROKES.test(u.text) || (SMALL_MEEM.test(u.text) && VOWEL.test(u.text));
const bare = (u: Unit, letter: string) => u.letter === letter && !VOWEL.test(u.text);
const nasal = (u: Unit) => bare(u, NOON) || tanween(u);
/* The alif or yaa a tanween sits before is not a sound of its own, with a stop sign over it or not. */
const seat = (u: Unit | undefined, before: Unit | undefined) => !!u && !!before && tanween(before) && /^[\u0627\u0649][\u06D6-\u06DC]?$/.test(u.text);

export function asPrinted(word: string, before?: string, after?: string): string {
  if (!/\{[gw]/.test(word)) return word;
  const { chars, units } = parse(word);
  const prev = before ? parse(before).units : [];
  const all = [...prev, ...units, ...(after ? parse(after).units : [])];
  const marked = new Set(units.filter((u) => u.chars.some((x) => x.rule === "g" || x.rule === "w")));
  units.forEach((u, k) => {
    if (!marked.has(u)) return;
    const i = prev.length + k;
    const own = u.chars.filter((x) => x.rule === "g" || x.rule === "w");
    const set = (rule: string | null, which: (x: Char) => boolean = () => true) => own.filter(which).forEach((x) => (x.rule = rule));
    if (seat(u, all[i - 1])) return set(null);
    const next = seat(all[i + 1], u) ? all[i + 2] : all[i + 1];
    const last = seat(all[i - 1], all[i - 2]) ? all[i - 2] : all[i - 1];

    if (bare(u, NOON)) {
      if (!next) return;
      if (next.letter === BAA) {
        set("s", (x) => !SMALL_MEEM.test(x.c));
        return set("g", (x) => SMALL_MEEM.test(x.c));
      }
      return set((HUM + NO_HUM).includes(next.letter) ? "s" : "g");
    }
    if (bare(u, MEEM) && next && (next.letter === BAA || next.letter === MEEM)) return set(next.letter === BAA ? "g" : null);

    /* The letter itself: what came before went into it with a hum, or it is a noon or meem with a shaddah. */
    const doubled = u.text.includes("\u0651") && (u.letter === NOON || u.letter === MEEM);
    const into = !!last && ((nasal(last) && HUM.includes(u.letter)) || (bare(last, MEEM) && u.letter === MEEM));
    const plainly = !!last && (nasal(last) || (bare(last, MEEM) && u.letter === BAA));
    if (doubled || into) set("g");
    else if (plainly || tanween(u)) set(null);
    /* "shay'in": the source's mark begins a letter early. */
    else if (units[k + 1] && marked.has(units[k + 1]) && tanween(units[k + 1])) set(null);

    if (!tanween(u)) return;
    const meem = SMALL_MEEM.test(u.text);
    const rule = meem ? "g" : next ? ((HUM + NO_HUM).includes(next.letter) ? "s" : "g") : null;
    if (rule) own.filter((x) => (meem ? SMALL_MEEM : STROKES).test(x.c)).forEach((x) => (x.rule = rule));
  });
  let out = "";
  let open: string | null = null;
  for (const { c, rule } of chars) {
    if (rule !== open) out += (open ? "}" : "") + (rule ? `{${rule}` : "");
    open = rule;
    out += c;
  }
  return out + (open ? "}" : "");
}
