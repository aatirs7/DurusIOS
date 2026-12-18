/*
  Progress backup: merging two copies of what someone has marked (owner, 16
  Dec: marks lived only on the phone, so deleting the app lost them).

  Self-contained on purpose: durus-web keeps a verbatim copy
  (lib/quran/progress-merge.ts), so the phone and the server merge the same
  way. No imports.

  The rules:
  - Marks: the event logs are joined and, per ayah and field, the latest
    event wins. Nothing is ever cleared by merging: an empty copy adds
    nothing, so an empty phone can never wipe a backup, and a pull can never
    clear local marks (only a later "not memorized" made on purpose can).
  - Passed tests: joined. Only ever added to. When each was last recited
    from memory (passedAt): the later time wins.
  - Bookmarks: per ayah, the later add or remove wins (bookmarkAt holds when
    each was last changed). One with no time on either side is kept, so an
    empty phone still cannot remove anything.
  - Bookmark collections (optional, 18 Dec): per collection id, the copy
    changed later wins whole (its name and its ayahs), and a delete made at
    or after that change wins over it. A copy with no collections adds and
    removes nothing. An ayah no longer bookmarked leaves every collection.
*/

export type ProgressEvent =
  | { type: "surah_status_set"; at: number; surah: number; memorized?: boolean; understood?: boolean }
  | { type: "ayah_status_set"; at: number; index: number; memorized?: boolean; understood?: boolean };

/* A named set of bookmarked ayahs. `made` orders them and never changes; `at` is when the name or the ayahs last changed. */
export type Collection = { id: string; name: string; ayahs: number[]; made: number; at: number };

export type Progress = {
  events: ProgressEvent[];
  passed: number[];
  passedAt?: Record<number, number>;
  bookmarks: number[];
  bookmarkAt?: Record<number, number>;
  /* Both are left out when empty, so a copy from before collections reads the same as one with none. */
  collections?: Collection[];
  /* Deleted collections: id to when it was deleted. */
  collectionsGone?: Record<string, number>;
};

/* Ayahs per surah, in order (Tanzil). */
const COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45,
  83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20,
  56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];
const STARTS: number[] = [];
let total = 0;
for (const c of COUNTS) {
  STARTS.push(total);
  total += c;
}
export const AYAHS = total;

function rangeOf(e: ProgressEvent): [number, number] {
  return e.type === "surah_status_set" ? [STARTS[e.surah - 1], STARTS[e.surah - 1] + COUNTS[e.surah - 1]] : [e.index, e.index + 1];
}

/*
  The log without events a later one fully covers. An event stays if any
  ayah it sets, for either field, is not set again later; folding the result
  gives exactly the same marks. Kept events keep their order and shape.
*/
export function compactEvents<E extends ProgressEvent>(events: E[]): E[] {
  const order = events.map((e, i) => [e, i] as const).sort((a, b) => a[0].at - b[0].at || a[1] - b[1]);
  const coveredM = new Uint8Array(AYAHS);
  const coveredU = new Uint8Array(AYAHS);
  const keep = new Uint8Array(events.length);
  for (let k = order.length - 1; k >= 0; k--) {
    const [e, i] = order[k];
    const [from, to] = rangeOf(e);
    let used = false;
    for (let a = from; a < to && !used; a++) {
      if ((e.memorized !== undefined && !coveredM[a]) || (e.understood !== undefined && !coveredU[a])) used = true;
    }
    if (!used) continue;
    keep[i] = 1;
    if (e.memorized !== undefined) coveredM.fill(1, from, to);
    if (e.understood !== undefined) coveredU.fill(1, from, to);
  }
  const out = events.filter((_, i) => keep[i] === 1);
  return out.length === events.length ? events : out;
}

const eventKey = (e: ProgressEvent) =>
  `${e.type === "surah_status_set" ? `s${e.surah}` : `a${e.index}`}|${e.at}|${e.memorized === undefined ? "" : e.memorized ? 1 : 0}|${e.understood === undefined ? "" : e.understood ? 1 : 0}`;

/* Name, then ayahs: only to pick the same copy on both sides when two were changed in the same millisecond. */
const collectionKey = (c: Collection) => JSON.stringify([c.name, c.ayahs]);

/*
  Two copies of the collections as one. `kept` is the merged bookmarks: an
  ayah not in it is dropped from every collection (the time of the collection
  is left alone, so both sides still agree).
*/
export function mergeCollections(
  a: Pick<Progress, "collections" | "collectionsGone">,
  b: Pick<Progress, "collections" | "collectionsGone">,
  kept: readonly number[],
): { collections: Collection[]; collectionsGone: Record<string, number> } {
  const collectionsGone: Record<string, number> = { ...a.collectionsGone };
  for (const [id, t] of Object.entries(b.collectionsGone ?? {})) if (t > (collectionsGone[id] ?? 0)) collectionsGone[id] = t;
  const byId = new Map<string, Collection>();
  for (const c of [...(a.collections ?? []), ...(b.collections ?? [])]) {
    const have = byId.get(c.id);
    if (!have || c.at > have.at || (c.at === have.at && collectionKey(c) > collectionKey(have))) byId.set(c.id, c);
  }
  const on = new Set(kept);
  const collections: Collection[] = [];
  for (const c of byId.values()) {
    if ((collectionsGone[c.id] ?? 0) >= c.at) continue;
    const ayahs = [...new Set(c.ayahs)].filter((i) => on.has(i));
    collections.push(ayahs.length === c.ayahs.length ? c : { ...c, ayahs });
  }
  collections.sort((x, y) => x.made - y.made || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return { collections, collectionsGone };
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const seen = new Set<string>();
  const events: ProgressEvent[] = [];
  for (const e of [...a.events, ...b.events]) {
    const k = eventKey(e);
    if (seen.has(k)) continue;
    seen.add(k);
    events.push(e);
  }
  const passed = [...new Set([...a.passed, ...b.passed])].sort((x, y) => x - y);
  const passedAt: Record<number, number> = { ...a.passedAt };
  for (const [k, t] of Object.entries(b.passedAt ?? {})) if (t > (passedAt[Number(k)] ?? 0)) passedAt[Number(k)] = t;
  const atA = a.bookmarkAt ?? {};
  const atB = b.bookmarkAt ?? {};
  const inA = new Set(a.bookmarks);
  const inB = new Set(b.bookmarks);
  const bookmarks: number[] = [];
  const bookmarkAt: Record<number, number> = {};
  for (const i of new Set([...a.bookmarks, ...b.bookmarks, ...Object.keys(atA).map(Number), ...Object.keys(atB).map(Number)])) {
    const ta = atA[i] ?? 0;
    const tb = atB[i] ?? 0;
    const on = ta > tb ? inA.has(i) : tb > ta ? inB.has(i) : inA.has(i) || inB.has(i);
    if (Math.max(ta, tb) > 0) bookmarkAt[i] = Math.max(ta, tb);
    if (on) bookmarks.push(i);
  }
  const { collections, collectionsGone } = mergeCollections(a, b, bookmarks);
  return {
    events: compactEvents(events),
    passed,
    ...(Object.keys(passedAt).length > 0 ? { passedAt } : {}),
    bookmarks,
    bookmarkAt,
    ...(collections.length > 0 ? { collections } : {}),
    ...(Object.keys(collectionsGone).length > 0 ? { collectionsGone } : {}),
  };
}

const isIndex = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < AYAHS;
const isTime = (n: unknown, ahead = 1): n is number => typeof n === "number" && Number.isFinite(n) && n > Date.UTC(2024, 0, 1) && n < Date.now() + ahead * 86_400_000;
/* A collection's id, as the phone makes them: letters and digits. */
const isId = (x: unknown): x is string => typeof x === "string" && /^[a-z0-9]{6,40}$/.test(x);
export const COLLECTIONS_MAX = 200;
export const COLLECTION_NAME_MAX = 40;

/* Whatever arrived, as a valid Progress: anything malformed is dropped, never trusted. */
export function cleanProgress(body: unknown): Progress {
  const b = (body ?? {}) as { events?: unknown; passed?: unknown; bookmarks?: unknown };
  const events: ProgressEvent[] = [];
  for (const raw of Array.isArray(b.events) ? b.events.slice(0, 40_000) : []) {
    const e = raw as Record<string, unknown>;
    if (!isTime(e.at)) continue;
    const m = typeof e.memorized === "boolean" ? e.memorized : undefined;
    const u = typeof e.understood === "boolean" ? e.understood : undefined;
    if (m === undefined && u === undefined) continue;
    const fields = { ...(m === undefined ? {} : { memorized: m }), ...(u === undefined ? {} : { understood: u }) };
    if (e.type === "surah_status_set" && Number.isInteger(e.surah) && (e.surah as number) >= 1 && (e.surah as number) <= 114) {
      events.push({ type: "surah_status_set", at: e.at, surah: e.surah as number, ...fields });
    } else if (e.type === "ayah_status_set" && isIndex(e.index)) {
      events.push({ type: "ayah_status_set", at: e.at, index: e.index, ...fields });
    }
  }
  const list = (x: unknown) => (Array.isArray(x) ? x.slice(0, AYAHS).filter(isIndex) : []);
  const times = (raw: unknown, ahead?: number) => {
    const out: Record<number, number> = {};
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const [k, t] of Object.entries(raw).slice(0, AYAHS)) {
        const i = Number(k);
        if (isIndex(i) && isTime(t, ahead)) out[i] = t;
      }
    }
    return out;
  };
  const bookmarkAt = times((b as { bookmarkAt?: unknown }).bookmarkAt);
  /* Marks older than the month rule have their first month spread over four weeks ahead (src/quran/credit.ts). */
  const passedAt = times((b as { passedAt?: unknown }).passedAt, 30);
  const collections: Collection[] = [];
  const ids = new Set<string>();
  const rawCollections = (b as { collections?: unknown }).collections;
  for (const raw of Array.isArray(rawCollections) ? rawCollections.slice(0, COLLECTIONS_MAX) : []) {
    const c = (raw ?? {}) as Record<string, unknown>;
    const name = typeof c.name === "string" ? c.name.trim().slice(0, COLLECTION_NAME_MAX) : "";
    if (!isId(c.id) || ids.has(c.id) || !name || !isTime(c.at)) continue;
    ids.add(c.id);
    collections.push({ id: c.id, name, ayahs: [...new Set(list(c.ayahs))], made: isTime(c.made) ? c.made : c.at, at: c.at });
  }
  const collectionsGone: Record<string, number> = {};
  const rawGone = (b as { collectionsGone?: unknown }).collectionsGone;
  if (rawGone && typeof rawGone === "object" && !Array.isArray(rawGone)) {
    for (const [id, t] of Object.entries(rawGone).slice(0, 1000)) if (isId(id) && isTime(t)) collectionsGone[id] = t;
  }
  return {
    events,
    passed: list(b.passed),
    ...(Object.keys(passedAt).length > 0 ? { passedAt } : {}),
    bookmarks: list(b.bookmarks),
    bookmarkAt,
    ...(collections.length > 0 ? { collections } : {}),
    ...(Object.keys(collectionsGone).length > 0 ? { collectionsGone } : {}),
  };
}

export function isEmptyProgress(p: Progress): boolean {
  return p.events.length === 0 && p.passed.length === 0 && p.bookmarks.length === 0 && (p.collections ?? []).length === 0;
}
