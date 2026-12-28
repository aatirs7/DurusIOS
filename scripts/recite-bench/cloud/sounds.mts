/* sounds.mts <file>: every word of the Quran as the model's sounds, by its number, for train.py. */
import { writeFileSync } from "node:fs";
import { index, sounds } from "./lib.mts";
writeFileSync(process.argv[2], JSON.stringify(Object.fromEntries(index.words.map((_: any, i: number) => [i, sounds(i)]))));
