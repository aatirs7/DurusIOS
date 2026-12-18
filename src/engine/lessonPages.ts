import { bookOf, lessonLabel } from "./books";
import { lessonNoteFor } from "./lessonNotes";

/*
  The pages of a lesson, worked out from its note.

  A lesson opens on a page that says what it is: which book and lesson, what
  it teaches, how many words it has. The explanation follows, a few whole
  sentences to a page.

  Book 1 has hand-made notes (engine/lessonNotes): their summary is the topic,
  and the book's own note comes after them, whole. A later book has only the
  book's note, so its first sentence is the topic and the rest is the
  explanation. Nothing of a note is dropped, and nothing is reworded: a page
  only gains a capital letter when it starts on a small one.

  Pure, so every bundled lesson can be checked without a phone.
*/

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/* Short forms whose full stop does not end a sentence. */
const ABBREVIATIONS = new Set(["e.g", "i.e", "cf", "vs", "viz"]);

function startsSentence(ch: string): boolean {
  return /[A-Z"“]/.test(ch) || ARABIC.test(ch);
}

/* The word a full stop closes, lower case: "e.g" for the stop of "e.g.". */
function wordBefore(text: string, stop: number): string {
  let i = stop;
  while (i > 0 && /[A-Za-z.]/.test(text[i - 1])) i -= 1;
  return text.slice(i, stop).toLowerCase();
}

/*
  A note, as whole sentences.

  A sentence ends at a full stop, question mark or exclamation mark that is
  followed by a space and then a capital, a quote or an Arabic word. It does
  not end inside brackets, at an ellipsis ("one of them ... and the other"),
  in a decimal (no space follows) or after "e.g." and its kind.
*/
export function sentencesOf(note: string): string[] {
  const text = note.trim();
  const out: string[] = [];
  let start = 0;
  let depth = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    /* A bracket that is never closed does not swallow the rest of the note. */
    if (ch === "(" && text.indexOf(")", i) !== -1) depth += 1;
    if (ch === ")" && depth > 0) depth -= 1;
    if (ch !== "." && ch !== "?" && ch !== "!") continue;
    if (depth > 0) continue;

    if (ch === ".") {
      if (text[i - 1] === "." || text[i + 1] === ".") continue;
      if (ABBREVIATIONS.has(wordBefore(text, i))) continue;
    }

    /* A closing quote belongs to the sentence it closes. */
    let end = i + 1;
    while (end < text.length && /["”]/.test(text[end])) end += 1;

    let next = end;
    while (next < text.length && /\s/.test(text[next])) next += 1;
    if (next === end && next < text.length) continue;
    if (next < text.length && !startsSentence(text[next])) continue;

    out.push(text.slice(start, end).trim());
    start = next;
  }

  const tail = text.slice(start).trim();
  if (tail !== "") out.push(tail);
  return out;
}

/* The first sentence of a note, as written. Empty for an empty note. */
export function firstSentence(note: string): string {
  return sentencesOf(note)[0] ?? "";
}

/*
  A capital on the first letter, when it is a small Latin one. Text that opens
  on an Arabic word, a quote or a number is left as it is.
*/
export function capitalise(text: string): string {
  const lead = text.length - text.trimStart().length;
  const ch = text[lead];
  if (ch === undefined || !/[a-z]/.test(ch)) return text;
  return text.slice(0, lead) + ch.toUpperCase() + text.slice(lead + 1);
}

/* A sentence that opens like this is about the one before it. */
export const LEANS_BACK = /^(It|Its|Like|They|Their|These|Both|Also|This(?! lesson))\b/;

/* A sentence that opens like this has the topic as its subject. */
const NO_SUBJECT = /^(Formed|Made|Used|Called|Written|Said|Nominative|Accusative|Genitive)\b/;

/* About eight lines of body text on a phone. */
export const PAGE_CHARS = 300;
/* Shorter than this, a page reads as a leftover and joins its neighbour. */
const SHORT_PAGE = 90;

/*
  Sentences into pages: whole sentences only, as many as fit the budget. A
  sentence longer than the budget has a page to itself. A sentence that leans
  on the one before it ("These two forms ...") stays on its page, so no page
  starts in the middle of a thought. A page too short to stand alone joins
  the shorter page beside it.
*/
export function pagesOf(sentences: string[], budget = PAGE_CHARS): string[] {
  const pages: string[] = [];
  let page = "";
  for (const sentence of sentences.map((s) => s.trim()).filter((s) => s !== "")) {
    const full = page.length + 1 + sentence.length > budget;
    const room = page.length + 1 + sentence.length <= budget * 1.5;
    if (page !== "" && full && !(LEANS_BACK.test(sentence) && room)) {
      pages.push(page);
      page = "";
    }
    page = page === "" ? sentence : `${page} ${sentence}`;
  }
  if (page !== "") pages.push(page);

  for (let i = 0; i < pages.length && pages.length > 1; ) {
    if (pages[i].length >= SHORT_PAGE) {
      i += 1;
      continue;
    }
    const before = i > 0 ? pages[i - 1].length : Infinity;
    const after = i < pages.length - 1 ? pages[i + 1].length : Infinity;
    const at = before <= after ? i - 1 : i;
    pages.splice(at, 2, `${pages[at]} ${pages[at + 1]}`);
    i = at;
  }

  return pages.map(capitalise);
}

export const REVISION = "A revision lesson. No new words.";
/* Longer than this, a first sentence is an explanation, not a heading. */
const TOPIC_CHARS = 170;

export type LessonPages = {
  /* "Book 2, Lesson 1", or "Lesson 1" while one book is all there is. */
  label: string;
  /* What the lesson teaches, in one line. Empty when there is nothing to say. */
  topic: string;
  /* The quieter line under it: the word count, or what a revision covers. */
  aside: string;
  /* True when the topic is from a hand-made note and `pages` is the book's
     own note, to be shown as a quotation after the hand-made points. */
  handMade: boolean;
  /* The explanation, a few whole sentences to a page. */
  pages: string[];
};

function wordsLine(number: number, cards: number): string {
  if (cards > 0) return `${cards} new ${cards === 1 ? "word" : "words"}.`;
  /* The same reading the lessons list gives a lesson with no cards. */
  return bookOf(number).book > 1 ? REVISION : "No words yet.";
}

export function lessonPages(input: {
  number: number;
  grammarNote: string | null | undefined;
  cards: number;
  highest?: number;
}): LessonPages {
  const { number, cards } = input;
  const label = lessonLabel(number, input.highest ?? number);
  const sentences = sentencesOf(input.grammarNote ?? "");
  const count = wordsLine(number, cards);

  const note = lessonNoteFor(number);
  if (note) {
    return { label, topic: note.summary, aside: count, handMade: true, pages: pagesOf(sentences) };
  }

  const [first = "", ...rest] = sentences;

  /*
    A revision lesson's note opens by saying it is one ("a revision lesson
    with no new words."), which is the count line said twice. So that line is
    the topic, and what the lesson goes over sits under it.
  */
  if (cards === 0 && /\brevision\b/i.test(first)) {
    const covers = rest.join(" ");
    return covers.length <= PAGE_CHARS
      ? { label, topic: REVISION, aside: capitalise(covers), handMade: false, pages: [] }
      : { label, topic: REVISION, aside: "", handMade: false, pages: pagesOf(rest) };
  }

  if (first.length > TOPIC_CHARS) {
    return { label, topic: "", aside: count, handMade: false, pages: pagesOf(sentences) };
  }
  /*
    "It turns the meaning into the past ..." leans on the sentence before it,
    and "Formed from the second person ..." has no subject but the topic. The
    topic is then said again at the top of the explanation, so no page starts
    in the middle of a thought.
  */
  const leans = rest.length > 0 && (LEANS_BACK.test(rest[0]) || NO_SUBJECT.test(rest[0]));
  return {
    label,
    topic: capitalise(first),
    aside: count,
    handMade: false,
    pages: pagesOf(leans ? sentences : rest),
  };
}
