import { FILLER } from "./search";
import { SURAHS } from "./tanzil";
import { THEMES } from "./themes";

/*
  The type-ahead library: well over a thousand natural things a person might
  type, built from the approved topics and the surah list. Typing "i feel"
  offers "I feel anxious", "I feel lonely"; typing "verses about pat" offers
  "Verses about patience". Every phrase leads somewhere real, because each is
  made from a keyword the search already answers.
*/

const FEELING = ["I feel {k}", "Feeling {k}", "What to read when I feel {k}", "Ayahs for when I'm {k}"];
const NOUN = ["Verses about {k}", "Ayahs on {k}"];
/* A keyword that reads as a thing: not a verb ("died"), not a question ("is it too late"). */
const thing = (k: string) =>
  k.split(" ").length <= 2 && !/ed$/.test(k) && !/^(is|will|which|no|lost|out|how|why|can|should)\b/.test(k) && !["decide", "choose", "protect", "passing"].includes(k);

/*
  Only words that finish "I feel ..." (the owner, 13 Dec 2026: "I feel cancer").
  Every other keyword of a feeling topic is a thing, and gets "Verses about ...".
*/
const FEEL_WORDS = new Set([
  "anxious", "worried", "stressed", "overwhelmed", "nervous", "restless", "panicky",
  "sad", "depressed", "down", "low", "miserable", "unhappy", "gloomy", "blue", "heartbroken", "broken", "empty", "numb",
  "lonely", "alone", "lost", "distant", "far from allah", "disconnected",
  "grateful", "thankful", "blessed",
  "guilty", "ashamed", "regretful",
  "afraid", "scared", "frightened", "terrified", "unsafe",
  "angry", "furious", "mad", "irritated", "frustrated", "annoyed",
  "hopeless", "hopeful", "despairing",
  "tempted", "addicted", "envious", "jealous", "confused", "stuck",
  "weak", "tired", "exhausted", "sick", "ill", "unwell",
  "worthless", "insecure", "useless", "unloved", "rejected",
  "wronged", "oppressed", "betrayed", "hurt", "bullied", "mistreated",
]);
const TOPIC = ["Verses about {k}", "Ayahs on {k}", "{K} in the Quran", "What the Quran says about {k}"];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

let built: string[] | null = null;

export function phrases(): string[] {
  if (built) return built;
  const out = new Set<string>();
  for (const t of THEMES) {
    if (!t.verified) continue;
    out.add(t.label);
    /* Only keywords that carry meaning on their own; a filler word like
       "just" would make a phrase the search cannot answer. */
    const words = t.keywords.filter((k) => k.length > 2 && !/\d/.test(k) && k.split(" ").some((w) => !FILLER.has(w)));
    for (const k of words.slice(0, 14)) {
      const forms = t.kind === "feeling" ? (FEEL_WORDS.has(k) ? FEELING : thing(k) ? NOUN : []) : t.kind === "topic" ? TOPIC : ["{K}"];
      for (const f of forms) out.add(f.replace("{k}", k).replace("{K}", cap(k)));
    }
  }
  for (const s of SURAHS) {
    out.add(`Surah ${s.en}`);
    out.add(`${s.en} surah`);
  }
  for (const g of ["Longest surahs", "Shortest surahs", "Meccan surahs", "Medinan surahs", "Last ten surahs", "Surprise me", "Juz Amma"]) out.add(g);
  built = [...out];
  return built;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/* What people most often feel, first in the suggestions, rather than whatever is shortest ("I feel mad"). */
const COMMON = ["sad", "anxious", "lonely", "lost", "stressed", "overwhelmed", "hopeless", "scared", "angry", "guilty", "grateful", "tired", "worried", "empty", "broken", "weak", "confused", "jealous", "low", "down", "mad"];
const commonRank = (toks: string[]) => {
  let best = COMMON.length;
  for (const t of toks) {
    const i = COMMON.indexOf(t);
    if (i >= 0 && i < best) best = i;
  }
  return best;
};

/*
  Completions for what has been typed: every typed word must appear, the last
  one as a prefix. Phrases that start with the query come first, then shorter
  ones, so the list reads like a natural continuation rather than a search
  index.
*/
export function complete(query: string, limit = 5): string[] {
  const q = norm(query);
  if (q.length < 2 || /[؀-ۿ]/.test(query)) return [];
  const words = q.split(" ");
  const last = words.pop()!;
  /* A lone letter after almost nothing ("i c") says too little to suggest anything useful. */
  if (last.length < 2 && q.length < 4) return [];
  const scored: { p: string; score: number }[] = [];
  for (const p of phrases()) {
    const n = norm(p);
    const toks = n.split(" ");
    if (!words.every((w) => toks.includes(w))) continue;
    if (!toks.some((t) => t.startsWith(last))) continue;
    if (n === q) continue;
    const score = (n.startsWith(q) ? 0 : 1000) + commonRank(toks) * 20 + n.length;
    scored.push({ p, score });
  }
  scored.sort((a, b) => a.score - b.score);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const { p } of scored) {
    const key = norm(p);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}
