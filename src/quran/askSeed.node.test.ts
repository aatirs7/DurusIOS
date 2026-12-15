import { canonicalQuery as serverCanonical } from "../../server/ask";
import { seedFromBook } from "../../server/app-seed";
import { canonicalQuery, seedAnswer } from "./askSeed";
import SEED from "./askSeed.json";

describe("askSeed", () => {
  it("matches the server's checked book (run npx tsx server/app-seed.ts)", () => {
    expect(SEED).toEqual(seedFromBook());
  });

  it.each([
    "what does the quran say about music",
    "verses about hope",
    "patience in the quran",
    "quran on zakat",
    "is music haram",
    "my mom died",
    "tell me about musa",
    "where in the quran is the story of yusuf",
    "a verse about the stars",
    "is there an ayah about patience",
  ])("canonicalQuery agrees with the server: %s", (q) => {
    expect(canonicalQuery(q)).toBe(serverCanonical(q));
  });

  it("finds an answer by its words or without framing", () => {
    const k = Object.keys(SEED)[0];
    expect(seedAnswer(k)).toBeTruthy();
    expect(seedAnswer(`verses about ${k}`)).toBe(seedAnswer(k));
    expect(seedAnswer("zzzz no such question")).toBeNull();
    expect(seedAnswer("a verse about the stars")).toBeTruthy();
    expect(seedAnswer("a verse about stars")).toBeTruthy();
  });
});
