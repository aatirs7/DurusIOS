import { pick, type Dhikr, type Time } from "@/barakah/adhkar";

import { closing } from "./dhikr";

/* What to listen for in each of the adhkar: its closing words (src/recite/dhikr.ts). The two that are Quran are written out here, only to be listened for, never shown. */
const QURAN: Record<string, string> = {
  kursi: "وَلَا يَؤُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ",
  quls: "فِي صُدُورِ النَّاسِ مِنَ الْجِنَّةِ وَالنَّاسِ",
};
const made = new Map<string, string>();
export function dhikrLine(d: Dhikr, time: Time): string {
  const key = `${d.id}:${time}`;
  let line = made.get(key);
  if (line === undefined) made.set(key, (line = closing(QURAN[d.id] ?? (d.arabic ? pick(d.arabic, time) : ""))));
  return line;
}
