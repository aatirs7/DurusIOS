import { stopsOf, withStops } from "./stops";
import { ayahForDisplay, globalIndex, quranText } from "./text";

const said = (s: number, a: number) => {
  const g = globalIndex(s, a);
  return withStops(ayahForDisplay(g).split(" "), g);
};

it("puts every sign after its word and changes nothing else", () => {
  let signs = 0;
  quranText().forEach((_, g) => {
    const plain = ayahForDisplay(g).split(" ");
    const marked = withStops(plain, g);
    expect(marked).toHaveLength(plain.length);
    const back = marked.map((w) => w.replace(/(\u00A0[\u06D6-\u06DC])+$/, ""));
    if (back.join(" ") !== plain.join(" ")) throw new Error(`Ayah ${g} changed`);
    signs += marked.join("").split("\u00A0").length - 1;
  });
  expect(signs).toBe(4364);
});

it("knows the signs of well known ayahs", () => {
  /* 2:2: the paired dots, stop at one or the other. */
  expect(said(2, 2).filter((w) => w.endsWith("\u06DB"))).toHaveLength(2);
  /* 36:52: the short pause Hafs makes. */
  expect(stopsOf(globalIndex(36, 52)).join("")).toContain("\u06DC");
  /* 1:7 has none here, and an ayah that opens after its basmala keeps its place. */
  expect(stopsOf(globalIndex(1, 7)).join("")).toBe("");
  expect(stopsOf(globalIndex(97, 4))).toHaveLength(ayahForDisplay(globalIndex(97, 4)).split(" ").length);
});
