/*
  What the phone heard, put right (owner, 17 Dec: "for the sake of Allah"
  came out as "for the sake of a law"). English speech recognition does not
  expect Allah or the names of the Quran. Only what was spoken goes through
  here; typed words are left alone.
*/

/* Verbs that go with a real law: "breaking a law" stays. */
const LAWFUL = /(?:break|breaks|breaking|broke|broken|pass|passed|passing|make|made|making|against|follow|following|under|is there|such|obeying|write|wrote|writing)\s$/i;

export function spokenFix(text: string): string {
  return text
    .replace(/\b(a law|a la|allah|alla|all ah|uh law|ah law|ala)('s)?\b/gi, (said, name: string, s: string | undefined, at: number) => {
      const before = text.slice(0, at);
      const after = text.slice(at + said.length);
      if (/^(a|uh|ah) law$/i.test(name) && (LAWFUL.test(before) || /^ (about|against|that|of|in|on|school|firm|degree)\b/i.test(after))) return said;
      /* Surah Al-A'laa. */
      if (/^a(ll)?a$|^ala$/i.test(name) && /\b(surah|sura|al)\s$/i.test(before)) return said;
      if (/^a la$/i.test(name) && /^ (carte|mode)\b/i.test(after)) return said;
      return `Allah${s ?? ""}`;
    })
    .replace(/\b(for (?:the )?sake of|fear of|fearing|love of|trust in|trusting|worship|worshipping|remembrance of|remembering|mercy of|praise|praising) (?:the law|all a|aloe|ola|hola)\b/gi, "$1 Allah")
    .replace(/\b(?:in|and) ?sh(?:a|al|o)l+(?:ah|a)\b/gi, "inshallah")
    .replace(/\bco+ran\b|\bkoran\b/gi, "Quran");
}

/* Of the phone's guesses, the first that has Allah in it, else its best one. */
export function bestSpoken(guesses: string[]): string {
  const fixed = guesses.map(spokenFix);
  return fixed.find((g) => /\ballah\b/i.test(g)) ?? fixed[0] ?? "";
}

/* Words for the recogniser to expect. */
export const EXPECT = [
  "Allah", "sake of Allah", "for the sake of Allah", "fear of Allah", "love of Allah", "trust in Allah", "mercy of Allah", "remembrance of Allah", "Allah's mercy",
  "Quran", "surah", "ayah", "Prophet Muhammad", "Yusuf", "Musa", "Ibrahim", "Maryam", "Isa", "Nuh", "Yunus", "Kahf", "Yasin", "Rahman", "Mulk", "Baqarah", "Fatiha",
  "sabr", "tawakkul", "dua", "jannah", "jahannam", "taqwa", "salah", "zakah", "Ramadan", "hijab", "shirk", "tawbah", "akhirah",
];
