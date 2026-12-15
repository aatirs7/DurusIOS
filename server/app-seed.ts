/*
  Copies the checked answers in ask-book.ts into the app, so a common search
  opens at once on a phone's very first try, even offline (src/quran/askSeed.json,
  read by src/quran/remote.ts). npx tsx server/app-seed.ts

  Only vetted answers go in. Run it after warm-ask.ts or vet-book.ts change
  the book; src/quran/askSeed.node.test.ts fails while the two differ.
*/
import { writeFileSync } from "node:fs";

import { BOOK } from "./ask-book";

export function seedFromBook(): Record<string, { line: string; results: { ref: string; reason: string }[] }> {
  const out: Record<string, { line: string; results: { ref: string; reason: string }[] }> = {};
  for (const q of Object.keys(BOOK).sort()) {
    const a = BOOK[q];
    if (!a.vetted || a.results.length === 0) continue;
    out[q] = { line: a.line, results: a.results.map((r) => ({ ref: r.ref, reason: r.reason })) };
  }
  return out;
}

if (require.main === module) {
  const seed = seedFromBook();
  writeFileSync("src/quran/askSeed.json", JSON.stringify(seed) + "\n");
  console.log(`${Object.keys(seed).length} answers written to src/quran/askSeed.json`);
}
