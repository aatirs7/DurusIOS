import type { TajweedRule } from "./mushafPage";
import { localSurah } from "./offlineAudio";
import { surahAudio } from "./remote";

/*
  The tajweed rules the mushaf colours, each under its own name (owner, 17
  Dec: the name of the rule, in its colour, and tapping it explains it with an
  example to hear). Several rules share a colour, as in printed coloured
  mushafs: every nasal sound is green, every silent letter grey. The colours are the
  printed Tajweed Quran's (TAJWEED in src/theme/tokens.ts).

  `text` is the example as the mushaf writes it, only this rule's letters
  marked ({g...}, see mushafPage runs). It is heard from the reciter's own
  recording of that surah, cut to those words. Surahs whose recording cannot
  be started part way (1, 37, 59, 78, 82) are never used.
*/
export type RuleCard = {
  name: string;
  ar: string;
  color: TajweedRule;
  what: string;
  /* The letters that bring the rule about. */
  letters?: string;
  example: { surah: number; ayah: number; from: number; to: number; text: string; note: string };
};

const SUN = "ت ث د ذ ر ز س ش ص ض ط ظ ل ن";

export const TAJWEED_RULES: RuleCard[] = [
  {
    name: "Ghunnah",
    ar: "غُنَّة",
    color: "g",
    what: "A hum through the nose, held for two counts. A noon or meem with a shaddah always has it.",
    letters: "ن م",
    example: { surah: 114, ayah: 1, from: 4, to: 4, text: "ٱل{gنَّ}اسِ", note: "The noon has a shaddah, so it is held with a hum." },
  },
  {
    name: "Qalqalah",
    ar: "قَلْقَلَة",
    color: "q",
    what: "One of these five letters with a sukoon, or stopped on at the end of an ayah. It is said with a slight bounce, without adding a vowel.",
    letters: "ق ط ب ج د",
    example: { surah: 113, ayah: 1, from: 4, to: 4, text: "ٱلۡفَلَ{qقِ}", note: "Stopping on the qaaf makes it bounce." },
  },
  {
    name: "Madd tabee'i",
    ar: "مَدّ طَبِيعِي",
    color: "n",
    what: "The natural madd: a long vowel held for two counts. Every alif, waw and yaa of madd has it. The colour points out the ones written as a small letter, which are easy to miss.",
    letters: "ا و ي",
    example: { surah: 108, ayah: 1, from: 2, to: 2, text: "أَعۡطَيۡنَ{nٰ}كَ", note: "The small alif is held for two counts." },
  },
  {
    name: "Madd muttasil",
    ar: "مَدّ مُتَّصِل",
    color: "o",
    what: "The connected madd: a long vowel followed by a hamza in the same word. It is held for four or five counts.",
    letters: "ء",
    example: { surah: 110, ayah: 1, from: 2, to: 2, text: "جَ{oآ}ءَ", note: "The alif and the hamza are in one word." },
  },
  {
    name: "Madd munfasil",
    ar: "مَدّ مُنْفَصِل",
    color: "o",
    what: "The separated madd: a word ends in a long vowel and the next begins with a hamza. It is held for four or five counts when the two are joined.",
    letters: "ء",
    example: { surah: 109, ayah: 2, from: 1, to: 2, text: "لَ{oآ} أَعۡبُدُ", note: "The alif ends one word and the hamza begins the next." },
  },
  {
    name: "Madd 'aarid",
    ar: "مَدّ عَارِض لِلسُّكُون",
    color: "p",
    what: "A long vowel before the last letter of a word you stop on. It is held for two, four or six counts. If you carry on reading without stopping, it is two.",
    example: { surah: 107, ayah: 1, from: 4, to: 4, text: "بِٱلدِّ{pي}نِ", note: "Stopping here lengthens the yaa." },
  },
  {
    name: "Madd laazim",
    ar: "مَدّ لَازِم",
    color: "l",
    what: "The required madd: a long vowel followed by a letter with a shaddah or a fixed sukoon. It is always held for six counts. Some of the letters that open surahs have it too.",
    example: { surah: 69, ayah: 1, from: 1, to: 1, text: "ٱلۡحَ{lآ}قَّةُ", note: "The alif comes before a qaaf with a shaddah." },
  },
  {
    name: "Ikhfaa",
    ar: "إِخْفَاء",
    color: "g",
    what: "Noon with a sukoon, or tanween, before one of these fifteen letters. The noon is hidden: it is not said clearly, and a hum is held for two counts before the next letter.",
    letters: "ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك",
    example: { surah: 113, ayah: 2, from: 1, to: 2, text: "مِ{gن} {gشَ}رِّ", note: "Noon with a sukoon, then sheen." },
  },
  {
    name: "Iqlaab",
    ar: "إِقْلَاب",
    color: "g",
    what: "Noon with a sukoon, or tanween, before baa. The noon turns into a meem, with a hum held for two counts. The mushaf writes a small meem above it.",
    letters: "ب",
    example: { surah: 104, ayah: 4, from: 2, to: 2, text: "لَيُ{gنۢبَ}ذَنَّ", note: "Noon before baa, so it is said as a meem." },
  },
  {
    name: "Idghaam with ghunnah",
    ar: "إِدْغَام بِغُنَّة",
    color: "g",
    what: "A word ends in noon with a sukoon, or tanween, and the next begins with one of these letters. The noon merges into that letter, with a hum held for two counts.",
    letters: "ي ن م و",
    example: { surah: 99, ayah: 7, from: 1, to: 2, text: "فَمَ{sن} {gيَ}عۡمَلۡ", note: "The noon merges into the yaa of the next word." },
  },
  {
    name: "Ikhfaa shafawi",
    ar: "إِخْفَاء شَفَوِي",
    color: "g",
    what: "Meem with a sukoon before baa. The lips close lightly and a hum is held for two counts.",
    letters: "ب",
    example: { surah: 105, ayah: 4, from: 1, to: 2, text: "تَرۡمِيهِ{gم} {gبِ}حِجَارَةٖ", note: "Meem, then the baa of the next word." },
  },
  {
    name: "Idghaam shafawi",
    ar: "إِدْغَام شَفَوِي",
    color: "g",
    what: "Meem with a sukoon before another meem. The two become one meem, with a hum held for two counts.",
    letters: "م",
    example: { surah: 106, ayah: 4, from: 2, to: 3, text: "أَطۡعَمَهُ{gم} {gمِّ}ن", note: "Two meems, said as one." },
  },
  {
    name: "Idghaam without ghunnah",
    ar: "إِدْغَام بِغَيْرِ غُنَّة",
    color: "s",
    what: "A word ends in noon with a sukoon, or tanween, and the next begins with laam or raa. The noon disappears into that letter, with no hum.",
    letters: "ل ر",
    example: { surah: 112, ayah: 4, from: 2, to: 3, text: "يَكُ{sن} لَّهُۥ", note: "The noon is not heard: yakul-lahu." },
  },
  {
    name: "Laam shamsiyyah",
    ar: "لَام شَمْسِيَّة",
    color: "s",
    what: "The laam of al- is written but not said before one of the fourteen sun letters. That letter is doubled instead.",
    letters: SUN,
    example: { surah: 91, ayah: 1, from: 1, to: 1, text: "وَٱ{sل}شَّمۡسِ", note: "Said wash-shamsi, not wal-shamsi." },
  },
  {
    name: "Hamzat wasl",
    ar: "هَمْزَة وَصْل",
    color: "s",
    what: "An alif that is said only when you begin with it. Joined to the word before, it is dropped.",
    letters: "ٱ",
    example: { surah: 96, ayah: 1, from: 1, to: 2, text: "ٱقۡرَأۡ بِ{sٱ}سۡمِ", note: "The first alif is said. The second is joined, so it is dropped." },
  },
  {
    name: "Silent letters",
    ar: "حُرُوف لَا تُنْطَق",
    color: "s",
    what: "Letters that are written but not said, such as the alif after the waw of a plural. A letter that merges fully into the next one is grey too.",
    example: { surah: 103, ayah: 3, from: 3, to: 4, text: "ءَامَنُو{sاْ} وَعَمِلُو{sاْ}", note: "The alif at the end of each word is not said." },
  },
];

/* Where the example is in the reciter's recording; null when it cannot be reached. */
/* The examples were chosen in al-Afasy's recordings, so they are heard in his voice whoever is chosen to listen to. */
export const EXAMPLE_RECITER = 7;
export async function exampleClip(e: RuleCard["example"], reciterId: number): Promise<{ uri: string; from: number; to: number } | null> {
  const rec = localSurah(reciterId, e.surah) ?? (await surahAudio(e.surah, reciterId));
  const w = rec?.seek ? rec.words?.[e.ayah - 1] : undefined;
  if (!rec || !w) return null;
  let from: number | null = null;
  let to: number | null = null;
  for (let i = 0; i + 2 < w.length; i += 3) {
    if (w[i] === e.from && from === null) from = w[i + 1];
    if (w[i] === e.to) to = w[i + 2];
  }
  return from === null || to === null ? null : { uri: rec.url, from, to };
}
