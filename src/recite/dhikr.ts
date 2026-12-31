/*
  Counting a dhikr said out loud (owner, 31 Dec: "if I'm saying allahu akbar
  40 times, it should be able to count that").

  The listening model gives, 25 times a second, how likely each Arabic sound
  is. A phrase is a row of sounds, and it has been said each time the sounds
  heard pass through that row closely enough. No words are written down
  and nothing is kept: only the count comes out.

  Pure: no microphone and no model here (src/recite/tally.ts has those), so it
  is tested on its own and on recordings (scripts/dhikr-bench).
*/

/* The model's sounds, in its own order; 0 is "no sound". */
export const TOKENS = "|ءبتثجحخدذرزسشصضطظعغفقكلمنهويںaiuAIU~";
const idOf = (ch: string) => TOKENS.indexOf(ch) + 1;
export const VOCAB = TOKENS.length + 1;

const LONG: Record<string, string> = { a: "A", i: "I", u: "U", A: "a", I: "i", U: "u" };
/* Sounds said in a hurry, or by someone whose first language is not Arabic, come out as their neighbours. Taken, at a small cost. */
const NEAR = ["سصثز", "تطد", "دضظذز", "حهخ", "قكغخ", "ءع", "نںم", "غر"];

type Sound = { same: number[]; near: number[] };
const soundOf = (ch: string): Sound => ({
  same: [ch, LONG[ch], ch === "ن" ? "ں" : undefined].filter((x): x is string => !!x).map(idOf),
  near: [...new Set(NEAR.filter((g) => g.includes(ch)).join(""))].filter((x) => x !== ch).map(idOf),
});

/* ---------- a phrase's sounds, from its vowelled text ---------- */

const MARK = /[\u064b-\u0652\u0670]/;
const SUN = "تثدذرزسشصضطظلن";
/*
  The sounds of vowelled Arabic as it is said, ending on a stop: "سُبْحَانَ
  اللَّهِ" is "سuبحAنaلAه". Doubled letters are one sound here, since the model
  hears them as one. For the app's own adhkar, not for the Quran.
*/
export function sounds(text: string): string {
  const words = text
    .replace(/[^\u0621-\u0652\u0670\u0671 ]/g, " ")
    .replace(/\u0640/g, "")
    .trim()
    .split(/\s+/)
    /* Words written without their long a. */
    .map((w) => w.replace(/لَّه/g, "لَّاه").replace(/إِلَه/, "إِلَاه").replace(/^(وَ|فَ)?هَذ/, "$1هَاذ"));
  let out = "";
  words.forEach((w, k) => {
    const last = k === words.length - 1;
    const cs: { c: string; m: string }[] = [];
    for (const ch of w) {
      if (MARK.test(ch) && cs.length > 0) cs[cs.length - 1].m += ch;
      else cs.push({ c: ch, m: "" });
    }
    /* The joining alif: said only at the start. "Al" loses its l before a sun letter. */
    let i = 0;
    const joined = cs.findIndex((x) => x.c === "ا" || x.c === "ٱ");
    const prefix = joined === 1 && /[وفبك]/.test(cs[0].c);
    if (joined === 0 && out === "") out += cs[1]?.c === "ل" ? "ءa" : "ءi";
    for (; i < cs.length; i++) {
      const { c, m } = cs[i];
      const prev = out[out.length - 1];
      if ((c === "ا" || c === "ٱ") && (i === 0 || (i === 1 && prefix))) {
        if (cs[i + 1]?.c === "ل" && cs[i + 2] && SUN.includes(cs[i + 2].c) && cs[i + 2].m.includes("\u0651")) i++;
        continue;
      }
      if (c === "ل" && i === 0 && cs[1]?.c === "ل" && cs[1].m.includes("\u0651")) {
        out += "لi";
        continue;
      }
      if (c === "ا" || c === "ى") {
        if (prev === "a") out = `${out.slice(0, -1)}A`;
        else if (prev !== "A") out += "A";
        continue;
      }
      if (c === "و" && m === "" && prev === "u") {
        out = `${out.slice(0, -1)}U`;
        continue;
      }
      if (c === "ي" && (m === "" || m === "\u0652") && prev === "i") {
        out = `${out.slice(0, -1)}I`;
        continue;
      }
      const end = last && i === cs.length - 1;
      const con = c === "آ" ? "ءA" : "أإؤئء".includes(c) ? "ء" : c === "ة" ? (end ? "ه" : "ت") : c;
      if (con !== prev) out += con;
      if (m.includes("\u064b")) out += last && i >= cs.length - 2 ? "A" : "aن";
      else if (end) continue;
      else if (m.includes("\u064c")) out += "uن";
      else if (m.includes("\u064d")) out += "iن";
      else if (m.includes("\u0670")) out += "A";
      else if (m.includes("\u064e")) out += "a";
      else if (m.includes("\u064f")) out += "u";
      else if (m.includes("\u0650")) out += "i";
    }
  });
  /* A tanween's own alif, and an n meeting a letter it goes into. */
  return out.replace(/aنA/g, "A").replace(/ن(?=[لر])/g, "").replace(/(.)\1/g, "$1");
}

/*
  What to wait for in a longer dhikr: its closing words, taken far enough back
  that nothing earlier in it sounds the same. So it counts as it is finished,
  and a stumble in the middle does not matter.
*/
const CLOSING = 16;
/* How often `line` would be counted in someone saying `all` clearly: two endings can be near enough to pass for each other. */
function timesIn(all: string, line: string): number {
  const wait = new Spotter(line, ENDING);
  let n = 0;
  for (const ch of all) {
    const row = new Float32Array(VOCAB).fill(-9);
    row[idOf(ch)] = 0;
    for (let k = 0; k < 3; k++) if (wait.push(row)) n++;
  }
  return n;
}
export function closing(text: string): string {
  /* "Peace be upon him" may be said in full or not, so it is not waited for. */
  const parts = text.split("ﷺ");
  const tail = sounds(parts[parts.length - 1]);
  const all = parts.length > 1 && tail.length < CLOSING ? sounds(parts.slice(0, -1).join(" ")) : sounds(text);
  for (let n = CLOSING; n < all.length; n++) {
    const end = all.slice(-n);
    /* Beginning on a consonant, with first sounds not met earlier. */
    if (/^[aiuAIU]/.test(end)) continue;
    if (all.indexOf(end.slice(0, 12)) === all.length - n && timesIn(all, end) === 1) return end;
  }
  return all;
}

/* ---------- the phrases ---------- */

export type PhraseId = "istighfar" | "subhan" | "hamd" | "takbir" | "tahlil" | "salawat";
export type Phrase = { id: PhraseId; name: string; arabic: string; /* Any of these is one. */ sounds: string[] };
/* Only the heart of each, so a longer form of it ("wa atubu ilayh", "wa bihamdih") counts the same. */
export const PHRASES: Phrase[] = [
  { id: "istighfar", name: "Astaghfirullah", arabic: "أَسْتَغْفِرُ اللَّهَ", sounds: ["aستaغفiرuلAه"] },
  { id: "subhan", name: "SubhanAllah", arabic: "سُبْحَانَ اللَّهِ", sounds: ["سuبحAنaلAه"] },
  { id: "hamd", name: "Alhamdulillah", arabic: "الْحَمْدُ لِلَّهِ", sounds: ["aلحaمدuلiلAه"] },
  { id: "takbir", name: "Allahu akbar", arabic: "اللَّهُ أَكْبَرُ", sounds: ["aلAهuءaكبaر", /* Run together, as in quick dhikr: "Allahu wakbar". */ "aلAهuوaكبaر"] },
  { id: "tahlil", name: "La ilaha illa Allah", arabic: "لَا إِلَهَ إِلَّا اللَّهُ", sounds: ["لAءiلAهaءiلaلAه"] },
  { id: "salawat", name: "Salawat", arabic: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ", sounds: ["aلAهuمaصaلi", "صaلaلAهuعaلaي"] },
];

/* ---------- hearing them ---------- */

/* How far from the sounds, a sound, still counts. In the model's own units (natural logs), set on recordings (scripts/dhikr-bench). */
export const LOOSE = 0.7;
/* The same, for a phrase that is being repeated: the next one is most likely that one again, so it may be said less clearly. */
export const WARM = 1;
const WARM_FOR = 25 * 12;
/* But not sooner than this much of the pace it is being said at, or the end of one and the start of the next pass for another. */
const PACE = 0.6;
/* The adhkar: one ending is waited for at a time, so it may be said less clearly than one of several phrases. */
export const ENDING = 0.85;
/* No single moment may cost more than this, so one bad one does not lose the phrase. */
const WORST = 5;
/* A near sound rather than the sound itself; and a sound left out. */
const NEAR_COST = 1;
const SKIP_COST = 3.2;
/* A phrase may be this long, in frames of 40 ms, pauses and all. */
const TOO_LONG = 25 * 8;

/*
  Waits for one row of sounds. Fed a frame at a time (log likelihoods, VOCAB
  long); true on the frame it has been said. A state for each sound and one
  for the quiet between, and any frame may be the start of it.
*/
export class Spotter {
  private readonly row: Sound[];
  private readonly n: number;
  private cost: Float64Array;
  private since: Int32Array;
  private at = 0;
  loose: number;
  constructor(line: string, loose = LOOSE) {
    this.loose = loose;
    this.row = [...line].map(soundOf);
    this.n = this.row.length;
    this.cost = new Float64Array(this.n * 2).fill(Infinity);
    this.since = new Int32Array(this.n * 2);
  }
  reset() {
    this.cost.fill(Infinity);
  }
  push(lp: ArrayLike<number>, from = 0): boolean {
    const { row, n } = this;
    const t = this.at++;
    let top = -Infinity;
    for (let j = 0; j < VOCAB; j++) if (lp[from + j] > top) top = lp[from + j];
    const cap = (x: number) => Math.min(WORST, top - x);
    const quiet = cap(Math.max(lp[from], lp[from + 1]));
    const cost = new Float64Array(n * 2);
    const since = new Int32Array(n * 2);
    /* 2k: the k-th sound. 2k+1: the quiet after it. */
    for (let k = 0; k < n; k++) {
      let b = Infinity;
      let s = t;
      const take = (c: number, w: number) => {
        if (c < b) {
          b = c;
          s = w;
        }
      };
      take(this.cost[2 * k], this.since[2 * k]);
      if (k === 0) take(0, t);
      else {
        take(this.cost[2 * k - 1], this.since[2 * k - 1]);
        take(this.cost[2 * k - 2], this.since[2 * k - 2]);
        /* One sound left out. */
        if (k === 1) take(SKIP_COST, t);
        else {
          take(this.cost[2 * k - 3] + SKIP_COST, this.since[2 * k - 3]);
          take(this.cost[2 * k - 4] + SKIP_COST, this.since[2 * k - 4]);
        }
      }
      let say = -Infinity;
      for (const j of row[k].same) if (lp[from + j] > say) say = lp[from + j];
      for (const j of row[k].near) if (lp[from + j] - NEAR_COST > say) say = lp[from + j] - NEAR_COST;
      cost[2 * k] = b + cap(say);
      since[2 * k] = s;
      const stay = this.cost[2 * k + 1] <= this.cost[2 * k];
      cost[2 * k + 1] = Math.min(this.cost[2 * k + 1], this.cost[2 * k]) + quiet;
      since[2 * k + 1] = stay ? this.since[2 * k + 1] : this.since[2 * k];
      for (const z of [2 * k, 2 * k + 1]) if (t - since[z] > TOO_LONG) cost[z] = Infinity;
    }
    this.cost = cost;
    this.since = since;
    if (cost[2 * n - 2] > this.loose * n) return false;
    this.reset();
    return true;
  }
}

/* Several phrases at once. Each frame: the ones said on it, usually none. */
export function listenFor(lines: { id: string; sounds: string[] }[], loose = LOOSE, warm = loose): { push(lp: ArrayLike<number>, from?: number): string[] } {
  const all = lines.map((l) => ({ id: l.id, last: -WARM_FOR, run: 0, gaps: [] as number[], by: l.sounds.map((x) => new Spotter(x, loose)) }));
  let t = 0;
  return {
    push(lp, from = 0) {
      t++;
      const said: string[] = [];
      for (const x of all) {
        /* Two in a row, and it is being repeated. */
        const now = x.run >= 2 && t - x.last < WARM_FOR && t - x.last > PACE * Math.min(...x.gaps) ? warm : loose;
        for (const s of x.by) s.loose = now;
        const hit = x.by.map((s) => s.push(lp, from)).includes(true);
        /* Two forms of the same phrase, matched on the same words. */
        if (!hit) continue;
        for (const s of x.by) s.reset();
        if (t - x.last < 8) continue;
        if (t - x.last < WARM_FOR) {
          x.run++;
          x.gaps = [...x.gaps.slice(-4), t - x.last];
        } else {
          x.run = 1;
          x.gaps = [];
        }
        x.last = t;
        /* The others are not. */
        for (const o of all) if (o !== x) o.run = 0;
        said.push(x.id);
      }
      return said;
    },
  };
}
