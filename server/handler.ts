/*
  The Durus Quran endpoint, as a plain Fetch API handler: Request in, Response
  out. It runs unchanged on any host that speaks the Fetch API (Vercel, EAS
  Hosting, Cloudflare, Node 18+ via a tiny adapter).

  Routes
    GET /quran/resources          translations and reciters available
    GET /quran/chapter/:n?translation=20&reciter=7
    GET /quran/verses?keys=13:28,94:5&translation=20
    GET /quran/words?keys=2:255,1:2   English word meanings, by ayah
    GET /quran/audio?key=2:255&reciter=7   one ayah's recitation
    GET /quran/spoken   the voices that speak a translation after each ayah
    GET /quran/recitation/:n?reciter=7   a whole surah as one recording, with ayah start times
    GET /quran/mushaf/:part   50 pages of the printed mushaf, line by line (part 1 to 13)
    GET /quran/ask?q=i feel hopeless   free AI picks, refs checked (ask.ts)
    GET /quran/ask/flag?q=..&ref=65:2 a reader flags a place; the answer is checked again

  Access: if DURUS_APP_KEY is set, callers must send it as x-durus-key. Who may
  call this (anyone, signed-in users via Clerk, or an app key) is still the
  owner's decision; until then the key is the switch.
*/
import { ask, AskBusy, flag, keptEnglish, setWordSource, type AskAnswer, type AskStore } from "./ask";
import { QfClient, configFromEnv } from "./qf";

let client: QfClient | null = null;
function qf(env: Record<string, string | undefined>): QfClient {
  client ??= new QfClient(configFromEnv(env));
  return client;
}

/* A day at the edge, not a month: a reader's "Not a good match" rewrites the kept answer, and the fix should reach everyone soon. */
/* At the edge a day, then served at once while it refreshes, for a week more (owner, 14 Dec: as fast as possible). */
const ASK_CACHE = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
const json = (body: unknown, status = 200, cache = "public, max-age=3600") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": cache } });

/* Not now, try again in `after` seconds: never cached. */
const retryLater = (body: unknown, status: number, after: number) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "retry-after": String(after) } });

/*
  Abuse protection. The app key ships inside the app, so anyone can pull it
  out; this caps how often one address may call. Per server instance and in
  memory (Vercel runs a handful), which is enough to stop a script hammering
  Ask or the Quran Foundation proxy without a database round trip. Answers
  served from Vercel's edge cache never reach here and cost nothing.

  Ask (the AI): 20 a minute, 300 a day per address. Everything else: 240 a
  minute. Over the limit: 429, never cached, and the app falls back to its
  own search and says there were too many searches.

  When the models cannot answer (out of allowance, down, too slow) Ask
  answers 503 { error: "busy" }, never cached; the app says search is busy
  and shows what it finds on its own (owner, 18 Dec).
*/
type Bucket = { minute: number; inMinute: number; day: string; inDay: number };
const buckets = new Map<string, Bucket>();
const LIMITS = { ask: { minute: 20, day: 300 }, other: { minute: 240, day: 20_000 } } as const;

export function overLimit(ip: string, kind: keyof typeof LIMITS, now = Date.now()): boolean {
  const key = `${kind}:${ip}`;
  const minute = Math.floor(now / 60_000);
  const day = new Date(now).toISOString().slice(0, 10);
  let b = buckets.get(key);
  if (!b) {
    if (buckets.size > 50_000) buckets.clear();
    b = { minute, inMinute: 0, day, inDay: 0 };
    buckets.set(key, b);
  }
  if (b.minute !== minute) {
    b.minute = minute;
    b.inMinute = 0;
  }
  if (b.day !== day) {
    b.day = day;
    b.inDay = 0;
  }
  b.inMinute++;
  b.inDay++;
  return b.inMinute > LIMITS[kind].minute || b.inDay > LIMITS[kind].day;
}

function clientIp(req: Request): string {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

/*
  The English the app shows first for each place: its first ayah, "s:a".
  From the translation kept in memory for one-word search when it is that
  one, else from Quran Foundation. Missing ones are simply left out; the app
  fetches them as before.
*/
async function englishFor(answer: AskAnswer, translationId: number, env: Record<string, string | undefined>): Promise<Record<string, string>> {
  const keys = [...new Set(answer.results.flatMap((r) => (/^\d+:\d+/.test(r.ref) ? [r.ref.replace(/-\d+$/, "")] : [])))].slice(0, 20);
  const out: Record<string, string> = {};
  const need: string[] = [];
  for (const k of keys) {
    const t = translationId === WORD_TRANSLATION ? keptEnglish(k) : undefined;
    if (t !== undefined) out[k] = t;
    else need.push(k);
  }
  if (need.length > 0) {
    const verses = await Promise.race([
      qf(env).verses(need, translationId).catch(() => []),
      new Promise<[]>((r) => setTimeout(() => r([]), 1500)),
    ]);
    for (const v of verses) out[v.key] = (v.translation ?? []).map((p) => ("text" in p ? p.text : "")).join("").trim();
  }
  return out;
}

/* Sahih International: the translation one-word search reads (ask-word.ts), and the app's default. */
const WORD_TRANSLATION = 20;

/*
  Spoken translations (owner, 28 Dec), streamed by the app straight from
  everyayah.com, one file an ayah: {base}SSSAAA.mp3. SPOKEN_TRANSLATIONS names
  the ones offered, like "en,ur"; without it there are none. That is the switch
  for taking one away, so the answer is kept a few minutes at most.
*/
const SPOKEN = [
  { id: "en", language: "English", credit: "English: Saheeh International, read by Ibrahim Walk, from everyayah.com.", base: "https://everyayah.com/data/English/Sahih_Intnl_Ibrahim_Walk_192kbps/" },
  { id: "ur", language: "Urdu", credit: "Urdu: read by Shamshad Ali Khan, from everyayah.com.", base: "https://everyayah.com/data/translations/urdu_shamshad_ali_khan_46kbps/" },
];
export const spokenOffered = (env: Record<string, string | undefined>) => {
  const on = (env.SPOKEN_TRANSLATIONS ?? "").split(",").map((x) => x.trim());
  return SPOKEN.filter((v) => on.includes(v.id));
};

export async function handle(req: Request, env: Record<string, string | undefined> = process.env, store?: AskStore): Promise<Response> {
  if (req.method !== "GET") return json({ error: "method" }, 405, "no-store");
  /* Starts loading the translation for one-word search, once per instance, in the background. */
  if (env.QF_CLIENT_ID && env.QF_CLIENT_SECRET) setWordSource(() => qf(env).wholeTranslation(WORD_TRANSLATION));
  if (env.DURUS_APP_KEY && req.headers.get("x-durus-key") !== env.DURUS_APP_KEY) return json({ error: "forbidden" }, 403, "no-store");

  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/");
  /* Accept a mount prefix such as /api. */
  const i = parts.indexOf("quran");
  const route = i >= 0 ? parts.slice(i + 1) : [];
  if (overLimit(clientIp(req), route[0] === "ask" ? "ask" : "other")) return retryLater({ error: "slow_down" }, 429, 60);

  try {
    if (route[0] === "spoken") return json({ voices: spokenOffered(env) }, 200, "public, max-age=60, s-maxage=300");
    if (route[0] === "resources") {
      const [translations, reciters] = await Promise.all([qf(env).translations(), qf(env).recitations()]);
      return json({ env: qf(env).env, translations, reciters });
    }
    if (route[0] === "ask" && route[1] === "flag") {
      /* GET /quran/ask/flag?q=...&ref=65:2: a reader says this place does not fit; the answer is checked again. */
      const answer = await flag(url.searchParams.get("q") ?? "", url.searchParams.get("ref") ?? "", env, store);
      return json(answer ?? { line: "", results: [] }, 200, "no-store");
    }
    if (route[0] === "ask") {
      const q = url.searchParams.get("q") ?? "";
      /* `not` lists the places already shown, for Show more. */
      let answer: AskAnswer;
      try {
        answer = await ask(q, env, store, url.searchParams.get("not") ?? undefined);
      } catch (e) {
        /* Busy is not "nothing found": said plainly, and never kept anywhere. */
        if (!(e instanceof AskBusy)) console.error("[ask] failed", String((e as Error)?.message ?? e).slice(0, 200));
        return retryLater({ error: "busy" }, 503, 20);
      }
      /* `en=20`: the English of each place comes in the same reply, so the app
         need not fetch it after (owner, 15 Dec: search slow). Never kept with the answer. */
      const en = url.searchParams.get("en");
      const body = en && /^\d{1,4}$/.test(en) && answer.results.length > 0 ? { ...answer, english: await englishFor(answer, Number(en), env) } : answer;
      /* An answer with places stays at the edge for a day, so everyone who asks
         the same thing after the first person gets it back in a blink. A word
         no ayah uses is kept an hour; any other empty answer is not kept, so
         the next try asks again. */
      /* Places the checker could not read this time (it failed) are shown once and kept nowhere. */
      if (answer.unchecked) return json(body, 200, "no-store");
      if (answer.results.length > 0) return json(body, 200, ASK_CACHE);
      return json(body, 200, answer.settled ? "public, max-age=600, s-maxage=3600" : "no-store");
    }
    if (route[0] === "verses") {
      /* Up to 20 keys like 13:28, for search results. */
      const keys = (url.searchParams.get("keys") ?? "")
        .split(",")
        .filter((k) => /^\d{1,3}:\d{1,3}$/.test(k))
        .slice(0, 20);
      const t = url.searchParams.get("translation");
      if (keys.length === 0) return json({ verses: [] });
      const verses = await qf(env).verses(keys, t && /^\d+$/.test(t) ? Number(t) : 20);
      return json({ verses });
    }
    if (route[0] === "audio") {
      /* One ayah's recitation, like ?key=2:255&reciter=7: { url }, relative to the verse audio host. */
      const key = url.searchParams.get("key") ?? "";
      const r = url.searchParams.get("reciter") ?? "7";
      if (!/^\d{1,3}:\d{1,3}$/.test(key) || !/^\d{1,4}$/.test(r)) return json({ error: "key" }, 400, "no-store");
      return json({ url: await qf(env).ayahAudio(key, Number(r)) }, 200, "public, max-age=86400, s-maxage=604800");
    }
    if (route[0] === "recitation" && /^\d{1,3}$/.test(route[1] ?? "")) {
      const n = Number(route[1]);
      const r = url.searchParams.get("reciter") ?? "7";
      if (n < 1 || n > 114 || !/^\d{1,4}$/.test(r)) return json({ error: "surah" }, 400, "no-store");
      return json({ audio: await qf(env).surahAudio(n, Number(r)) }, 200, "public, max-age=86400, s-maxage=604800");
    }
    if (route[0] === "indopak" && /^\d{1,3}$/.test(route[1] ?? "")) {
      const n = Number(route[1]);
      if (n < 1 || n > 114) return json({ error: "surah" }, 400, "no-store");
      return json(await qf(env).indopak(n), 200, "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000");
    }
    if (route[0] === "about" && /^\d{1,3}$/.test(route[1] ?? "")) {
      const n = Number(route[1]);
      if (n < 1 || n > 114) return json({ error: "surah" }, 400, "no-store");
      return json(await qf(env).about(n), 200, "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000");
    }
    if (route[0] === "mushaf" && /^\d{1,2}$/.test(route[1] ?? "")) {
      const part = Number(route[1]);
      const from = (part - 1) * 50 + 1;
      if (part < 1 || from > 604) return json({ error: "part" }, 400, "no-store");
      return json({ from, pages: await qf(env).mushafPages(from, Math.min(604, from + 49)) }, 200, "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000");
    }
    if (route[0] === "words") {
      /* Up to 60 ayah keys like 2:255: each ayah's English word meanings, in word order. */
      const keys = (url.searchParams.get("keys") ?? "")
        .split(",")
        .filter((k) => /^\d{1,3}:\d{1,3}$/.test(k))
        .slice(0, 60);
      if (keys.length === 0) return json({ verses: [] });
      return json({ verses: await qf(env).wordMeanings(keys) });
    }
    if (route[0] === "chapter" && /^\d{1,3}$/.test(route[1] ?? "")) {
      const n = Number(route[1]);
      if (n < 1 || n > 114) return json({ error: "surah" }, 400, "no-store");
      const t = url.searchParams.get("translation");
      const r = url.searchParams.get("reciter");
      const chapter = await qf(env).chapter(n, {
        translationId: t && /^\d+$/.test(t) ? Number(t) : null,
        reciterId: r && /^\d+$/.test(r) ? Number(r) : null,
      });
      return json(chapter);
    }
    return json({ error: "not found" }, 404, "no-store");
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 502, "no-store");
  }
}

/* Reset the cached client; for tests. */
export function resetClient() {
  client = null;
}
