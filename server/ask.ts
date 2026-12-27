/*
  Ask: type anything, get surahs and ayahs suggested by a free AI.

  GET /quran/ask?q=... returns { line, results: [{ ref, reason }] }.
  GET /quran/ask?q=...&not=2:255,94:5-6 is Show more: up to 6 new places for
  the same question, none sharing an ayah with the refs listed (at most 60).

  The AI only names places, it never writes Quran text: the app shows each
  place with its own Tanzil Arabic and the cached translation. Every ref is
  checked against the real ayah counts and anything that is not a real place
  is dropped, so an invented ref cannot reach the screen.

  Gemini first (GEMINI_API_KEY, GEMINI_MODEL), Groq as the fallback
  (GROQ_API_KEY). Gemini is on prepaid credit since 14 Dec (an empty balance
  answers 402); Groq is on its free tier. Answers are cached in memory per
  normalised query, and the response is edge cached for a day, so a popular
  question costs one call. When no model can answer, ask() throws AskBusy.
*/

import { AsyncLocalStorage } from "node:async_hooks";

import { BOOK } from "./ask-book";
import { ASK_INDEX } from "./ask-index";
import { ayahText } from "./ask-text";
import { buildIndex, isSurahName, lookup, MAX_PLACES, missingLine, nearLine, singleWord, wordLine, type WordAyah, type WordIndex } from "./ask-word";

/* Ayahs per surah, 1 to 114 (Tanzil). */
export const AYAH_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83,
  182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31,
  50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];

/* `near`: not about what was asked, only close to it (the checker says which). */
export type AskResult = { ref: string; reason: string; near?: boolean };
/* `vetted`: the places were checked against the ayahs' own words (vet, below). */
/* `settled`: an empty answer that is final (a word no ayah uses), so it may be kept a while. */
/* `sorted`: the checker has said which places are only close to the question (near), and they come last; `related`: what those are about. */
/* `unchecked`: the checker failed (timed out, out of quota), as opposed to rejecting the places; never kept or cached as final. */
/* `ayahsFirst`: made since ayahs lead and whole surahs follow (18 Dec); an older answer that is whole surahs only is asked again, once. */
export type AskAnswer = { line: string; results: AskResult[]; vetted?: boolean; settled?: boolean; unchecked?: boolean; sorted?: boolean; related?: string; ayahsFirst?: boolean };

/*
  The models are out of their allowance, down or too slow, as opposed to
  having nothing to say. The handler answers 503, never cached, and the app
  says search is busy instead of "Nothing found" (owner, 18 Dec).
*/
export class AskBusy extends Error {
  constructor(why = "ask_busy") {
    super(why);
    this.name = "AskBusy";
  }
}

/* "I'm bored?" and "im bored" are the same question, so they share one answer. Keep in step with askKey in src/quran/remote.ts. */
export function normalizeQuery(q: string): string {
  return q
    .toLowerCase()
    .replace(/['\u2019`]/g, "")
    .replace(/[?!.,;"()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/*
  The question without pure framing, so "what does the quran say about
  music", "verses about music" and "music in the quran" find the answer kept
  for "music". Only words that ask for places are dropped; anything that
  changes the question (ruling, haram, can, my, not, a person) stays, so a
  personal question never lands on a general one (owner, 14 Dec).
*/
const FRAME_START = /^(?:please |can you |could you )?(?:(?:tell me |show me )?(?:what|where) (?:does|do|did) (?:the )?(?:quran|quraan|koran|allah|god|islam) (?:say|says|talk|speak|mention)(?: anything)? (?:about|on|regarding) |(?:what|where) (?:the )?(?:quran|allah) (?:says|said) (?:about|on) |where (?:in|does) the quran (?:talk about|mention|speak about) |where in the quran (?:is|are) |(?:show me |give me |find |is there |are there )?(?:a |an |any |some )?(?:quran |quranic )?(?:verses|verse|ayahs|ayat|ayaat|ayah|passages|passage) (?:about|on|for|regarding|that talks? about|that mentions?|mentioning) |(?:the )?quran on |tell me about )/;
const FRAME_END = / (?:in the quran|in quran|in the quraan|according to the quran)$/;
/* "stars" and "the stars" are one topic: the other spelling, for looking up ready answers. */
export function withOrWithoutThe(q: string): string {
  return q.startsWith("the ") ? q.slice(4) : `the ${q}`;
}
export function canonicalQuery(q: string): string {
  const c = q.replace(FRAME_START, "").replace(FRAME_END, "").trim();
  return c.length >= 3 ? c : q;
}

/* "2:255", "2:255-257" or "36". Returns the cleaned ref, or null if it is not a real place. */
export function checkRef(raw: string): string | null {
  const m = String(raw).trim().match(/^(\d{1,3})(?::(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?$/);
  if (!m) return null;
  const s = Number(m[1]);
  if (s < 1 || s > 114) return null;
  if (!m[2]) return String(s);
  const n = AYAH_COUNTS[s - 1];
  const a = Number(m[2]);
  let b = m[3] ? Number(m[3]) : a;
  if (a < 1 || a > n || b < a || b > n) return null;
  /* A long passage (a whole story) starts at its first ten ayahs. */
  if (b - a > 9) b = a + 9;
  return a === b ? `${s}:${a}` : `${s}:${a}-${b}`;
}

/* A ref as [surah, first ayah, last ayah], with no trimming; a whole surah covers every ayah. */
function span(raw: string): [number, number, number] | null {
  const m = String(raw).trim().match(/^(\d{1,3})(?::(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?$/);
  if (!m) return null;
  const s = Number(m[1]);
  if (s < 1 || s > 114) return null;
  const n = AYAH_COUNTS[s - 1];
  if (!m[2]) return [s, 1, n];
  const a = Number(m[2]);
  const b = Math.min(m[3] ? Number(m[3]) : a, n);
  if (a < 1 || a > n || b < a) return null;
  return [s, a, b];
}

/* True when two refs share any ayah ("2:255" and "2:254-256", or "94" and "94:5"). */
export function overlaps(x: string, y: string): boolean {
  const a = span(x);
  const b = span(y);
  return !!a && !!b && a[0] === b[0] && a[1] <= b[2] && b[1] <= a[2];
}

/*
  Ayahs before whole surahs (owner, 18 Dec: "what will happen to us on
  judgment day" gave four whole surahs; "it should always prioritize
  individual ayat"). A whole surah leads only when the search asks for a
  surah: by the word, or by being a surah's name and nothing else.
  Keep in step with src/quran/askOrder.ts.
*/
export function asksForSurah(q: string): boolean {
  return /\b(?:surahs?|surat|suras?|soorah|chapters?|quls?)\b/.test(q) || isSurahName(q);
}
const wholeSurah = (ref: string) => !ref.includes(":");
/* Two or more places, every one a whole surah. */
export function surahsOnly(a: Pick<AskAnswer, "results">): boolean {
  return a.results.length >= 2 && a.results.every((r) => wholeSurah(r.ref));
}
/* The same places, single ayahs and ranges first, whole surahs after (the other way round when a surah was asked for); the places only close to the search stay last. */
export function ayahsFirst<T extends Pick<AskAnswer, "results">>(a: T, q: string): T {
  if (!a.results.some((r) => wholeSurah(r.ref))) return a;
  const surahLeads = asksForSurah(q);
  const rank = (r: AskResult) => (r.near ? 2 : 0) + (wholeSurah(r.ref) === surahLeads ? 0 : 1);
  const results = a.results.map((r, i) => ({ r, i })).sort((x, y) => rank(x.r) - rank(y.r) || x.i - y.i).map((x) => x.r);
  return results.every((r, i) => r === a.results[i]) ? a : { ...a, results };
}
/* Kept from before ayahs led: whole surahs only, for a search that did not ask for a surah. */
function needsAyahs(a: AskAnswer | null | undefined, q: string): a is AskAnswer {
  return !!a && !a.ayahsFirst && surahsOnly(a) && !asksForSurah(q);
}

/* The `not` list for Show more: "2:255,94:5-6,36" cleaned, deduped, at most 60 refs. */
export const MAX_NOT = 60;
export function cleanNot(raw: string | string[]): string[] {
  const parts = Array.isArray(raw) ? raw : String(raw).split(",");
  const out: string[] = [];
  for (const p of parts) {
    const t = String(p).trim().replace(/\s+/g, "");
    if (!t || !span(t) || out.includes(t)) continue;
    out.push(t);
    if (out.length >= MAX_NOT) break;
  }
  return out;
}

/* Drops every result that shares an ayah with a place already shown. */
export function withoutShown(answer: AskAnswer, not: string[]): AskAnswer {
  return { line: answer.line, results: answer.results.filter((r) => !not.some((n) => overlaps(r.ref, n))) };
}

const SYSTEM = `You help people find places in the Quran. The user types anything: a feeling, a topic, a story, a question, a half-remembered verse, a situation in their life.
Reply with JSON only: {"line": string, "results": [{"ref": string, "reason": string}]}.
- "ref" is a surah number ("18"), an ayah ("2:255"), or a short range ("94:5-6", at most 10 ayahs). Use the standard Hafs numbering.
- Give 3 to 6 results, the best first. Only cite places you are certain are correct and relevant.
- Ayahs come first. For a topic, a feeling, a question or a situation, cite the single ayahs or short ranges that speak to it most directly, also when they sit inside a surah that is all about it: for what happens on the Day of Judgement give "99:6-8", "21:47", "39:68-70", not "99". A whole surah comes first only when the user asks for a surah (its name, or "a surah for ..."). Otherwise a whole surah may only follow the ayahs, as the last one or two results, when the whole surah is about what was asked. Never reply with whole surahs only unless a surah was asked for.
- "reason" is one short plain sentence (under 16 words) on why this place answers them. Never quote or paraphrase the Quran's wording in it; describe it.
- "line" is one short, warm sentence (under 14 words) introducing the results. It must read correctly on its own: keep every word of the request its meaning depends on. For "giving something up for the sake of Allah" write "giving something up for Allah's sake", never "giving up for Allah's sake", which means quitting.
- The request may have been spoken and misheard by a phone. When a word makes no sense where it stands but sounds like a common Islamic word, answer for that word: "for the sake of a law" is "for the sake of Allah", "sober in hardship" is "sabr in hardship", "Coraline" or "whore Elaine" is "hur al ayn". Use the right word in "line".
- Never give an Islamic ruling or verdict, in "line" or "reason": never say something is halal, haram, permitted, forbidden for the user, obligatory or a sin, and never tell the user what they must or should do. When someone asks for a ruling (is X haram, can I do X, how much do I pay), only point to where the Quran speaks about the topic and describe what each place says. In that case "line" says these are the places the Quran speaks about it, and that a qualified scholar can give a ruling.
- People and events count: prophets, the companions of the Prophet (the Muhajirun and Ansar, the pledge under the tree, the cave, Badr, Uhud, the Trench, Hunayn, Tabuk, the slander), Maryam, Luqman, the people of the cave. Name the passages that speak about them, even when the names are not in the text.
- Every "reason" must be true to what that place actually says. Never attach a meaning to a ref you are unsure of; leave the ref out instead.
- Return no results only for requests that have nothing to do with the Quran, Islam, faith or life (for example code, sports scores, maths). Everything else gets results: {"line": "", "results": []}.
`;

/* Gemini's free tier allows plenty of tokens a minute, so it gets the vetted
   index too. Groq's free tier allows about 8,000 tokens a minute, which the
   index would spend in three questions, so Groq gets the plain prompt. */
const SYSTEM_INDEXED = `${SYSTEM}
- Below is a vetted index of well known places. When the request matches an entry, cite from that entry first, choosing the ayahs most on point. Where an entry names a whole surah, cite the ayahs inside it that answer the request, and the whole surah after them at most. For anything else, cite only places you are certain of.

INDEX
${ASK_INDEX}`;

function parse(text: string): AskAnswer {
  let body: unknown = {};
  try {
    body = JSON.parse(text);
  } catch {
    /* Broken JSON counts as no answer, so the next model is tried. */
    const m = text.match(/\{[\s\S]*\}/);
    try {
      body = m ? JSON.parse(m[0]) : {};
    } catch {
      body = {};
    }
  }
  const o = (body ?? {}) as { line?: unknown; results?: unknown };
  const seen = new Set<string>();
  const results: AskResult[] = [];
  for (const r of Array.isArray(o.results) ? o.results : []) {
    const ref = checkRef((r as { ref?: unknown })?.ref as string);
    const said = String((r as { reason?: unknown })?.reason ?? "").trim().slice(0, 160);
    const reason = RULING.test(said) ? "" : said;
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    results.push({ ref, reason });
    if (results.length >= 6) break;
  }
  const line = typeof o.line === "string" ? o.line.trim().slice(0, 160) : "";
  return { line: RULING.test(line) && !/scholar/i.test(line) ? "" : line, results };
}

/* A last guard: text that reads as a ruling is dropped (the place stays, its note goes). */
const RULING = /\b(haram|halal|fatwa|impermissible|permissible|not allowed|is allowed|are allowed|you must|you should|you are required|obligatory on you|it is a sin|makruh|mustahabb?)\b/i;

/*
  Which model is fastest right now (owner, 15 Dec: Gemini swings from one to
  five seconds and often answers "high demand", so pick by how each has done
  lately). Every model call is timed; the order of models for an answer and
  for its check follows their recent speed, with failures counting heavily.
  The server also loads the last hour from the database (seedCalls) and
  tests the Gemini models now and then (probeModels).

  A request can carry a trace (withTrace): how it was answered and each call,
  for the search timing log (durus-web search_timings, first month only).
*/
export type AskCall = { model: string; role: "first" | "vet"; ms: number; ok: boolean; at: number };
export type AskTrace = { path: string; calls: AskCall[] };
const traces = new AsyncLocalStorage<AskTrace>();
export function withTrace<T>(t: AskTrace, fn: () => Promise<T>): Promise<T> {
  return traces.run(t, fn);
}
function tracePath(path: string) {
  const t = traces.getStore();
  if (t && !t.path) t.path = path;
}

const RECENT_MS = 60 * 60 * 1000;
const recent: AskCall[] = [];
function keepCall(c: AskCall) {
  recent.push(c);
  if (recent.length > 400) recent.splice(0, recent.length - 400);
  traces.getStore()?.calls.push(c);
}
/* Calls from other server instances, from the database. */
export function seedCalls(calls: AskCall[]) {
  const have = new Set(recent.map((c) => `${c.model}|${c.at}|${c.ms}`));
  for (const c of calls) if (!have.has(`${c.model}|${c.at}|${c.ms}`)) recent.push(c);
  recent.sort((a, b) => a.at - b.at);
  if (recent.length > 400) recent.splice(0, recent.length - 400);
}
function timed<T>(model: string, role: AskCall["role"], fn: () => Promise<T>): Promise<T> {
  const t0 = Date.now();
  return fn().then(
    (v) => {
      keepCall({ model, role, ms: Date.now() - t0, ok: true, at: t0 });
      return v;
    },
    (e: unknown) => {
      keepCall({ model, role, ms: Date.now() - t0, ok: false, at: t0 });
      throw e;
    },
  );
}
/* Before there is any data: what each model usually takes. */
const USUAL_MS: Record<string, number> = { "gemini-flash-lite-latest": 1500, "openai/gpt-oss-120b": 1700, "gemini-flash-latest": 2500 };
/* Lower is better: the median of recent good calls, plus a heavy cost for each recent failure. */
export function modelScore(model: string, role: AskCall["role"], now = Date.now()): number {
  const mine = recent.filter((c) => c.model === model && now - c.at < RECENT_MS && (c.role === role || role === "first"));
  const ok = mine.filter((c) => c.ok).map((c) => c.ms).sort((a, b) => a - b);
  const base = ok.length >= 2 ? ok[Math.floor(ok.length / 2)] : (USUAL_MS[model] ?? 3000);
  const failRate = mine.length > 0 ? (mine.length - ok.length) / mine.length : 0;
  return base + failRate * 5000;
}
function bySpeed<T extends { model: string }>(list: T[], role: AskCall["role"]): T[] {
  const now = Date.now();
  return list
    .map((x, i) => ({ x, i, score: modelScore(x.model, role, now) }))
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map((e) => e.x);
}

/* A tiny real request to each Gemini model, timed like any other call (Groq's daily allowance is too small to spend on tests). */
export async function probeModels(env: Record<string, string | undefined>): Promise<AskCall[]> {
  if (!env.GEMINI_API_KEY) return [];
  const out: AskCall[] = [];
  for (const model of [env.GEMINI_MODEL ?? "gemini-flash-lite-latest", env.GEMINI_BACKUP_MODEL && env.GEMINI_BACKUP_MODEL !== "none" ? env.GEMINI_BACKUP_MODEL : GEMINI_BACKUP]) {
    const before = recent.length;
    await timed(model, "first", () => gemini("patience", env.GEMINI_API_KEY!, model)).catch(() => null);
    out.push(...recent.slice(before));
  }
  return out;
}

async function groq(q: string, key: string, model: string): Promise<AskAnswer> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_completion_tokens: 2500,
      ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "medium" } : {}),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: q },
      ],
    }),
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`groq ${res.status} ${(await res.text()).slice(0, 160)}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return parse(data.choices?.[0]?.message?.content ?? "");
}

async function gemini(q: string, key: string, model: string): Promise<AskAnswer> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INDEXED }] },
      contents: [{ role: "user", parts: [{ text: q }] }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(4500),
  });
  /* Over the free tier's per minute limit: rest Gemini for a minute and let Groq answer. */
  /* 429: over the per-minute limit. 402: the prepaid balance is empty (14 Dec). Either way the other models answer for a while. */
  if (res.status === 429 || res.status === 402) geminiRestUntil = Date.now() + (res.status === 402 ? 600_000 : 60_000);
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return parse(data.candidates?.[0]?.content?.parts?.[0]?.text ?? "");
}

let geminiRestUntil = 0;

/*
  A ceiling on calls to the main Gemini model per server instance per day
  (GEMINI_DAILY_CAP, default 1000; a search is up to two calls). A guard on
  spending now that the key is prepaid. Past it Groq and the backup Gemini
  model answer; the backup model is not counted here.
*/
let capDay = "";
let capUsed = 0;
function geminiAllowed(env: Record<string, string | undefined>): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== capDay) {
    capDay = today;
    capUsed = 0;
  }
  return Date.now() >= geminiRestUntil && capUsed < Number(env.GEMINI_DAILY_CAP ?? 1000);
}

/*
  The checker (owner, 14 Dec: "I'm anxious and can't sleep" brought up
  At-Talaq 65:2, an ayah about the terms of divorce that only ENDS with "whoever
  is mindful of Allah, He makes a way out"). A model picks places from memory,
  and memory keeps a famous phrase while forgetting what the rest of its ayah
  is about. So every answer, before it is kept, is read again by a model that
  is given the ayahs' real Arabic and the question, and decides for each place:
  keep it, trim it to the ayahs that actually fit, or drop it because its main
  subject is something else. Whole surahs are judged by name.

  The same check runs again when a reader taps "Not a good match" (flag), with
  their note as a hint, so answers learn from the people using them.
*/
const VET = `You check search results for a Quran app. A user asked a question; a first pass suggested places in the Quran. You are given each place with the real text of its ayahs (Arabic). For each place decide:
- "keep": read from its first ayah, the place is clearly about what the user asked.
- "trim": only some of its ayahs fit. Give "ref" as the smallest range or single ayah inside the place that fits, so the reader starts where the fitting part starts.
- "drop": its main subject is unrelated to the question, and only a passing phrase touches it. Example: an ayah setting out divorce terms that ends with a line about trusting Allah does not answer "I am anxious".
Check two things for every place, in order:
1. Its first ayah. If the first ayah of a range is mainly about something else, the place must be trimmed to start at the first ayah that fits (or dropped if none does). A single ayah whose main subject is something else is dropped. Example: for "I am anxious", "65:2-3" becomes "65:3", because 65:2 is about the terms of divorce.
2. The place as a whole. A place about one part of what was asked still fits: one of two people named, one event in a story, one side of a topic. A place the question names by itself (a surah or ayah asked for) always fits. Do not drop a place only because it is broad; drop it when its subject is unrelated.
Judge what the ayahs say from the Arabic you are given, not from memory. A reader sees each place from its first ayah.
Also give "about" for every place you keep or trim: true when what the user asked for is itself there in the ayahs, false when the place is only close to it, such as a wider subject it belongs to. Example: for "hur al ayn", 55:72 is true, and 47:15, which describes the rivers of Paradise and has no hur in it, is false. For a feeling or a situation, an ayah that speaks to it is true.
When some are false, give "related" once: two to five plain words for what those places are about, to finish the sentence "Here are verses about ...", such as "the delights of Paradise". Otherwise "related" is "".
Also give "reason": one plain sentence under 22 words, true to the text, starting with a verb such as "Speaks of", "Reminds that", "Describes", "Promises that". Never quote the Quran's wording, never give a ruling, never tell the user what they must do.
Reply with JSON only: {"results": [{"n": number, "verdict": "keep" | "trim" | "drop", "about": boolean, "ref": string, "reason": string}], "related": string}.`;

/* The real words of a place, for the checker: up to ten ayahs, or the surah's name for a whole surah. */
function placeText(ref: string): string {
  const sp = span(ref);
  if (!sp) return "";
  const [s, a, b] = sp;
  if (!ref.includes(":")) return `(the whole of surah ${s})`;
  const lines: string[] = [];
  for (let i = a; i <= Math.min(b, a + 9); i++) lines.push(`${s}:${i} ${ayahText(s, i)}`);
  return lines.join("\n");
}

/* True when `inner` lies inside `outer`, so a trim can only narrow a place, never move it. */
function inside(inner: string, outer: string): boolean {
  const x = span(inner);
  const y = span(outer);
  return !!x && !!y && x[0] === y[0] && x[1] >= y[1] && x[2] <= y[2];
}

/* Applies the checker's verdicts. Anything unclear keeps the original place. */
export function applyVerdicts(answer: AskAnswer, verdicts: unknown, more = false): AskAnswer {
  const list = Array.isArray((verdicts as { results?: unknown })?.results) ? ((verdicts as { results: unknown[] }).results as { n?: unknown; verdict?: unknown; ref?: unknown; reason?: unknown; about?: unknown }[]) : [];
  const out: AskResult[] = [];
  answer.results.forEach((r, i) => {
    const v = list.find((x) => Number(x?.n) === i + 1);
    const verdict = String(v?.verdict ?? "keep");
    if (verdict === "drop") return;
    const said = String(v?.reason ?? "").trim().slice(0, 180);
    const reason = said && !RULING.test(said) ? said : r.reason;
    const near = v?.about === false ? { near: true } : {};
    if (verdict === "trim") {
      const ref = checkRef(String(v?.ref ?? ""));
      if (ref && inside(ref, r.ref)) {
        out.push({ ref, reason, ...near });
        return;
      }
    }
    out.push({ ref: r.ref, reason, ...near });
  });
  /* Two places trimmed to the same ayahs count once. */
  const seen = new Set<string>();
  const { related: _, ...rest } = answer;
  return { ...rest, ...inOrder(out.filter((r) => !seen.has(r.ref) && seen.add(r.ref)), verdicts, more), vetted: true };
}

/* A few words for what the close places are about, or "". */
function relatedWords(said: unknown): string {
  const t = typeof said === "string" ? said.trim().replace(/[.:\s]+$/, "") : "";
  return t.length > 50 || RULING.test(t) ? "" : t;
}

/* Places about what was asked first, then the ones only close to it, with a few words for what those are about. All of them close, or none: no split, except under Show more, where the list above is the part about it. */
function inOrder(results: AskResult[], verdicts: unknown, more = false): Pick<AskAnswer, "results" | "related" | "sorted"> {
  const about = results.filter((r) => !r.near);
  const near = results.filter((r) => r.near);
  if (near.length === 0 || (about.length === 0 && !more)) return { results: results.map(({ near: _, ...r }) => r), sorted: true };
  const related = relatedWords((verdicts as { related?: unknown })?.related);
  return { results: [...about, ...near], ...(related ? { related } : {}), sorted: true };
}

/* An answer already checked, from before places were told apart: only that is added, nothing is dropped or reworded. */
export function applyOrder(answer: AskAnswer, verdicts: unknown): AskAnswer {
  const list = Array.isArray((verdicts as { results?: unknown })?.results) ? (verdicts as { results: { n?: unknown; about?: unknown }[] }).results : [];
  const results = answer.results.map((r, i) => ({ ref: r.ref, reason: r.reason, ...(list.find((x) => Number(x?.n) === i + 1)?.about === false ? { near: true } : {}) }));
  return { ...answer, ...inOrder(results, verdicts) };
}

async function judge(prompt: string, env: Record<string, string | undefined>): Promise<unknown> {
  const viaGemini = async (model: string): Promise<string> => {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: VET }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(4000),
    });
    /* 429: over the per-minute limit. 402: the prepaid balance is empty (14 Dec). Either way the other models answer for a while. */
  if (res.status === 429 || res.status === 402) geminiRestUntil = Date.now() + (res.status === 402 ? 600_000 : 60_000);
    if (!res.ok) throw new Error(`gemini ${res.status}`);
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  };
  const viaGroq = async (model: string): Promise<string> => {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_completion_tokens: 2000,
        ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: VET },
          { role: "user", content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`groq ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? "";
  };
  /*
    Groq checks first: about half a second, where Gemini took one to five and
    often answered "high demand" (owner, 15 Dec: a search took 6 s). Its free
    allowance is 100 a day per model; once spent it fails at once and Gemini
    checks, as before.
  */
  const list: { model: string; run: () => Promise<string> }[] = [];
  const groqMain = env.GROQ_MODEL ?? "openai/gpt-oss-120b";
  if (env.GROQ_API_KEY) list.push({ model: groqMain, run: () => viaGroq(groqMain) });
  /* GEMINI_VET_MODEL: a different model for the check, when it is worth it (server/eval-ask.ts compares). */
  const vetGemini = env.GEMINI_VET_MODEL ?? env.GEMINI_MODEL ?? "gemini-flash-lite-latest";
  if (env.GEMINI_API_KEY && geminiAllowed(env))
    list.push({
      model: vetGemini,
      run: () => {
        capUsed++;
        return viaGemini(vetGemini);
      },
    });
  const backup = env.GEMINI_BACKUP_MODEL ?? GEMINI_BACKUP;
  if (env.GEMINI_API_KEY && env.GEMINI_BACKUP_MODEL !== "none" && Date.now() >= geminiRestUntil) list.push({ model: backup, run: () => viaGemini(backup) });
  if (env.GROQ_API_KEY) for (const m of GROQ_BACKUPS) list.push({ model: m, run: () => viaGroq(m) });
  if (list.length === 0) throw new Error("vet_not_configured");
  /* Fastest lately first; Groq leads until its allowance runs out or it slows down. */
  const tries = bySpeed(list, "vet").map((x) => () => timed(x.model, "vet", x.run));
  const parsed = (t: () => Promise<string>) => t().then((text) => JSON.parse(text) as unknown);
  const r = await race(tries.map((t) => () => parsed(t)), 1200, undefined, VET_LIMIT_MS);
  if ("v" in r) return r.v;
  throw r.failed;
}

/*
  The models in order, at most three at once: the first starts now; the next
  starts after `ms` if nothing has come back, or at once when one fails, so a
  model that is out of its allowance or overloaded costs milliseconds, not a
  timeout. The first result `accept` takes wins (owner, 14 Dec: as fast as
  possible). Null when every model failed or none was accepted.
*/
/*
  `limit`: the whole race gives up after this long, whatever is still running,
  so a search can never outlast the app's own wait (18 Dec). `failures` counts
  the models that failed, to tell "busy" from "nothing to say".
*/
async function race<T>(tries: (() => Promise<T>)[], ms: number, accept: (v: T) => boolean = () => true, limit = 0): Promise<{ v: T } | { failed: unknown; rejected: T[]; failures: number }> {
  return new Promise((resolve) => {
    let next = 0;
    let running = 0;
    let over = false;
    let failed: unknown = new Error("no_tries");
    let failures = 0;
    const rejected: T[] = [];
    let timer: ReturnType<typeof setTimeout> | null = null;
    const end = limit > 0 ? setTimeout(() => finish(new Error("ask_timeout")), limit) : null;
    const finish = (late?: Error) => {
      if (over) return;
      over = true;
      if (timer) clearTimeout(timer);
      if (end) clearTimeout(end);
      resolve({ failed: late ?? failed, rejected, failures: failures + (late ? 1 : 0) });
    };
    const finishIfDone = () => {
      if (!over && running === 0 && next >= tries.length) finish();
    };
    const start = () => {
      if (over || next >= tries.length) return finishIfDone();
      const t = tries[next++];
      running++;
      if (timer) clearTimeout(timer);
      /* If this one is slow, the next joins it. */
      timer = setTimeout(() => running < 3 && start(), ms);
      t().then(
        (v) => {
          running--;
          if (over) return;
          if (accept(v)) {
            over = true;
            if (timer) clearTimeout(timer);
            if (end) clearTimeout(end);
            resolve({ v });
          } else {
            rejected.push(v);
            start();
          }
        },
        (e: unknown) => {
          running--;
          failed = e;
          failures++;
          if (!over) start();
        },
      );
    };
    start();
  });
}

function vetPrompt(q: string, answer: AskAnswer, note?: string): string {
  const places = answer.results.map((r, i) => `[${i + 1}] ${r.ref}  (first pass said: ${r.reason || "no reason"})\n${placeText(r.ref)}`).join("\n\n");
  return `Question: ${q}${note ? `\nA reader of these results said: ${note}` : ""}\n\nPlaces:\n${places}`;
}

/* Checks an answer against the ayahs' own words. `note` is a reader's flag, passed on as a hint. On any failure the answer comes back unchanged and unmarked. */
export async function vet(q: string, raw: AskAnswer, env: Record<string, string | undefined>, note?: string, more = false): Promise<AskAnswer> {
  /* A mark left by a check that failed earlier does not outlive this one. */
  const { unchecked: _, ...answer } = raw;
  if (answer.results.length === 0) return answer;
  const prompt = vetPrompt(q, answer, note);
  try {
    const checked = applyVerdicts(answer, await judge(prompt, env), more);
    /* A checker that throws everything out is more likely wrong than the whole first pass: keep the original, unmarked. */
    return checked.results.length > 0 ? checked : answer;
  } catch {
    return { ...answer, unchecked: true };
  }
}

/*
  One-word searches (ask-word.ts). The host hands over where the English
  translation comes from (setWordSource, Quran Foundation through the
  handler); it loads once, in the background, as soon as it is handed over.
*/
let wordSource: (() => Promise<WordAyah[]>) | null = null;
let wordIndex: WordIndex | null = null;
let wordTexts: Map<string, string> | null = null;
let wordLoading: Promise<WordIndex | null> | null = null;
export function setWordSource(f: () => Promise<WordAyah[]>): void {
  if (wordSource) return;
  wordSource = f;
  void loadWords();
}
function loadWords(): Promise<WordIndex | null> {
  if (wordIndex) return Promise.resolve(wordIndex);
  if (!wordSource) return Promise.resolve(null);
  return (wordLoading ??= wordSource().then(
    (ayahs) => {
      wordTexts = new Map(ayahs.map((a) => [a.key, a.text]));
      return (wordIndex = buildIndex(ayahs));
    },
    () => {
      /* Tried again on the next word search. */
      wordLoading = null;
      return null;
    },
  ));
}
/* One ayah's English from the kept translation (Sahih International, id 20), if loaded. */
export function keptEnglish(key: string): string | undefined {
  return wordTexts?.get(key);
}
/* Waits for the translation at most this long; past it the word goes the usual way. */
const WORD_WAIT_MS = 2500;

type WordResult = { answer: AskAnswer | null; absent: boolean };
async function wordAnswer(w: string): Promise<WordResult> {
  const none: WordResult = { answer: null, absent: false };
  const index = await Promise.race([loadWords(), new Promise<null>((r) => setTimeout(() => r(null), WORD_WAIT_MS))]);
  if (!index) return none;
  const hit = lookup(index, w);
  if (hit.topic) return none;
  if (hit.keys.length === 0) return { ...none, absent: true };
  /* "pateince" is "patience", which has a ready answer. */
  const ready = hit.corrected ? BOOK[hit.word] : undefined;
  if (ready && ready.vetted) return { ...none, answer: ready };
  if (hit.keys.length > MAX_PLACES) return none;
  const reason = `Uses the word "${hit.word}".`;
  return { ...none, answer: { line: wordLine(hit.word, hit.keys.length), results: hit.keys.map((ref) => ({ ref, reason })), vetted: true } };
}

const cache = new Map<string, AskAnswer>();
/* For server/eval-ask.ts: each model is measured from a cold start. */
export function clearAskCache(): void {
  cache.clear();
}
const MAX_CACHE = 2000;

/* Where answers are kept for good (the web server's database). Optional: without
   one, answers live only in this instance's memory and the edge cache. */
export type AskStore = {
  get(q: string): Promise<AskAnswer | null>;
  /* Writes over an earlier answer for the same question (a checked or flagged answer replaces the old).
     `vec` is the question's meaning (embedQuery), kept for near matches; `alias` marks an answer reused
     from another question, which is never matched against itself (no drift from question to question). */
  put(q: string, answer: AskAnswer, opts?: { vec?: number[] | null; alias?: boolean }): Promise<void>;
  /* The kept, originally answered question nearest in meaning to `vec`, with its cosine similarity. */
  near?(vec: number[]): Promise<{ q: string; answer: AskAnswer; sim: number } | null>;
};

/*
  Near matches (owner, 14 Dec: "if Johnny asks A and someone asks A a week
  later it should be instant", but a nuanced question must never get a
  generic answer: "I just lost my job" is not "hardship").

  Calibrated on pairs (npx tsx server/near-pairs.ts, 14 Dec): same-meaning
  pairs scored up to 1.0, different ones up to 0.972 ("can a muslim man /
  woman marry a christian"). At REUSE and above the kept answer is used as
  is; between CHECK and REUSE a quick model is asked whether one answer
  serves both, situation included (it said "different" for every different
  pair, and erred safe on two same ones). A question about the asker (I, my)
  never takes an answer to one that is not, and the other way round.
*/
const REUSE = 0.985;
const CHECK = 0.93;
const PERSONAL = /\b(i|im|ive|id|ill|me|my|mine|myself|we|our|us)\b/;

/* The meaning of a question as numbers (Gemini embeddings, free). Null on any failure or after 800 ms: never in the way. */
export async function embedQuery(text: string, env: Record<string, string | undefined>): Promise<number[] | null> {
  return (await embedMany([text], env))?.[0] ?? null;
}
export async function embedMany(texts: string[], env: Record<string, string | undefined>, timeoutMs = 800): Promise<number[][] | null> {
  if (!env.GEMINI_API_KEY || texts.length === 0) return null;
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        requests: texts.map((t) => ({
          model: "models/gemini-embedding-001",
          content: { parts: [{ text: canonicalQuery(normalizeQuery(t)) }] },
          taskType: "SEMANTIC_SIMILARITY",
          outputDimensionality: 768,
        })),
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { embeddings?: { values?: number[] }[] };
    const out = (data.embeddings ?? []).map((e) => e.values ?? []);
    return out.length === texts.length && out.every((v) => v.length === 768) ? out : null;
  } catch {
    return null;
  }
}

/* Between CHECK and REUSE: does one answer serve both questions? Groq, about half a second; false on any doubt. */
export async function sameQuestion(a: string, b: string, env: Record<string, string | undefined>): Promise<boolean> {
  if (!env.GROQ_API_KEY) return false;
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model: env.GROQ_MODEL ?? "openai/gpt-oss-120b",
        temperature: 0,
        max_completion_tokens: 300,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Two searches in a Quran app. Answer {"same": true} only if they ask the same thing in different words, so one list of Quran places with one opening line would answer both equally well, including the asker\'s situation and feelings, the exact subject, who it is about, and whether it asks for a ruling. Otherwise {"same": false}. When unsure, false.',
          },
          { role: "user", content: `A: ${a}\nB: ${b}` },
        ],
      }),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return (JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as { same?: unknown }).same === true;
  } catch {
    return false;
  }
}

/* A kept answer to a question that means the same as `q`, or null. */
async function nearAnswer(q: string, vec: number[], store: AskStore, env: Record<string, string | undefined>): Promise<AskAnswer | null> {
  const m = await store.near!(vec).catch(() => null);
  if (!m || !m.answer?.results?.length || m.q === q) return null;
  /* Never an answer the checker has not read, nor whole surahs only from before ayahs led. */
  if (!m.answer.vetted || needsAyahs(m.answer, m.q) || needsAyahs(m.answer, q)) return null;
  if (PERSONAL.test(q) !== PERSONAL.test(m.q)) return null;
  if (m.sim >= REUSE) return m.answer;
  if (m.sim >= CHECK && (await sameQuestion(q, m.q, env))) return m.answer;
  return null;
}

/* Gemini first: it knows where things are in the Quran far better. Groq is the fallback. */
/*
  Free tiers are small (Groq, 14 Dec: 100 requests a day per model), so the
  work goes to Gemini and the others stand by: Groq starts only when Gemini is
  slow (firstAnswer's hedge) or failing, then the second Gemini model, then
  the last Groq ones. Each model has its own daily allowance.
*/
const GEMINI_BACKUP = "gemini-flash-latest";
const GROQ_BACKUPS = ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"];
function models(prompt: string, env: Record<string, string | undefined>): (() => Promise<AskAnswer>)[] {
  const list: { model: string; run: () => Promise<AskAnswer> }[] = [];
  const main = env.GEMINI_MODEL ?? "gemini-flash-lite-latest";
  if (env.GEMINI_API_KEY && geminiAllowed(env))
    list.push({
      model: main,
      run: () => {
        capUsed++;
        return gemini(prompt, env.GEMINI_API_KEY!, main);
      },
    });
  const groqMain = env.GROQ_MODEL ?? "openai/gpt-oss-120b";
  if (env.GROQ_API_KEY) list.push({ model: groqMain, run: () => groq(prompt, env.GROQ_API_KEY!, groqMain) });
  const backup = env.GEMINI_BACKUP_MODEL ?? GEMINI_BACKUP;
  if (env.GEMINI_API_KEY && env.GEMINI_BACKUP_MODEL !== "none" && Date.now() >= geminiRestUntil) list.push({ model: backup, run: () => gemini(prompt, env.GEMINI_API_KEY!, backup) });
  if (env.GROQ_API_KEY) for (const m of GROQ_BACKUPS) list.push({ model: m, run: () => groq(prompt, env.GROQ_API_KEY!, m) });
  if (list.length === 0) throw new Error("ask_not_configured");
  /* Fastest lately first (bySpeed); the others join if it is slow or fails. */
  return bySpeed(list, "first").map((x) => () => timed(x.model, "first", x.run));
}

/* The first answer with places, after `keep` has had its say. An empty answer is
   often the model being shy, not the question being unanswerable, so the next
   model is tried; empty comes back only when every model says so. */
/* `ayahsFor`: the search itself, when an answer of whole surahs only should send the next model looking for ayahs (not for Show more).
   `emptyOk`: an empty answer stands even when another model failed (a word no ayah uses: empty is usually right). */
async function firstAnswer(prompt: string, env: Record<string, string | undefined>, keep: (a: AskAnswer) => AskAnswer = (a) => a, limit = Infinity, ayahsFor?: string, emptyOk = false): Promise<AskAnswer> {
  let list: (() => Promise<AskAnswer>)[];
  try {
    list = models(prompt, env);
  } catch (e) {
    throw new AskBusy(String((e as Error).message ?? e));
  }
  const tries = list.slice(0, limit).map((t) => () => t().then(keep));
  const wantsAyahs = ayahsFor !== undefined && !asksForSurah(ayahsFor);
  /* If Gemini has not answered in HEDGE_MS, or as soon as one fails, the next model starts. */
  const r = await race(tries, HEDGE_MS, (a) => a.results.length > 0 && !(wantsAyahs && surahsOnly(a)), FIRST_LIMIT_MS);
  if ("v" in r) return r.v;
  /* Every model gave whole surahs only: the first of those is the answer. */
  const some = r.rejected.find((a) => a.results.length > 0);
  if (some) return some;
  /* Every model empty: the question may truly have no places. When a model failed
     and only one other said so, "nothing" may just mean the better one was out:
     busy, not empty. Two that agree are believed. */
  if (r.rejected.length > 0 && (r.failures === 0 || emptyOk || r.rejected.length >= 2)) return r.rejected[0];
  throw new AskBusy(String((r.failed as Error)?.message ?? r.failed).slice(0, 120));
}

/* Gemini is often slow or busy (15 Dec: 1 to 5 s); past this the next model starts alongside it. */
const HEDGE_MS = 1200;
/*
  The longest a search may wait on the models: the first answer, then its
  check. With the 0.8 s meaning look up that is under 18 s, inside the app's
  20 s wait, so the app hears "busy" from the server instead of giving up.
*/
const FIRST_LIMIT_MS = 11_000;
const VET_LIMIT_MS = 6000;

function remember(map: Map<string, AskAnswer>, k: string, a: AskAnswer) {
  if (map.size >= MAX_CACHE) map.delete(map.keys().next().value as string);
  map.set(k, a);
}

const MORE_NOTE = `I have already seen every place that is mainly about this, and asked for more. So do not drop a place for being only close to the question, such as a wider subject it belongs to: keep it with "about": false. Drop one only when nothing in it relates. "about" is true only when the very thing asked for is in the ayahs.`;

/* Show more answers, kept apart from the main answers so they never replace them. */
const moreCache = new Map<string, AskAnswer>();

/*
  Show more: the same question again, with the places already on screen.
  The model is asked for new places only, and anything that shares an ayah
  with a place shown is dropped here as well. Never kept in the store.
*/
async function askMore(q: string, not: string[], env: Record<string, string | undefined>): Promise<AskAnswer> {
  const k = `${q}|${[...not].sort().join(",")}`;
  const hit = moreCache.get(k);
  if (hit) return hit;
  const prompt = `${q}

Places already shown to the user: ${not.join(", ")}.
Give up to 6 NEW places for the same request, the best first. Never repeat or overlap a place already shown. Cite only places you are certain are correct and relevant. When the places about the request itself have run out, go on with places close to it, such as the wider subject it belongs to. If there is nothing close either, reply {"line": "", "results": []}.`;
  const found = await firstAnswer(prompt, env, (a) => withoutShown(a, not));
  if (found.results.length === 0) return found;
  /* Read against the ayahs too (17 Dec: 14:7 was said to be about provision), with the close ones kept and marked. */
  const answer = await vet(q, found, env, MORE_NOTE, true);
  if (!answer.unchecked) remember(moreCache, k, answer);
  return answer;
}

/* Lines kept from before the instruction above: "giving up for Allah's sake" lost its "something" (owner, 17 Dec). */
export function mendLine(a: AskAnswer): AskAnswer {
  const line = a.line.replace(/\bgiving up (?=for\b)/gi, "giving something up ");
  return line === a.line ? a : { ...a, line };
}

/* Remaking an old whole-surah answer with ayahs: how long it may take, and how long this server leaves it alone after one fails. */
const REMAKE_LIMIT_MS = 5000;
const REMAKE_REST_MS = 5 * 60_000;
let remakeRestUntil = 0;

/*
  The same search asked by many people at the same moment is answered once:
  the others wait on the first one's models instead of each calling them
  (owner, 18 Dec: many simultaneous searches expected).
*/
const flying = new Map<string, Promise<AskAnswer>>();

export async function ask(raw: string, env: Record<string, string | undefined>, store?: AskStore, notRaw?: string | string[]): Promise<AskAnswer> {
  const q = normalizeQuery(raw);
  const k = `${q}|${notRaw ? cleanNot(notRaw).sort().join(",") : ""}`;
  let p = flying.get(k);
  if (p) tracePath("shared");
  else {
    p = findAnswer(raw, env, store, notRaw).finally(() => flying.delete(k));
    flying.set(k, p);
  }
  return mendLine(ayahsFirst(await p, q));
}

async function findAnswer(raw: string, env: Record<string, string | undefined>, store?: AskStore, notRaw?: string | string[]): Promise<AskAnswer> {
  const q = normalizeQuery(raw);
  if (q.length < 2) return { line: "", results: [] };
  const not = notRaw ? cleanNot(notRaw) : [];
  if (not.length > 0) return askMore(q, not, env);
  const canon = canonicalQuery(q);
  const mem = cache.get(q) ?? cache.get(canon);
  if (mem) {
    tracePath("memory");
    return mem;
  }
  /* Anyone, anywhere, who asked this before: the answer is kept for good. A
     checked one wins over the book, since a reader's flag lands there. The
     words as typed first, then without framing ("verses about hope" is "hope"). */
  /* Both wordings at once, not one after the other. */
  const [asTyped, asCanon] = store
    ? await Promise.all([store.get(q).catch(() => null), canon !== q ? store.get(canon).catch(() => null) : Promise.resolve(null)])
    : [null, null];
  const kept = asTyped && asTyped.results?.length > 0 ? asTyped : (asCanon ?? asTyped);
  const single = singleWord(canon);
  const book = BOOK[q] ?? BOOK[canon] ?? BOOK[withOrWithoutThe(canon)];
  /*
    Kept or ready from before ayahs led, and whole surahs only: asked again,
    once, for ayahs. The new answer is kept in its place; if the models are
    out, the old one is shown as before and tried again another time.
  */
  const old = kept && kept.results?.length > 0 && kept.vetted ? kept : book && book.vetted ? book : null;
  /* Only while Gemini is answering and nothing failed here lately, and never for long: this answer used to take no time at all. */
  if (needsAyahs(old, q) && geminiAllowed(env) && Date.now() >= remakeRestUntil) {
    const better = await Promise.race([
      firstAnswer(q, env, undefined, Infinity, q)
        .then((a) => (a.results.length > 0 ? vet(q, a, env) : a))
        .catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), REMAKE_LIMIT_MS)),
    ]);
    if (!better) remakeRestUntil = Date.now() + REMAKE_REST_MS;
    if (better && better.vetted && better.results.length > 0) {
      tracePath("ai");
      const answer: AskAnswer = { ...better, ayahsFirst: true };
      remember(cache, q, answer);
      if (store) await store.put(old === asTyped ? q : canon, answer).catch(() => {});
      return answer;
    }
    tracePath(old === kept ? "kept" : "book");
    /* The checker turned the new one down: the old one stands on this server. Models out: tried again next time. */
    if (better) remember(cache, q, old);
    return old;
  }
  if (kept && kept.results?.length > 0 && kept.vetted) {
    tracePath("kept");
    /* Kept before places were told apart: sorted now, once, and kept so. Not a single word's: those all use the word. */
    let out = kept;
    if (!kept.sorted && kept.results.length > 1 && !single) {
      out = await judge(vetPrompt(q, kept), env).then((v) => applyOrder(kept, v), () => kept);
      if (store && out.sorted) await store.put(asTyped === kept ? q : canon, out).catch(() => {});
    }
    remember(cache, q, out);
    return out;
  }
  /* Common questions are answered ahead of time (ask-book.ts): instant, and free.
     The book is checked offline by server/vet-book.ts. */
  if (book && book.vetted) {
    tracePath("book");
    remember(cache, q, book);
    return book;
  }
  /* A single word: the ayahs that use it, straight from the text (ask-word.ts),
     also when typed slightly wrong ("spidr"). */
  const word = single;
  let absent = false;
  if (word) {
    const w = await wordAnswer(word);
    if (w.answer) {
      tracePath("word");
      remember(cache, q, w.answer);
      /* Writes over an unchecked answer kept before (spider was given 9:40). */
      if (store && kept && !kept.vetted) await store.put(q, w.answer).catch(() => {});
      return w.answer;
    }
    absent = w.absent;
  }
  /* Kept or book answers from before the checker are checked once, then kept checked. */
  let first: AskAnswer;
  let vec: number[] | null = null;
  /* A single word never gets an unchecked answer back, even when the translation
     was too slow to load: that is how "owl" was given Al-Kahf (15 Dec). */
  if (kept && kept.results?.length > 0 && !word) first = kept;
  else if (book && !word) first = book;
  else if (store?.near) {
    /* A new wording: the AI starts at once, and alongside it the kept question
       nearest in meaning is looked up. A true match answers in a fraction of a
       second; otherwise nothing is lost, the AI was already on its way. */
    /* A word no ayah uses: two models at most, not every one (an empty answer there is usually right, and each try cost seconds). */
    const fresh = firstAnswer(q, env, undefined, absent ? 2 : Infinity, q, absent);
    fresh.catch(() => {});
    vec = await embedQuery(q, env);
    const near = vec ? await nearAnswer(q, vec, store, env) : null;
    if (near) {
      tracePath("near");
      remember(cache, q, near);
      await store.put(q, near, { alias: true }).catch(() => {});
      return near;
    }
    first = await fresh;
  } else first = await firstAnswer(q, env, undefined, absent ? 2 : Infinity, q, absent);
  tracePath("ai");
  const missing: AskAnswer = { line: word ? missingLine(word) : "", results: [], settled: true };
  /* Never keep an empty answer. */
  if (first.results.length === 0) return absent ? missing : first;
  const checked = await vet(q, first, env);
  /* The check failed rather than said no: busy this time, not "No ayah uses", which would be kept for an hour (16 Dec), and not "Nothing found" (18 Dec). */
  if (word && checked.unchecked) throw new AskBusy("vet_failed");
  if (absent && !checked.vetted) return missing;
  /* A single word the translation could not settle (not loaded in time): only a checked answer is shown. */
  if (word && !checked.vetted) return { line: "", results: [] };
  /* The AI's own line may still claim the word is there ("verses that mention an owl"); it is not, so the line only says these are close. */
  const answer: AskAnswer = { ...(absent && word ? { ...checked, line: nearLine(word) } : checked), ayahsFirst: true };
  /* An answer the checker could not read (it failed) is shown this once and never remembered here; the store's copy is read again by the checker before anyone else sees it. */
  if (!answer.unchecked) remember(cache, q, answer);
  if (store && (answer.vetted || !kept)) await store.put(q, answer, vec ? { vec } : undefined).catch(() => {});
  return answer;
}

/*
  A reader tapped "Not a good match" on `ref` for `raw`. The answer is checked
  again with their note, and whatever the checker decides replaces the kept
  answer, so the next person asking sees the better one. The checker, not the
  flag, decides: one tap cannot remove a place that truly fits.
*/
export async function flag(raw: string, ref: string, env: Record<string, string | undefined>, store?: AskStore): Promise<AskAnswer | null> {
  const q = normalizeQuery(raw);
  const r = checkRef(ref);
  if (q.length < 2 || !r) return null;
  const current = cache.get(q) ?? (store ? await store.get(q).catch(() => null) : null) ?? BOOK[q] ?? null;
  if (!current || !current.results.some((x) => overlaps(x.ref, r))) return current;
  const answer = await vet(q, current, env, `"${r}" does not fit what I asked. Look at it again.`);
  if (!answer.vetted) return current;
  remember(cache, q, answer);
  if (store) await store.put(q, answer).catch(() => {});
  return ayahsFirst(answer, q);
}
