import { render, screen } from "@testing-library/react-native";

import { RecitedAyah, markLine } from "./RecitedAyah";
import type { Mark } from "@/recite/useRecite";

const words = ["قُلْ", "هُوَ", "ٱللَّهُ", "أَحَدٌ"];
const style = { fontSize: 20 };

/* The colour each word is drawn in: null for a plain word (inherits the ayah's). */
function colours(): (string | null)[] {
  type Node = { type: string; props: { style?: unknown }; children: (Node | string)[] | null };
  const root = screen.toJSON() as unknown as Node;
  const out: (string | null)[] = [];
  for (const c of root.children ?? []) {
    if (typeof c === "string") {
      if (c.trim()) out.push(null);
      continue;
    }
    const flat = [c.props.style].flat(3).reduce<Record<string, unknown>>((acc, x) => ({ ...acc, ...((x as object) ?? {}) }), {});
    out.push((flat.color as string) ?? null);
  }
  return out;
}

describe("RecitedAyah", () => {
  it("hides words not yet said completely, keeping their place", async () => {
    await render(<RecitedAyah words={words} style={style} hide heard={2} current={2} />);
    const c = colours();
    expect(c[2]).toBe("transparent");
    expect(c[3]).toBe("transparent");
    /* Still laid out: the words are there, only clear. */
    expect(screen.getByText(words[3])).toBeTruthy();
    expect(c[0]).toBeNull();
    expect(c[1]).not.toBe("transparent");
  });

  it("shows a marked word even when hidden", async () => {
    const mark: Mark = { id: "x", kind: "wrong", at: { surah: 112, ayah: 1, word: 4 }, confirmed: true };
    await render(<RecitedAyah words={words} style={style} hide heard={1} marks={[mark]} />);
    const c = colours();
    expect(c[3]).not.toBe("transparent");
    expect(c[3]).not.toBeNull();
  });

  it("says marks as hints", () => {
    expect(markLine({ id: "a", kind: "skipped", at: { surah: 67, ayah: 3, word: 1 }, confirmed: true })).toBe("67:3: a passage may have been skipped");
    expect(markLine({ id: "b", kind: "wrong", at: { surah: 67, ayah: 3, word: 5 }, confirmed: true })).toBe("67:3, word 5: check this word");
  });
});
