import { has, ENOUGH, timeWords, type Figures } from "./figures";

/* A person's own number on a page, the same words in every version of the wrapped; null when there is nothing good to say. */
export type FactKey = "time" | "ayahs" | "words" | "heart" | "good";
export type Fact = { count: number; unit: string; line: string };

export function factOf(k: FactKey, f: Figures): Fact | null {
  if (k === "time") {
    if (!has.time(f)) return null;
    const t = timeWords(f.minutes);
    return { count: Number(t.n), unit: `${t.unit} with the Quran`, line: "Reading, listening and reciting." };
  }
  if (k === "ayahs") {
    if (!has.ayahs(f)) return null;
    const n = f.pages.length;
    return { count: f.ayahs, unit: f.ayahs === 1 ? "ayah read" : "ayahs read", line: n > 1 ? `They come from ${n} different pages of the Quran.` : "Every one of them counts." };
  }
  if (k === "words") return has.words(f) ? { count: f.words, unit: "words of the Quran you know", line: `They come up so often that they are ${Math.floor(f.share * 100)}% of all its words.` } : null;
  if (k === "heart") return has.heart(f) ? { count: f.byHeart, unit: f.byHeart === 1 ? "ayah by heart" : "ayahs by heart", line: "Said from memory, nothing in front of you." } : null;
  return f.good >= ENOUGH.good ? { count: f.good, unit: "good deeds", line: "Every prayer, adhkar and good deed you marked on the Barakah page. Which ones stays between you and Allah." } : null;
}

export const plainNumber = (n: number) => n.toLocaleString("en-US");
export const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });

/* What an empty page shows in the number's place: something of the Quran's own. */
export const INSTEAD = {
  time: { title: "Nothing small is ever lost", at: [99, 7] as [number, number], line: "Whoever does a speck of good will see it. One ayah, one minute, one try: all of it counts." },
  ayahs: { title: "604 pages, all yours to discover", line: "Every page of the Quran is waiting in Durus, whenever you are ready." },
  words: { line: "You may know some of them already. Learn the rest, and you will hear them everywhere." },
  heart: { title: "That's a whole surah", line: "Al-Kawthar, the shortest one. Three ayahs, and you have read it from beginning to end." },
} as const;

export function earlyWords(first: string | null, launch: string): { title: string; line: string } {
  if (first !== null && first < launch) return { title: "You were here before Durus even launched", line: "It was not on the App Store yet, and you were already using it. Thank you." };
  return { title: "You were one of the very first", line: first ? `Here since ${longDay(first)}, in the first days Durus was ever out. Thank you for being that early.` : "Here in the first days Durus was ever out. Thank you for being that early." };
}
