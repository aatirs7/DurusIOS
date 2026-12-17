import { PAGE_STARTS } from "./tanzil";

/* Pages of the Madani mushaf (604), by the global index of each page's first ayah (Tanzil). */
export const PAGE_START_SET: ReadonlySet<number> = new Set(PAGE_STARTS);

/* The page (1 to 604) a global ayah index is on. */
export function pageOf(g: number): number {
  let lo = 0;
  let hi = PAGE_STARTS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (PAGE_STARTS[mid] <= g) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}
