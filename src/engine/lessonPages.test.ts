import content from "../../assets/content/lessons.json";

import { LESSON_NOTES } from "./lessonNotes";
import { capitalise, firstSentence, LEANS_BACK, lessonPages, PAGE_CHARS, pagesOf, REVISION, sentencesOf } from "./lessonPages";

type Lesson = { id: number; number: number; deck: string; grammarNote: string | null };
type Card = { lessonId: number };

const lessons = (content.lessons as Lesson[]).filter((l) => l.number <= 54);
const cardCount = (l: Lesson) => (content.cards as Card[]).filter((c) => c.lessonId === l.id).length;
const build = (number: number) => {
  const l = lessons.find((x) => x.number === number)!;
  return lessonPages({ number, grammarNote: l.grammarNote, cards: cardCount(l), highest: 54 });
};
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("sentencesOf", () => {
  it("splits on a full stop before a capital or an Arabic word", () => {
    expect(sentencesOf("That is the rule. البيت is the example. Then more.")).toEqual([
      "That is the rule.",
      "البيت is the example.",
      "Then more.",
    ]);
  });

  it("does not split at an ellipsis, even before an Arabic word", () => {
    const note = "The dual ends in -aini. أَحَدُهُمَا ... وَالآخَرُ means one of them ... and the other.";
    expect(sentencesOf(note)).toEqual([
      "The dual ends in -aini.",
      "أَحَدُهُمَا ... وَالآخَرُ means one of them ... and the other.",
    ]);
  });

  it("does not split inside brackets", () => {
    expect(sentencesOf("It is dropped (see above. Also below) in the plural. Next.")).toEqual([
      "It is dropped (see above. Also below) in the plural.",
      "Next.",
    ]);
  });

  it("does not split after an abbreviation or in a decimal", () => {
    expect(sentencesOf("Some names, e.g. Ahmad, take no tanwin. It grows by 1.3 each time.")).toEqual([
      "Some names, e.g. Ahmad, take no tanwin.",
      "It grows by 1.3 each time.",
    ]);
    expect(sentencesOf("This means, i.e. The same thing, nothing new.")).toHaveLength(1);
  });

  it("keeps a closing quote with its sentence", () => {
    expect(sentencesOf('It says "I want to go". لَامُ comes next. He said "go." Then left.')).toEqual([
      'It says "I want to go".',
      "لَامُ comes next.",
      'He said "go."',
      "Then left.",
    ]);
  });

  it("an unclosed bracket does not swallow the note", () => {
    expect(sentencesOf("One (two. Three.")).toEqual(["One (two.", "Three."]);
  });

  it("returns nothing for an empty note", () => {
    expect(sentencesOf("  ")).toEqual([]);
  });
});

describe("firstSentence", () => {
  it("reads the topic off a note that starts with Arabic", () => {
    expect(firstSentence("إِنَّ and its sisters. Arabic has two sentence types, nominal (x. y) and verbal.")).toBe(
      "إِنَّ and its sisters.",
    );
  });

  it("reads past commas, brackets and Arabic inside the sentence", () => {
    expect(firstSentence("the ajwaf (hollow) verbs, whose second radical is و or ي, as in قَالَ يَقُولُ. In the madi it drops.")).toBe(
      "the ajwaf (hollow) verbs, whose second radical is و or ي, as in قَالَ يَقُولُ.",
    );
  });

  it("is the whole note when there is one sentence, and empty for no note", () => {
    expect(firstSentence("تِلْكَ, feminine of ذٰلِكَ.")).toBe("تِلْكَ, feminine of ذٰلِكَ.");
    expect(firstSentence("")).toBe("");
  });
});

describe("capitalise", () => {
  it("capitalises a small Latin first letter", () => {
    expect(capitalise("the comparative and superlative.")).toBe("The comparative and superlative.");
    expect(capitalise("idafah.")).toBe("Idafah.");
  });

  it("leaves Arabic, capitals, quotes and numbers as they are", () => {
    expect(capitalise("إِنَّ and its sisters.")).toBe("إِنَّ and its sisters.");
    expect(capitalise("The verb.")).toBe("The verb.");
    expect(capitalise('"this" is near.')).toBe('"this" is near.');
    expect(capitalise("3 to 10.")).toBe("3 to 10.");
    expect(capitalise("")).toBe("");
  });
});

describe("pagesOf", () => {
  it("breaks only at sentence ends and loses nothing", () => {
    const s = sentencesOf(lessons.find((l) => l.number === 24)!.grammarNote!);
    const pages = pagesOf(s);
    expect(pages.length).toBeGreaterThan(1);
    expect(pages.join(" ")).toBe(s.join(" "));
    for (const p of pages) expect(/[.?!"”)]$/.test(p)).toBe(true);
  });

  it("fills a page to the budget and no further", () => {
    const s = ["A".repeat(100) + ".", "B".repeat(100) + ".", "C".repeat(100) + ".", "D".repeat(100) + "."];
    expect(pagesOf(s, 210)).toHaveLength(2);
  });

  it("gives a sentence longer than the budget a page of its own", () => {
    const long = "L".repeat(400) + ".";
    const other = "S".repeat(120) + ".";
    expect(pagesOf([other, long, other], 300)).toEqual([other, long, other]);
  });

  it("folds a short leftover into the page beside it", () => {
    const full = "F".repeat(280) + ".";
    expect(pagesOf([full, "Short one."], 300)).toEqual([`${full} Short one.`]);
    expect(pagesOf(["Short one.", full], 300)).toEqual([`Short one. ${full}`]);
  });

  it("starts every page on a capital when it starts on a Latin letter", () => {
    expect(pagesOf(["the adjective follows."])).toEqual(["The adjective follows."]);
  });

  it("returns no pages for no sentences", () => {
    expect(pagesOf([])).toEqual([]);
  });
});

describe("lessonPages", () => {
  it("Book 2, Lesson 1 opens on its book, its topic and its word count", () => {
    const p = build(24);
    expect(p.label).toBe("Book 2, Lesson 1");
    expect(p.topic).toBe("إِنَّ and its sisters.");
    expect(p.aside).toBe("41 new words.");
    expect(p.handMade).toBe(false);
    expect(p.pages[0].startsWith("Arabic has two sentence types, nominal (")).toBe(true);
  });

  it("a Book 2 topic that starts small is capitalised", () => {
    expect(build(26).topic).toBe("The comparative and superlative, أَفْعَلُ التَّفْضِيلِ.");
    expect(build(27).topic).toBe("The verb in the madi, past tense.");
  });

  it("the revision lessons say so once, with what they go over, on one page", () => {
    for (const n of [31, 36, 45]) {
      const p = build(n);
      expect(p.topic).toBe(REVISION);
      expect(p.aside.startsWith("It ")).toBe(true);
      expect(p.aside.toLowerCase()).not.toContain("no new words");
      expect(p.pages).toEqual([]);
    }
    expect(build(31).label).toBe("Book 2, Lesson 8");
    expect(build(31).aside).toBe("It goes over the madi with every pronoun except the dual, which comes in Lesson 30.");
  });

  it("Book 1 keeps its hand-made summary and the whole of the book's note", () => {
    for (const l of lessons.filter((x) => x.number <= 23)) {
      const p = build(l.number);
      expect(p.handMade).toBe(true);
      expect(p.topic).toBe(LESSON_NOTES[l.number].summary);
      expect(p.aside).toBe(`${cardCount(l)} new words.`);
      expect(p.pages.join(" ")).toBe(capitalise(sentencesOf(l.grammarNote!).join(" ")));
    }
    expect(build(1).label).toBe("Book 1, Lesson 1");
    expect(build(5).pages[0].startsWith("Idafah. The mudaf")).toBe(true);
  });

  it("names the lesson without a book while one book is all there is", () => {
    expect(lessonPages({ number: 3, grammarNote: "x.", cards: 2, highest: 23 }).label).toBe("Lesson 3");
  });

  it("drops nothing of a Book 2 note: the topic and the pages are the note", () => {
    for (const l of lessons.filter((x) => x.number >= 24 && cardCount(x) > 0)) {
      const p = build(l.number);
      const whole = capitalise(sentencesOf(l.grammarNote!).join(" "));
      const told = p.pages.join(" ");
      expect(told === whole || [p.topic, told].join(" ") === whole).toBe(true);
    }
  });

  it("says the topic again when the next sentence leans on it", () => {
    const p = build(44);
    expect(p.topic).toBe("لَمْ is a negative particle used with the mudari.");
    expect(p.pages[0].startsWith("لَمْ is a negative particle used with the mudari. It turns the meaning into the past")).toBe(true);
    expect(build(37).pages[0].startsWith("The amr, the imperative. Formed from the second person mudari")).toBe(true);
    expect(build(46).pages[0].startsWith("The declension of the sound masculine plural. Nominative -una")).toBe(true);
    /* And not otherwise. */
    expect(build(24).pages[0].startsWith("Arabic has two sentence types")).toBe(true);
    for (const l of lessons.filter((x) => x.number >= 24)) {
      for (const page of build(l.number).pages) expect(LEANS_BACK.test(page)).toBe(false);
    }
  });

  it("keeps a sentence that leans on the last one on the same page", () => {
    const a = "A".repeat(250) + ".";
    expect(pagesOf([a, "These two are the same thing said twice over, and belong together.", "B".repeat(200) + "."], 300)).toHaveLength(2);
    expect(pagesOf([a, "These two are the same."], 300)).toHaveLength(1);
    expect(build(53).pages.some((x) => x.includes("(يَذْهَبَا, تَذْهَبَا). These two forms"))).toBe(true);
  });

  it("a first sentence too long for a heading stays in the pages", () => {
    const long = `the ${"very ".repeat(40)}long rule. Then more of it follows here, for a while, to fill a page out.`;
    const p = lessonPages({ number: 30, grammarNote: long, cards: 3 });
    expect(p.topic).toBe("");
    expect(p.pages.join(" ")).toBe(capitalise(long));
  });

  it("a lesson with no note and no cards still has a first page", () => {
    expect(lessonPages({ number: 40, grammarNote: null, cards: 0 })).toEqual({
      label: "Book 2, Lesson 17",
      topic: "",
      aside: REVISION,
      handMade: false,
      pages: [],
    });
    expect(lessonPages({ number: 4, grammarNote: "", cards: 1, highest: 23 }).aside).toBe("1 new word.");
  });

  it("all 54 bundled lessons build, with no empty, one-word or overgrown page", () => {
    expect(lessons).toHaveLength(54);
    for (const l of lessons) {
      const p = build(l.number);
      expect(p.label).toMatch(/^Book [12], Lesson \d+$/);
      expect(words(p.topic)).toBeGreaterThan(1);
      expect(p.topic.length).toBeLessThanOrEqual(170);
      expect(/^[a-z]/.test(p.topic)).toBe(false);
      expect(words(p.aside)).toBeGreaterThan(1);
      for (const page of p.pages) {
        expect(words(page)).toBeGreaterThan(3);
        expect(/^[a-z]/.test(page)).toBe(false);
        expect(/[.?!"”)]$/.test(page)).toBe(true);
        /* Whole sentences: a page ends where a sentence does. */
        expect(sentencesOf(page).join(" ")).toBe(page);
        expect(page.length).toBeLessThanOrEqual(PAGE_CHARS * 1.5);
      }
    }
  });
});
