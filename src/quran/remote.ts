import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";

import type { SurahAbout } from "./about";
import { seedAnswer } from "./askSeed";
import { RESYNC_MS, VERSE_AUDIO_BASE, absolute, isStale, type QfChapter } from "./qf";
import { SURAHS } from "./tanzil";

/*
  Quran Foundation content on the phone: fetched from the Durus server one
  surah at a time, kept in the app's document folder, and used offline.

  Rules (from the owner's handoff, the stricter reading while Quran
  Foundation's own terms page is unavailable):
  - Nothing of theirs ships inside the app bundle. Every surah is downloaded
    in the background after install (syncAllChapters, on each app open), and
    a surah opened before that finishes is fetched first.
  - A stored copy is refreshed once it is older than seven days, whenever the
    phone is online. Offline, the stored copy is used whatever its age.

  The server address comes from EXPO_PUBLIC_QURAN_API. Until it is set, every
  view that needs this content stays marked "Comes with Quran.com".
*/

const API = process.env.EXPO_PUBLIC_QURAN_API ?? "";
const KEY = process.env.EXPO_PUBLIC_DURUS_KEY ?? "";

export function quranApiConfigured(): boolean {
  return API.length > 0;
}

/* One record from the Durus server's Quran routes; throws when it cannot be had. */
export async function getQuran<T>(path: string): Promise<T> {
  const res = await fetch(`${API.replace(/\/$/, "")}/quran/${path}`, { headers: KEY ? { "x-durus-key": KEY } : {} });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

function dir(): Directory {
  const d = new Directory(Paths.document, "quran-foundation");
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  return d;
}

const fileFor = (surah: number, translationId: number | null, reciterId: number | null) =>
  new File(dir(), `chapter-${surah}-t${translationId ?? 0}-r${reciterId ?? 0}.json`);

async function readStored(f: File): Promise<QfChapter | null> {
  try {
    return f.exists ? (JSON.parse(await f.text()) as QfChapter) : null;
  } catch {
    return null;
  }
}

async function download(surah: number, translationId: number | null, reciterId: number | null): Promise<QfChapter> {
  const q = new URLSearchParams();
  if (translationId !== null) q.set("translation", String(translationId));
  if (reciterId !== null) q.set("reciter", String(reciterId));
  const res = await fetch(`${API.replace(/\/$/, "")}/quran/chapter/${surah}?${q}`, { headers: KEY ? { "x-durus-key": KEY } : {} });
  if (!res.ok) throw new Error(`chapter ${surah}: ${res.status}`);
  return (await res.json()) as QfChapter;
}

/*
  The stored copy if fresh, a new download if not, and the stale stored copy
  if the download fails (offline). Throws only when there is nothing at all.
*/
/*
  Kept in memory too, and a stale stored copy is shown at once while the
  fresh one downloads behind it (the next open uses it), so a surah opened
  before never waits on the network. Requests for the same surah share one
  download.
*/
const memory = new Map<string, QfChapter>();
const inflight = new Map<string, Promise<QfChapter>>();

function fetchAndStore(key: string, f: File, surah: number, translationId: number | null, reciterId: number | null): Promise<QfChapter> {
  const running = inflight.get(key);
  if (running) return running;
  const p = download(surah, translationId, reciterId)
    .then((fresh) => {
      f.write(JSON.stringify(fresh));
      memory.set(key, fresh);
      onFresh?.(fresh);
      return fresh;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export async function loadChapter(surah: number, translationId: number | null, reciterId: number | null): Promise<QfChapter> {
  if (!quranApiConfigured()) throw new Error("Quran Foundation content is not connected yet");
  const key = `${surah}-${translationId ?? 0}-${reciterId ?? 0}`;
  const hot = memory.get(key);
  if (hot) return hot;
  const f = fileFor(surah, translationId, reciterId);
  const stored = await readStored(f);
  if (stored) {
    memory.set(key, stored);
    if (isStale(stored, Date.now())) fetchAndStore(key, f, surah, translationId, reciterId).catch(() => undefined);
    return stored;
  }
  try {
    return await fetchAndStore(key, f, surah, translationId, reciterId);
  } catch (e) {
    const other = await storedForAnother(surah, translationId);
    if (other) return other;
    throw e;
  }
}

/* A surah's background, kept on the phone once read and fetched again after a week, like the rest. */
export async function loadAbout(surah: number): Promise<SurahAbout> {
  const f = new File(dir(), `about-${surah}.json`);
  let stored: SurahAbout | null = null;
  try {
    if (f.exists) stored = JSON.parse(await f.text()) as SurahAbout;
  } catch {
    stored = null;
  }
  const fetchIt = async () => {
    const a = await getQuran<SurahAbout>(`about/${surah}`);
    if (!a.sections?.length) throw new Error("about: empty");
    f.write(JSON.stringify(a));
    return a;
  };
  if (!stored?.sections?.length) return fetchIt();
  if (Date.now() - (f.modificationTime ?? 0) > RESYNC_MS) fetchIt().catch(() => undefined);
  return stored;
}

/* Surahs in the IndoPak script (src/quran/indopak.ts), kept on the phone and fetched again after a week. */
const indopak = new Map<number, string[]>();
const indopakFile = (surah: number) => new File(dir(), `indopak-${surah}.json`);
export function indopakStored(surah: number): string[] | null {
  const hit = indopak.get(surah);
  if (hit) return hit;
  try {
    const f = indopakFile(surah);
    if (!f.exists) return null;
    const a = JSON.parse(f.textSync()) as string[];
    if (a.length !== SURAHS[surah - 1].ayahs) return null;
    indopak.set(surah, a);
    return a;
  } catch {
    return null;
  }
}
async function fetchIndopak(surah: number): Promise<string[]> {
  const { ayahs } = await getQuran<{ ayahs: string[] }>(`indopak/${surah}`);
  if (ayahs?.length !== SURAHS[surah - 1].ayahs) throw new Error("indopak: incomplete");
  indopakFile(surah).write(JSON.stringify(ayahs));
  indopak.set(surah, ayahs);
  return ayahs;
}
const indopakDue = (surah: number) => {
  const f = indopakFile(surah);
  return !f.exists || Date.now() - (f.modificationTime ?? 0) > RESYNC_MS;
};
export async function loadIndopak(surah: number): Promise<string[]> {
  const a = indopakStored(surah);
  if (!a) return fetchIndopak(surah);
  if (indopakDue(surah)) fetchIndopak(surah).catch(() => undefined);
  return a;
}
/* Another script is in use: their text is not kept past the week it is good for. */
export function dropIndopak(): void {
  indopak.clear();
  try {
    for (const f of dir().list()) if (f instanceof File && f.name.startsWith("indopak-")) f.delete();
  } catch {
    /* Tried again on the next open. */
  }
}
/* All of it (about 1.5 MB), once the script is chosen, so it reads offline. Stops when offline; carries on at the next open. */
let indopakSync = false;
export async function syncIndopak(): Promise<void> {
  if (!quranApiConfigured() || indopakSync) return;
  indopakSync = true;
  try {
    for (let n = 1; n <= 114; n += 1) if (indopakDue(n)) await fetchIndopak(n);
  } catch {
    /* Next time. */
  } finally {
    indopakSync = false;
  }
}

/* Fetch surahs ahead of need, one at a time, quietly. */
export async function prefetchChapters(surahs: number[], translationId: number | null, reciterId: number | null) {
  if (!quranApiConfigured()) return;
  for (const n of surahs) {
    if (n < 1 || n > 114) continue;
    try {
      await loadChapter(n, translationId, reciterId);
    } catch {
      return;
    }
  }
}

/*
  Every surah, kept on the phone: called on each app open. Downloads any surah
  not stored yet, and re-downloads any stored more than seven days ago (Quran
  Foundation's sync rule), one at a time, quietly, after the first screen is
  up. Files only: nothing is held in memory, so the reader's own cache stays
  small. Text and timings only; recitation audio is streamed, never stored.
  Stops at the first failure (offline) and picks up on the next open.
*/
let syncing = false;
/* The reciter last asked for: a run for another one stops, and starts over for this. */
let wanted: number | null = null;
export async function syncAllChapters(translationId: number | null, reciterId: number | null): Promise<boolean> {
  wanted = reciterId;
  if (!quranApiConfigured() || syncing) return false;
  syncing = true;
  try {
    for (let n = 1; n <= 114; n += 1) {
      if (wanted !== reciterId) break;
      const f = fileFor(n, translationId, reciterId);
      const at = f.exists ? f.modificationTime : null;
      if (at !== null && at !== undefined && Date.now() - at < RESYNC_MS) continue;
      const key = `${n}-${translationId ?? 0}-${reciterId ?? 0}`;
      try {
        if (inflight.has(key)) {
          await inflight.get(key);
          continue;
        }
        const fresh = await download(n, translationId, reciterId);
        f.write(JSON.stringify(fresh));
        /* A surah the reader already holds gets the fresh copy too. */
        if (memory.has(key)) memory.set(key, fresh);
        onFresh?.(fresh);
      } catch {
        return false;
      }
    }
  } finally {
    syncing = false;
  }
  return wanted === reciterId || syncAllChapters(translationId, wanted);
}

/* Records for reciters chosen before: gone once every surah is here for `keep` (the one listened to, and the one whose recording is on the phone). */
export function dropOtherReciters(keep: number[]) {
  try {
    for (const f of dir().list()) {
      const r = f instanceof File ? f.name.match(/^chapter-\d+-t\d+-r(\d+)\.json$/)?.[1] : undefined;
      if (r !== undefined && !keep.includes(Number(r))) f.delete();
    }
  } catch {
    /* Tried again on the next open. */
  }
}

/* Offline just after choosing another reciter: the text and translation are the same, so the copy stored for the last one serves, without its recordings. */
async function storedForAnother(surah: number, translationId: number | null): Promise<QfChapter | null> {
  try {
    const f = dir().list().find((x): x is File => x instanceof File && x.name.startsWith(`chapter-${surah}-t${translationId ?? 0}-r`));
    const c = f ? await readStored(f) : null;
    return c && { ...c, ayahs: c.ayahs.map((a) => ({ ...a, audio: null })) };
  } catch {
    return null;
  }
}

/* A surah from the phone, or downloaded and stored, without holding it in
   memory: for recitation downloads, which walk many surahs. */
export async function chapterFromDisk(surah: number, translationId: number | null, reciterId: number | null): Promise<QfChapter> {
  const key = `${surah}-${translationId ?? 0}-${reciterId ?? 0}`;
  const hot = memory.get(key);
  if (hot) return hot;
  const f = fileFor(surah, translationId, reciterId);
  const stored = await readStored(f);
  if (stored) return stored;
  if (!quranApiConfigured()) throw new Error("Quran Foundation content is not connected yet");
  const fresh = await download(surah, translationId, reciterId);
  f.write(JSON.stringify(fresh));
  return fresh;
}

/* Told when a surah's records are re-synced, so downloaded recitation files
   whose URL changed or was removed can be replaced or deleted. */
let onFresh: ((c: QfChapter) => void) | null = null;
export function onChapterRefreshed(f: (c: QfChapter) => void) {
  onFresh = f;
}

/* Every stored surah, for a later "download all for offline" control and for clearing. */
export function storedChapters(): string[] {
  try {
    return dir()
      .list()
      .filter((x) => x instanceof File && !/^(mushaf|about|indopak)-/.test(x.name))
      .map((x) => x.name);
  } catch {
    return [];
  }
}

export function clearStoredChapters() {
  memory.clear();
  indopak.clear();
  try {
    const d = new Directory(Paths.document, "quran-foundation");
    if (d.exists) d.delete();
  } catch {
    /* Nothing stored. */
  }
}

/*
  English for a handful of ayahs, for search results. Each ayah's translation
  is kept on the phone once fetched, so a repeat search, or one made offline,
  shows it without a network.
*/
type VerseCache = Record<string, string>;
const verseCaches = new Map<number, VerseCache>();

function verseFile(translationId: number) {
  return new File(dir(), `verses-t${translationId}.json`);
}

async function verseCache(translationId: number): Promise<VerseCache> {
  const hit = verseCaches.get(translationId);
  if (hit) return hit;
  let c: VerseCache = {};
  try {
    const f = verseFile(translationId);
    if (f.exists) c = JSON.parse(await f.text()) as VerseCache;
  } catch {
    c = {};
  }
  verseCaches.set(translationId, c);
  return c;
}

/* English sent along with a search answer, kept like any other fetched translation. */
async function keepVerseTranslations(english: Record<string, string>, translationId: number): Promise<void> {
  const cache = await verseCache(translationId);
  let added = false;
  for (const [k, t] of Object.entries(english)) {
    if (/^\d{1,3}:\d{1,3}$/.test(k) && typeof t === "string" && cache[k] === undefined) {
      cache[k] = t;
      added = true;
    }
  }
  if (added) {
    try {
      verseFile(translationId).write(JSON.stringify(cache));
    } catch {
      /* Kept in memory for now; written next time. */
    }
  }
}

export async function loadVerseTranslations(keys: string[], translationId: number): Promise<VerseCache> {
  const cache = await verseCache(translationId);
  const missing = keys.filter((k) => cache[k] === undefined).slice(0, 20);
  if (missing.length === 0 || !quranApiConfigured()) return cache;
  try {
    const res = await fetch(`${API.replace(/\/$/, "")}/quran/verses?keys=${missing.join(",")}&translation=${translationId}`, {
      headers: KEY ? { "x-durus-key": KEY } : {},
    });
    if (res.ok) {
      const j = (await res.json()) as { verses: { key: string; translation: { text?: string }[] | null }[] };
      for (const v of j.verses) cache[v.key] = (v.translation ?? []).map((p) => p.text ?? "").join("").trim();
      verseFile(translationId).write(JSON.stringify(cache));
    }
  } catch {
    /* Offline: whatever is cached is what shows. */
  }
  return cache;
}

/*
  English word-by-word meanings for up to 60 ayahs (the server's /quran/words),
  each ayah's meanings in word order. Throws when offline or not connected, so
  the caller keeps whatever it has stored.
*/
export async function fetchWordMeanings(keys: string[]): Promise<Record<string, (string | null)[]>> {
  if (!quranApiConfigured()) throw new Error("Quran Foundation content is not connected yet");
  const res = await fetch(`${API.replace(/\/$/, "")}/quran/words?keys=${keys.slice(0, 60).join(",")}`, {
    headers: KEY ? { "x-durus-key": KEY } : {},
  });
  if (!res.ok) throw new Error(`words: ${res.status}`);
  const j = (await res.json()) as { verses: { key: string; meanings: (string | null)[] }[] };
  const out: Record<string, (string | null)[]> = {};
  for (const v of j.verses ?? []) if (Array.isArray(v.meanings)) out[v.key] = v.meanings;
  return out;
}

/*
  Ask: free AI picks for anything typed (the server's /quran/ask). The AI only
  names places; the server checks every ref before it leaves, and the app
  shows each place with its own Tanzil text. Kept in memory per query, so
  typing back to an earlier question is instant. Offline it returns nothing
  and search stays local.
*/
/*
  One ayah's recitation, for the play button on search results: a streamed
  link, never stored (a downloaded surah is used instead when there is one).
  Kept in memory for the session.
*/
const ayahAudios = new Map<string, string | null>();
export async function ayahAudioUrl(key: string, reciterId: number): Promise<string | null> {
  const k = `${reciterId}/${key}`;
  if (ayahAudios.has(k)) return ayahAudios.get(k) ?? null;
  if (!quranApiConfigured()) return null;
  try {
    const res = await fetch(`${API.replace(/\/$/, "")}/quran/audio?key=${key}&reciter=${reciterId}`, { headers: KEY ? { "x-durus-key": KEY } : {} });
    if (!res.ok) return null;
    const j = (await res.json()) as { url: string | null };
    const url = j.url ? absolute(VERSE_AUDIO_BASE, j.url) : null;
    ayahAudios.set(k, url);
    return url;
  } catch {
    return null;
  }
}

/*
  A whole surah as one recording, where each ayah starts in it, and when each
  word is said (server/qf.ts surahAudio), for listening without a cut between
  ayahs. null when there is none; the reader then plays ayah by ayah.
  fetchSurahAudio throws when it cannot be reached; surahAudio answers null
  then, and does not remember it. A downloaded one is in offlineAudio.ts.
*/
export type SurahAudio = { url: string; starts: number[]; seek: boolean; words?: number[][] };
export async function fetchSurahAudio(surah: number, reciterId: number): Promise<SurahAudio | null> {
  /* v=2: the answers with word times, past any kept from before them. */
  return (await getQuran<{ audio: SurahAudio | null }>(`recitation/${surah}?reciter=${reciterId}&v=2`)).audio;
}
const surahAudios = new Map<string, SurahAudio | null>();
export async function surahAudio(surah: number, reciterId: number): Promise<SurahAudio | null> {
  const k = `${reciterId}/${surah}`;
  const hit = surahAudios.get(k);
  if (hit !== undefined) return hit;
  if (!quranApiConfigured()) return null;
  try {
    const audio = await fetchSurahAudio(surah, reciterId);
    surahAudios.set(k, audio);
    return audio;
  } catch {
    return null;
  }
}

/* `near`: a place only close to what was asked, listed after the rest; `related`: what those are about. */
/* `settled`: an empty answer that is final (a word no ayah uses). `english`: each place's first ayah in
   English, sent with the answer when asked for (en=), so the list needs no second trip. */
export type AskAnswer = { line: string; results: { ref: string; reason: string; near?: boolean }[]; related?: string; sorted?: boolean; vetted?: boolean; settled?: boolean; english?: Record<string, string> };

/*
  Answers already seen on this phone, kept for a week (owner, 14 Dec: as fast
  as possible). A search asked before opens at once, even offline. A week, so
  a better answer on the server (a reader's flag) reaches the phone in time.
*/
/* "durus:asked2" (15 Dec): the first list held unchecked answers such as "owl"
   with six made-up places; starting a new one drops them all at once.
   "durus:asked3" (17 Dec): lines that lost a word ("giving up for Allah's sake"). */
const ASKED_KEY = "durus:asked3";
const ASKED_TTL = 7 * 24 * 3600 * 1000;
const ASKED_MAX = 300;
const asked = new Map<string, AskAnswer>();
const askedAt = new Map<string, number>();
let askedLoad: Promise<void> | null = null;
/*
  Questions a reader flagged on this phone: the answer bundled in the app
  (askSeed.ts) is never shown for them again, so a flagged place cannot come
  back from the seed while the server's checked answer is on its way.
*/
const FLAGGED_KEY = "durus:asked-flagged";
const flagged = new Set<string>();
/* The bundled answer for a key, unless a reader flagged that question here. */
function seeded(k: string): AskAnswer | null {
  return flagged.has(k) ? null : seedAnswer(k);
}
/* After a seed answer is shown, the server's current one is kept for next time (a reader's flag may have changed it). Never swapped on screen. */
const refreshed = new Set<string>();
function refreshQuietly(k: string): void {
  if (refreshed.has(k) || !quranApiConfigured()) return;
  refreshed.add(k);
  fetch(`${API.replace(/\/$/, "")}/quran/ask?q=${encodeURIComponent(k)}&v=2`, { headers: KEY ? { "x-durus-key": KEY } : {} })
    .then((res) => (res.ok ? (res.json() as Promise<AskAnswer>) : null))
    .then((a) => {
      if (a && Array.isArray(a.results) && a.results.length > 0) keepAsked(k, a);
    })
    .catch(() => {});
}
function loadAsked(): Promise<void> {
  return (askedLoad ??= (async () => {
    try {
      const flaggedRaw = await AsyncStorage.getItem(FLAGGED_KEY).catch(() => null);
      for (const k of flaggedRaw ? (JSON.parse(flaggedRaw) as string[]) : []) if (typeof k === "string") flagged.add(k);
      const raw = await AsyncStorage.getItem(ASKED_KEY);
      const rows = raw ? (JSON.parse(raw) as [string, AskAnswer, number][]) : [];
      const now = Date.now();
      for (const [k, a, at] of rows) {
        if (now - at < ASKED_TTL && !asked.has(k) && Array.isArray(a?.results)) {
          asked.set(k, a);
          askedAt.set(k, at);
        }
      }
    } catch {
      /* A bad saved list is ignored; the server still answers. */
    }
  })());
}
let saveTimer: ReturnType<typeof setTimeout> | null = null;
function saveAsked(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const rows = [...asked.entries()]
      .map(([k, a]) => [k, a, askedAt.get(k) ?? Date.now()] as [string, AskAnswer, number])
      .sort((x, y) => y[2] - x[2])
      .slice(0, ASKED_MAX);
    AsyncStorage.setItem(ASKED_KEY, JSON.stringify(rows)).catch(() => {});
  }, 1000);
}
function keepAsked(k: string, a: AskAnswer): void {
  asked.set(k, a);
  askedAt.set(k, Date.now());
  saveAsked();
}

/* Final empty answers ("owl": no ayah uses the word), for this session only, so asking again is instant. */
const settledEmpty = new Map<string, AskAnswer>();

/* The saved answer for this search, if the phone has one: lets the list skip the loader entirely. */
export function askedBefore(q: string): AskAnswer | null {
  const k = askKey(q);
  if (k.length < 3) return null;
  return asked.get(k) ?? seeded(k) ?? settledEmpty.get(k) ?? null;
}
/* Loads the phone's saved answers early (Search tab mount), so the first search can use them. */
export function warmAsked(): Promise<void> {
  return loadAsked();
}

/* Same as the server's normalizeQuery: "I'm bored?" and "im bored" are one question. */
export function askKey(q: string): string {
  return q
    .toLowerCase()
    .replace(/['\u2019`]/g, "")
    .replace(/[?!.,;"()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/*
  The AI's places for a search, or null when offline or the server failed.
  `translationId`: the English of each place comes in the same reply and goes
  into the phone's verse cache (loadVerseTranslations finds it there).
*/
export async function askQuran(q: string, translationId?: number): Promise<AskAnswer | null> {
  const k = askKey(q);
  if (k.length < 3) return null;
  await loadAsked();
  const hit = asked.get(k) ?? settledEmpty.get(k);
  if (hit) return hit;
  const seed = seeded(k);
  if (seed) {
    refreshQuietly(k);
    return seed;
  }
  if (!quranApiConfigured()) return null;
  try {
    const en = translationId ? `&en=${translationId}` : "";
    const res = await fetch(`${API.replace(/\/$/, "")}/quran/ask?q=${encodeURIComponent(k)}&v=2${en}`, { headers: KEY ? { "x-durus-key": KEY } : {} });
    if (!res.ok) return null;
    const { english, ...a } = (await res.json()) as AskAnswer;
    if (!a || !Array.isArray(a.results)) return null;
    if (english && translationId) await keepVerseTranslations(english, translationId);
    /* Only answers with places are kept; an empty one is asked again next time, unless it is final. */
    if (a.results.length > 0) keepAsked(k, a);
    else if (a.settled) settledEmpty.set(k, a);
    return a;
  } catch {
    return null;
  }
}

/*
  A reader says `ref` is not a good match for `q`. The server reads the answer
  again against the ayahs' own words, with their note, and keeps its verdict
  for everyone. Returns the checked answer, or null when offline.
*/
export async function flagAsk(q: string, ref: string): Promise<AskAnswer | null> {
  const k = askKey(q);
  asked.delete(k);
  saveAsked();
  flagged.add(k);
  AsyncStorage.setItem(FLAGGED_KEY, JSON.stringify([...flagged].slice(-500))).catch(() => {});
  if (!quranApiConfigured()) return null;
  try {
    const res = await fetch(`${API.replace(/\/$/, "")}/quran/ask/flag?q=${encodeURIComponent(k)}&ref=${encodeURIComponent(ref)}`, { headers: KEY ? { "x-durus-key": KEY } : {} });
    if (!res.ok) return null;
    const a = (await res.json()) as AskAnswer;
    if (!a || !Array.isArray(a.results)) return null;
    if (a.results.length > 0) keepAsked(k, { ...a, results: a.results.filter((r) => r.ref !== ref) });
    return a;
  } catch {
    return null;
  }
}

/*
  Show more: new places for the same question, none sharing an ayah with
  the refs in `not` (what is already on screen). Not kept: each tap asks.
  Returns null when offline or the server fails.
*/
export async function askMore(q: string, not: string[]): Promise<AskAnswer | null> {
  const k = askKey(q);
  if (k.length < 3 || !quranApiConfigured()) return null;
  try {
    const list = not.slice(0, 60).join(",");
    const res = await fetch(`${API.replace(/\/$/, "")}/quran/ask?q=${encodeURIComponent(k)}&not=${encodeURIComponent(list)}`, { headers: KEY ? { "x-durus-key": KEY } : {} });
    if (!res.ok) return null;
    const a = (await res.json()) as AskAnswer;
    if (!a || !Array.isArray(a.results)) return null;
    return a;
  } catch {
    return null;
  }
}
