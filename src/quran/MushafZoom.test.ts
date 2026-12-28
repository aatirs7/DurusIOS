import fixture from "./__fixtures__/mushaf-pages.json";
import { ZOOM, blocksOf, zoomTo } from "./MushafZoom";
import { mushafRows } from "./mushafPage";

it("runs a page's lines on without losing, adding or reordering a word", () => {
  for (const [page, lines] of Object.entries(fixture as Record<string, string[]>)) {
    const rows = mushafRows(Number(page), lines);
    expect(rows.length).toBeGreaterThan(0);
    const printed = rows.flatMap((r) => (r.kind === "line" ? r.words : []));
    const blocks = blocksOf(rows);
    expect(blocks.flatMap((b) => (b.kind === "text" ? b.words : []))).toEqual(printed);
    /* Titles and basmalas keep their place; no two paragraphs touch. */
    expect(blocks.filter((b) => b.kind !== "text").map((b) => b.kind)).toEqual(rows.filter((r) => r.kind === "title" || r.kind === "basmala").map((r) => r.kind));
    blocks.forEach((b, i) => expect(b.kind === "text" && blocks[i + 1]?.kind === "text").toBe(false));
  }
});

it("keeps the size between the print's own and the largest", () => {
  expect(zoomTo(0.2)).toBe(ZOOM.least);
  expect(zoomTo(9)).toBe(ZOOM.most);
  expect(zoomTo(2)).toBe(2);
});
