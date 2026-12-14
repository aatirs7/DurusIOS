import { canonicalQuery } from "../../server/ask";

describe("canonicalQuery: only pure framing goes", () => {
  it.each([
    ["what does the quran say about music", "music"],
    ["what does islam say about divorce", "divorce"],
    ["verses about hope", "hope"],
    ["ayahs about patience", "patience"],
    ["show me verses about grief", "grief"],
    ["patience in the quran", "patience"],
    ["where does the quran talk about jesus", "jesus"],
    ["quran on zakat", "zakat"],
  ])("%s -> %s", (q, c) => expect(canonicalQuery(q)).toBe(c));

  it.each([
    "i just lost my job",
    "ruling on zakat",
    "is music haram",
    "can a woman lead prayer",
    "my mom died",
    "women in islam",
    "what does the quran say about",
    "is it haram to listen to quran on period",
  ])("keeps %s", (q) => expect(canonicalQuery(q)).toBe(q));
});
