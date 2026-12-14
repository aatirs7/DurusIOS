/*
  Checks every answer in the book against the ayahs' own words. npx tsx server/vet-book.ts

  Each answer goes through vet() in ask.ts (keep, trim or drop each place),
  paced under Gemini's free per minute limit, and is marked vetted. Writes
  server/ask-book.ts and the durus-web copy every ten answers, and a list of
  every change to server/vet-book.log, so a person can read what moved.
  Safe to stop and run again: vetted answers are skipped.
*/
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

import { vet, type AskAnswer } from "./ask";
import { BOOK } from "./ask-book";

const env: Record<string, string> = {};
for (const line of readFileSync(new URL("./.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].replace(/^"|"$/g, "");
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const LOG = new URL("./vet-book.log", import.meta.url);

const HEAD = `/*
  Answers to common searches, made ahead of time by server/warm-ask.ts and
  checked against the ayahs' own words by server/vet-book.ts.
  Generated: do not edit by hand. Run the scripts again to add or recheck.
*/
import type { AskAnswer } from "./ask";

export const BOOK: Record<string, AskAnswer> = `;

function save(book: Record<string, AskAnswer>) {
  const sorted = Object.fromEntries(Object.entries(book).sort(([a], [b]) => a.localeCompare(b)));
  const body = HEAD + JSON.stringify(sorted, null, 1) + ";\n";
  writeFileSync(new URL("./ask-book.ts", import.meta.url), body);
  writeFileSync(new URL("../../durus-web/lib/quran/ask-book.ts", import.meta.url), "/* COPY of DurusIOS server/ask-book.ts. */\n" + body);
}

async function main() {
  const book: Record<string, AskAnswer> = { ...BOOK };
  const todo = Object.keys(book).filter((q) => !book[q].vetted);
  console.log(`${Object.keys(book).length} in the book, ${todo.length} to check`);
  const genv = { GEMINI_API_KEY: env.GEMINI_API_KEY, GEMINI_MODEL: env.GEMINI_MODEL, GEMINI_DAILY_CAP: "100000" };
  let n = 0;
  let changed = 0;
  for (const q of todo) {
    const before = book[q];
    for (let attempt = 0; attempt < 4; attempt++) {
      const after = await vet(q, before, genv);
      if (!after.vetted) {
        console.log(`wait  ${q}`);
        await wait(62_000);
        continue;
      }
      const was = before.results.map((r) => r.ref).join(" ");
      const now = after.results.map((r) => r.ref).join(" ");
      if (was !== now) {
        changed++;
        appendFileSync(LOG, `${q}\n  was: ${was}\n  now: ${now}\n`);
      }
      book[q] = after;
      console.log(`${was === now ? "same " : "fixed"} ${q}`);
      break;
    }
    if (++n % 10 === 0) save(book);
    await wait(4500);
  }
  save(book);
  console.log(`done: ${changed} answers changed of ${todo.length}`);
}

void main();
