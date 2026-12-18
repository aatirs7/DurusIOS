import { COLLECTIONS_MAX, COLLECTION_NAME_MAX, type Collection } from "./progressMerge";

/*
  Bookmarked ayahs in the order to show them: newest first.

  The stored list (prefs.bookmarks) is newest first while marks are made on
  this phone, but a backup merge rebuilds it in no set order. So the time
  each one was added (prefs.bookmarkAt) decides where it is known. Bookmarks
  from before the times were kept have none: they are older than any that
  do, and keep the order they are stored in.
*/
export function bookmarksNewestFirst(bookmarks: readonly number[], at?: Readonly<Record<number, number>> | null): number[] {
  const when = at ?? {};
  const seen = new Set<number>();
  const timed: number[] = [];
  const plain: number[] = [];
  for (const g of bookmarks) {
    if (seen.has(g)) continue;
    seen.add(g);
    if ((when[g] ?? 0) > 0) timed.push(g);
    else plain.push(g);
  }
  timed.sort((a, b) => when[b] - when[a]);
  return [...timed, ...plain];
}

/*
  Collections of bookmarks (owner, 18 Dec: "you should be able to make like
  collections, label the collections"). A collection is a name and some of
  the bookmarked ayahs; one ayah may be in several. Deleting a collection
  never removes a bookmark; removing a bookmark takes it out of them all.

  Each has an id that never changes, and the time it last changed, and
  deleted ids are remembered with their times, so two phones merge
  (src/quran/progressMerge.ts, which also owns the shape). Every function
  here returns new values and leaves what it was given alone; one that
  changes nothing returns the same list back.
*/
export type { Collection };

/* A name as it is kept: trimmed, single spaced, not too long. Empty means no name. */
export function collectionName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, COLLECTION_NAME_MAX).trim();
}

/* An id for a new collection: the time and some chance, in letters and digits. */
export function newCollectionId(now: number, chance: number = Math.random()): string {
  return `${Math.floor(now).toString(36)}${Math.floor(chance * 36 ** 6).toString(36).padStart(6, "0")}`;
}

/* The collections in the order to show them: oldest made first, so a new one joins the end. */
export function collectionsInOrder(list?: readonly Collection[] | null): Collection[] {
  return [...(list ?? [])].sort((a, b) => a.made - b.made || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/* With a new collection at the end. Nothing changes without a name, with an id already used, or at the limit. */
export function createCollection(list: readonly Collection[] | null | undefined, id: string, name: string, now: number, ayahs: readonly number[] = []): Collection[] {
  const have = (list ?? []) as Collection[];
  const named = collectionName(name);
  if (!named || have.length >= COLLECTIONS_MAX || have.some((c) => c.id === id)) return have;
  return [...have, { id, name: named, ayahs: [...new Set(ayahs)], made: now, at: now }];
}

export function renameCollection(list: readonly Collection[] | null | undefined, id: string, name: string, now: number): Collection[] {
  const have = (list ?? []) as Collection[];
  const named = collectionName(name);
  if (!named || !have.some((c) => c.id === id && c.name !== named)) return have;
  return have.map((c) => (c.id === id ? { ...c, name: named, at: now } : c));
}

/* Without the collection, and with its id remembered as deleted. Its ayahs stay bookmarked. */
export function deleteCollection(
  list: readonly Collection[] | null | undefined,
  gone: Readonly<Record<string, number>> | null | undefined,
  id: string,
  now: number,
): { collections: Collection[]; gone: Record<string, number> } {
  const have = (list ?? []) as Collection[];
  if (!have.some((c) => c.id === id)) return { collections: have, gone: (gone ?? {}) as Record<string, number> };
  return { collections: have.filter((c) => c.id !== id), gone: { ...gone, [id]: now } };
}

export function addToCollection(list: readonly Collection[] | null | undefined, id: string, ayah: number, now: number): Collection[] {
  const have = (list ?? []) as Collection[];
  if (!have.some((c) => c.id === id && !c.ayahs.includes(ayah))) return have;
  return have.map((c) => (c.id === id ? { ...c, ayahs: [...c.ayahs, ayah], at: now } : c));
}

export function removeFromCollection(list: readonly Collection[] | null | undefined, id: string, ayah: number, now: number): Collection[] {
  const have = (list ?? []) as Collection[];
  if (!have.some((c) => c.id === id && c.ayahs.includes(ayah))) return have;
  return have.map((c) => (c.id === id ? { ...c, ayahs: c.ayahs.filter((a) => a !== ayah), at: now } : c));
}

/* A bookmark was removed: it leaves every collection. Only the collections that held it are marked changed. */
export function dropFromCollections(list: readonly Collection[] | null | undefined, ayah: number, now: number): Collection[] {
  const have = (list ?? []) as Collection[];
  if (!have.some((c) => c.ayahs.includes(ayah))) return have;
  return have.map((c) => (c.ayahs.includes(ayah) ? { ...c, ayahs: c.ayahs.filter((a) => a !== ayah), at: now } : c));
}

/* The collections an ayah is in. */
export function collectionsOf(list: readonly Collection[] | null | undefined, ayah: number): string[] {
  return (list ?? []).filter((c) => c.ayahs.includes(ayah)).map((c) => c.id);
}

/* A collection's ayahs to show: only those still bookmarked, newest bookmark first. */
export function collectionAyahs(c: Collection | null | undefined, bookmarks: readonly number[], at?: Readonly<Record<number, number>> | null): number[] {
  if (!c) return [];
  const inIt = new Set(c.ayahs);
  return bookmarksNewestFirst(bookmarks, at).filter((g) => inIt.has(g));
}
