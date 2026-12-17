/*
  Quran Foundation Content API client, server side only.

  Holds the client secret, so it must never be imported by the app. It reads
  QF_CLIENT_ID, QF_CLIENT_SECRET and QF_ENV (prelive | production) from the
  environment. New clients get granular scopes, not `content` (verified
  2026-11-18): this asks for the five the Durus client is approved for.

  Not deployed anywhere yet. Where it runs, and who may call it, is the
  owner's decision (see docs/relay/from-prime.md).
*/
import { footnoteIds, normalizeVerse, parseTranslation, type QfChapter, type RawVerse } from "../src/quran/qf";
import { parseAbout, type SurahAbout } from "../src/quran/about";
import { pageLines, type RawMushafWord } from "./mushaf";

type Env = "prelive" | "production";

const HOSTS: Record<Env, { auth: string; api: string }> = {
  prelive: { auth: "https://prelive-oauth2.quran.foundation", api: "https://apis-prelive.quran.foundation/content/api/v4" },
  production: { auth: "https://oauth2.quran.foundation", api: "https://apis.quran.foundation/content/api/v4" },
};

const SCOPES = "content.quran.read content.translations.read content.audio.read content.sync.read content.tafsirs.read";

/*
  Each reciter offered, by Quran Foundation's id (all 114 measured for each, 17
  Dec; the app's list is src/quran/reciters.ts). `off`: surahs whose times do
  not match the recording, so they play ayah by ayah. `whole`: those that can
  only be played from the start (variable bit rate: a jump part way can be
  seconds off).
*/
const RECORDED: Readonly<Record<number, { off: readonly number[]; whole: readonly number[] }>> = {
  7: { off: [82], whole: [1, 37, 59, 78] },
  2: { off: [2], whole: [] },
  3: { off: [3, 4, 5, 28, 29], whole: [27] },
  6: { off: [52], whole: [6, 26] },
  9: { off: [], whole: [13] },
  10: { off: [], whole: [] },
  /* Only as whole surahs, with no files ayah by ayah (17 Dec). */
  159: { off: [], whole: [] },
  174: { off: [], whole: [] },
};

/*
  Yasser al-Dosari's recordings of surahs 2 to 78 had their opening cut off
  after they were timed, so every time is late by a fixed amount, different in
  each surah (17 Dec). In milliseconds, found where the pauses between ayahs
  really are: both halves of every surah gave the same number, and speech to
  text heard the right ayahs after it. Surahs 1 and 79 on are right as they are.
*/
const LATE: Readonly<Record<number, readonly number[]>> = {
  174: [
    3200, 3150, 3350, 3250, 3350, 7100, 7250, 3700, 7200, 3450, 7400, 3600, 3550, 7200, 3400, 3350, 7400, 3350, 3350, 7250, 3500, 3550, 7550, 3700, 3700, 7400, 3350, 3250, 7350, 3750, 3000, 3500, 3500, 7450, 3450, 3550, 3600, 3250, 3400, 3450, 7450, 3500, 3200, 3700, 7500, 3200, 3400, 3200, 3250, 7150, 3150, 3100, 3150, 3300, 3100, 3100, 7150, 3200, 3200, 3150, 3250, 3200, 3300, 3300, 3200, 7350, 3050, 3300, 3200, 3050, 3100, 3050, 3200, 3100, 3250, 3150, 7050,
  ],
};
const lateBy = (reciterId: number, surah: number) => LATE[reciterId]?.[surah - 2] ?? 0;

/* Ayahs whose own file is not there, though Quran Foundation gives a link to it (all 6,236 asked for in each voice, 17 Dec). The app then plays the ayah out of the surah's recording. */
const NO_FILE: Readonly<Record<number, readonly string[]>> = { 3: ["2:11"] };

/*
  Reciters Quran Foundation does not have, from mp3quran.net's public API
  (docs.mp3quran.net: no key, made for players), by ids of our own (four digits, as the route takes), well above
  Quran Foundation's. Whole surahs with each word's times. Badr al-Turki, 17
  Dec: all 114 checked, the words the same as ours in all but 5 ayahs. An ayah
  he says twice is listed twice; its first start is the one that counts.
  `files`: the surahs whose main file has a wrong length written in it, so a
  jump lands elsewhere, and the copy to use instead.
*/
const MP3QURAN: Readonly<Record<number, { code: string; files: Readonly<Record<number, string>> }>> = {
  9254: { code: "badr-turki/r1", files: { 24: "024-64k.mp3" } },
};
async function mp3quranAudio(surah: number, r: { code: string; files: Readonly<Record<number, string>> }, f: typeof fetch) {
  const at = async (what: string) => {
    const res = await f(`https://api.mp3quran.net/v4/recitations/${r.code}/surahs/${surah}/${what}`);
    if (!res.ok) throw new Error(`mp3quran ${what} ${surah}: ${res.status}`);
    return ((await res.json()) as { data: { ayahs?: number[][]; words?: number[][] } }).data;
  };
  const [a, w] = await Promise.all([at("ayah-timings"), at("word-timings")]);
  const starts: number[] = [];
  for (const [ayah, from] of a.ayahs ?? []) if (ayah === starts.length + 1) starts.push(from);
  if (starts.length === 0 || starts.some((x, i) => i > 0 && x <= starts[i - 1])) return null;
  const words: number[][] = starts.map(() => []);
  for (const [ayah, n, from, to] of w.words ?? []) words[ayah - 1]?.push(n, from, to);
  return { url: `https://cdn.mp3quran.net/audio/${r.code}/${r.files[surah] ?? `${String(surah).padStart(3, "0")}.mp3`}`, starts, seek: true, words };
}

export type QfConfig = { clientId: string; clientSecret: string; env: Env; fetch?: typeof fetch };

export function configFromEnv(env: Record<string, string | undefined> = process.env): QfConfig {
  const clientId = env.QF_CLIENT_ID;
  const clientSecret = env.QF_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("QF_CLIENT_ID and QF_CLIENT_SECRET must be set");
  return { clientId, clientSecret, env: env.QF_ENV === "production" ? "production" : "prelive" };
}

export class QfClient {
  private token: { value: string; expires: number } | null = null;
  private f: typeof fetch;
  constructor(private cfg: QfConfig) {
    this.f = cfg.fetch ?? fetch;
  }

  get env(): Env {
    return this.cfg.env;
  }

  /* Cached until 30 seconds before expiry, as the docs ask. */
  private async accessToken(): Promise<string> {
    if (this.token && Date.now() < this.token.expires - 30_000) return this.token.value;
    const basic = Buffer.from(`${this.cfg.clientId}:${this.cfg.clientSecret}`).toString("base64");
    const res = await this.f(`${HOSTS[this.cfg.env].auth}/oauth2/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=client_credentials&scope=${encodeURIComponent(SCOPES)}`,
    });
    const j = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
    if (!res.ok || !j.access_token) throw new Error(`token: ${res.status} ${j.error ?? ""}`);
    this.token = { value: j.access_token, expires: Date.now() + (j.expires_in ?? 3600) * 1000 };
    return this.token.value;
  }

  /* GET with the two required headers. Retries 429 and 5xx with backoff and jitter. */
  async get<T>(path: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const res = await this.f(`${HOSTS[this.cfg.env].api}/${path}`, {
        headers: { "x-auth-token": await this.accessToken(), "x-client-id": this.cfg.clientId },
      });
      if (res.ok) return (await res.json()) as T;
      if (res.status === 401 && attempt === 0) {
        this.token = null;
        continue;
      }
      if ((res.status === 429 || res.status >= 500) && attempt < 4) {
        await new Promise((r) => setTimeout(r, 400 * 2 ** attempt + Math.random() * 250));
        continue;
      }
      throw new Error(`${path}: ${res.status}`);
    }
  }

  async translations(): Promise<{ id: number; name: string; author: string; language: string }[]> {
    const j = await this.get<{ translations: { id: number; name: string; author_name: string; language_name: string }[] }>(
      "resources/translations?language=en",
    );
    return j.translations.map((t) => ({ id: t.id, name: t.name, author: t.author_name, language: t.language_name }));
  }

  async recitations(): Promise<{ id: number; name: string }[]> {
    const j = await this.get<{ recitations: { id: number; reciter_name: string; style: string | null }[] }>("resources/recitations?language=en");
    return j.recitations.map((r) => ({ id: r.id, name: r.style ? `${r.reciter_name} (${r.style})` : r.reciter_name }));
  }

  /* When and why a surah was revealed, its themes and names, in English. */
  async about(surah: number): Promise<SurahAbout> {
    const { chapter_info: c } = await this.get<{ chapter_info: { source?: string; text?: string } }>(`chapters/${surah}/info?language=en`);
    return { surah, source: c.source ?? "", sections: parseAbout(c.text ?? "") };
  }

  /*
    A surah in the IndoPak script, each ayah with its pause signs and the sign
    that ends it. Put together from the words: the ayah's own field leaves a
    kasra out of 10:27 (17 Dec), and is otherwise the same.
  */
  async indopak(surah: number): Promise<{ surah: number; ayahs: string[] }> {
    const page = (p: number) =>
      this.get<{ verses: { verse_key: string; words: { text_indopak_nastaleeq?: string }[] }[]; pagination: { total_pages?: number } }>(
        `verses/by_chapter/${surah}?words=true&per_page=50&page=${p}&word_fields=text_indopak_nastaleeq`,
      );
    const first = await page(1);
    const rest = await Promise.all(Array.from({ length: (first.pagination.total_pages ?? 1) - 1 }, (_, i) => page(i + 2)));
    const verses = [first, ...rest].flatMap((x) => x.verses);
    if (!verses.length || !verses.every((v, i) => v.verse_key === `${surah}:${i + 1}` && v.words.length > 1 && v.words.every((w) => w.text_indopak_nastaleeq?.trim()))) throw new Error(`indopak ${surah}: incomplete`);
    return { surah, ayahs: verses.map((v) => v.words.map((w) => w.text_indopak_nastaleeq!.trim().replace(/\s+/g, " ")).join(" ")) };
  }

  /* One translation for a few specific ayahs, for search results. */
  async verses(keys: string[], translationId: number): Promise<{ key: string; translation: ReturnType<typeof parseTranslation> | null }[]> {
    return Promise.all(
      keys.map(async (key) => {
        const j = await this.get<{ verse: RawVerse }>(`verses/by_key/${key}?translations=${translationId}&words=false`);
        const t = j.verse.translations?.find((x) => x.resource_id === translationId) ?? j.verse.translations?.[0];
        return { key, translation: t ? parseTranslation(t.text) : null };
      }),
    );
  }

  /*
    A whole translation in one call (about 1 MB), each ayah's text as plain
    words the way the app shows it (footnote marks left out). For one-word
    search on the server (ask-word.ts).
  */
  async wholeTranslation(translationId: number): Promise<{ key: string; text: string }[]> {
    const j = await this.get<{ translations: { verse_key: string; text: string }[] }>(`quran/translations/${translationId}?fields=verse_key`);
    return j.translations.map((t) => ({
      key: t.verse_key,
      text: parseTranslation(t.text)
        .map((p) => ("text" in p ? p.text : ""))
        .join("")
        .trim(),
    }));
  }

  /* One ayah's recitation by one reciter, for the play button on search results. Relative to the verse audio host. */
  async ayahAudio(key: string, reciterId: number): Promise<string | null> {
    if (MP3QURAN[reciterId] || NO_FILE[reciterId]?.includes(key)) return null;
    const j = await this.get<{ verse: RawVerse }>(`verses/by_key/${key}?words=false&audio=${reciterId}`);
    return j.verse.audio?.url ?? null;
  }

  /*
    A whole surah as one recording, with where each ayah starts in it
    (milliseconds). The single-ayah files are cut off mid-echo, so playing them
    one after another sounds chopped (owner, 17 Dec). null when there is no
    recording whose timings can be trusted; the app then plays ayah by ayah.
    `seek`: false when starting part way would land in the wrong place.
    `words`: each ayah's words as they are said, flat: word number, from, to
    (milliseconds into the recording), and again for a phrase he goes back to.
  */
  async surahAudio(surah: number, reciterId: number): Promise<{ url: string; starts: number[]; seek: boolean; words: number[][] } | null> {
    if (MP3QURAN[reciterId]) return mp3quranAudio(surah, MP3QURAN[reciterId], this.cfg.fetch ?? fetch);
    const known = RECORDED[reciterId];
    if (!known || known.off.includes(surah)) return null;
    const j = await this.get<{ audio_file: { audio_url: string; timestamps: { verse_key: string; timestamp_from: number; segments?: number[][] }[] } }>(
      `chapter_recitations/${reciterId}/${surah}?segments=true`,
    );
    const t = j.audio_file.timestamps;
    const ok = t.length > 0 && t.every((x, i) => x.verse_key === `${surah}:${i + 1}` && (i === 0 || x.timestamp_from > t[i - 1].timestamp_from));
    if (!ok) return null;
    const late = lateBy(reciterId, surah);
    const on = (ms: number) => Math.max(0, ms - late);
    const words = t.map((x) => (x.segments ?? []).filter((g) => g.length === 3).flatMap(([w, a, b]) => [Number(w), on(Number(a)), on(Number(b))]));
    return { url: j.audio_file.audio_url, starts: t.map((x, i) => (late && i === 0 ? 0 : on(x.timestamp_from))), seek: !known.whole.includes(surah), words };
  }

  /*
    Pages of the printed mushaf, each as its 15 lines (server/mushaf.ts). Mushaf
    2 is the Madani print whose page breaks are the ones the app uses; checked
    against Tanzil's page starts for all 604 (17 Dec).
  */
  async mushafPages(from: number, to: number): Promise<string[][]> {
    const out: string[][] = [];
    let next = from;
    await Promise.all(
      Array.from({ length: 10 }, async () => {
        while (next <= to) {
          const page = next++;
          const j = await this.get<{ verses: { words: RawMushafWord[] }[]; pagination?: { next_page: number | null } }>(
            `verses/by_page/${page}?words=true&per_page=50&mushaf=2&word_fields=line_number,text_qpc_hafs,text_uthmani_tajweed`,
          );
          if (j.pagination?.next_page) throw new Error(`mushaf page ${page}: more than one part`);
          out[page - from] = pageLines(j.verses.flatMap((v) => v.words));
        }
      }),
    );
    return out;
  }

  /*
    English word-by-word meanings for specific ayahs, for the Quranic Words
    track. Quran Foundation does not allow these to ship inside the app, so the
    app fetches them through here after install and refreshes them weekly.
    Twenty upstream calls at a time.
  */
  async wordMeanings(keys: string[]): Promise<{ key: string; meanings: (string | null)[] }[]> {
    const out: { key: string; meanings: (string | null)[] }[] = [];
    for (let i = 0; i < keys.length; i += 20) {
      const part = await Promise.all(
        keys.slice(i, i + 20).map(async (key) => {
          const j = await this.get<{ verse: RawVerse }>(`verses/by_key/${key}?words=true&language=en&word_fields=text_uthmani`);
          const meanings = (j.verse.words ?? []).filter((w) => w.char_type_name === "word").map((w) => w.translation?.text ?? null);
          return { key, meanings };
        }),
      );
      out.push(...part);
    }
    return out;
  }

  /* Every ayah of a surah with words, one translation, recitation audio and footnotes. */
  async chapter(surah: number, opts: { translationId: number | null; reciterId: number | null; translationName?: string | null }): Promise<QfChapter> {
    /* Page 1 first (it also settles the token), then the other pages and every footnote at once:
       one after another, Al-Baqarah took 7 s on a cold edge (16 Dec). */
    type Page = { verses: RawVerse[]; pagination: { next_page: number | null; total_pages?: number | null } };
    const pageOf = (page: number) => {
      const q = new URLSearchParams({ language: "en", words: "true", per_page: "50", page: String(page) });
      q.set("word_fields", "text_uthmani");
      if (opts.translationId !== null) q.set("translations", String(opts.translationId));
      if (opts.reciterId !== null && !MP3QURAN[opts.reciterId]) q.set("audio", String(opts.reciterId));
      return this.get<Page>(`verses/by_chapter/${surah}?${q}`);
    };
    const first = await pageOf(1);
    const raw: RawVerse[] = [...first.verses];
    const total = first.pagination.total_pages;
    if (first.pagination.next_page && total) {
      const rest = await Promise.all(Array.from({ length: total - 1 }, (_, i) => pageOf(i + 2)));
      for (const j of rest) raw.push(...j.verses);
    } else {
      for (let next = first.pagination.next_page; next; ) {
        const j = await pageOf(next);
        raw.push(...j.verses);
        next = j.pagination.next_page;
      }
    }
    const ayahs = raw.map((v) => normalizeVerse(v, opts.translationId));
    for (const a of ayahs) if (opts.reciterId !== null && NO_FILE[opts.reciterId]?.includes(a.key)) a.audio = null;
    const ids = [...new Set(ayahs.flatMap((a) => footnoteIds(a.translation)))];
    const footnotes: Record<number, string> = {};
    /* Eight at a time, so a surah with a hundred footnotes does not hit the rate limit all at once. */
    let at = 0;
    await Promise.all(
      Array.from({ length: Math.min(8, ids.length) }, async () => {
        while (at < ids.length) {
          const id = ids[at++];
          const j = await this.get<{ foot_note: { text: string } }>(`foot_notes/${id}`);
          footnotes[id] = j.foot_note.text.replace(/<[^>]+>/g, "");
        }
      }),
    );
    return {
      surah,
      translationId: opts.translationId,
      translationName: opts.translationName ?? null,
      reciterId: opts.reciterId,
      ayahs,
      footnotes,
      fetchedAt: Date.now(),
      env: this.cfg.env,
    };
  }
}
