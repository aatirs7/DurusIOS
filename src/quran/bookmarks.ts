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
