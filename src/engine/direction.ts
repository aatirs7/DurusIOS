import { segmentRuns, type Run } from "./note";

/*
  English prose with Arabic words in it always reads left to right.

  A text engine picks a paragraph's direction from its first strong letter.
  A note that opens on an Arabic word ("إِنَّ and its sisters. Arabic has two
  sentence types ...") was therefore laid out right to left as a whole, and
  the English came out in the wrong order. And inside a left to right
  paragraph, a comma between two Arabic words ("أَبُوكَ, أَخُوكَ") sits
  between two right to left runs, so it joins them and the pair swaps places.

  Two tools, used together:

    writingDirection: "ltr"   on the Text, which sets the paragraph's base
                              direction on iOS (the same prop <Arabic> sets
                              to "rtl").

    a left-to-right mark      U+200E, at the start of the paragraph and after
                              every Arabic run. It is a strong left to right
                              letter with no width, so the paragraph reads
                              left to right wherever it is drawn, and the
                              punctuation after an Arabic word belongs to the
                              English around it.

  The marks go in the Latin text only. An Arabic run is never changed: it is
  what a reader taps and what is transliterated.
*/
export const LRM = "\u200E";

function unmarked(text: string): string {
  return text.split(LRM).join("");
}

/*
  The runs of a mixed string, with the marks in place: every Arabic run is
  followed by a Latin run that opens on a mark, and the first run is a Latin
  one that opens on a mark. Text with no Arabic comes back as it was.
*/
export function ltrRuns(text: string): Run[] {
  const runs = segmentRuns(unmarked(text));
  if (!runs.some((r) => r.arabic)) return runs;

  const out: Run[] = [];
  let mark = true;
  for (const run of runs) {
    if (run.arabic) {
      if (mark) out.push({ arabic: false, text: LRM });
      out.push(run);
      mark = true;
    } else {
      out.push({ arabic: false, text: mark ? LRM + run.text : run.text });
      mark = false;
    }
  }
  /* An Arabic word at the very end still gets its closing mark. */
  if (mark) out.push({ arabic: false, text: LRM });
  return out;
}

/* The same, as one string, for a note drawn in a single Text. */
export function ltr(text: string): string {
  return ltrRuns(text)
    .map((r) => r.text)
    .join("");
}
