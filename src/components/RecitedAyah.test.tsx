import { act, render, screen } from "@testing-library/react-native";

import { StyleSheet } from "react-native";

import { RecitedAyah, VowelNotes, markLine } from "./RecitedAyah";
import type { Mark } from "@/recite/useRecite";
import { HEARD, THEMES } from "@/theme/tokens";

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

  it("draws a word to check in clay with a soft light, never a box", async () => {
    const mark: Mark = { id: "x", kind: "missed", at: { surah: 112, ayah: 1, word: 2 }, confirmed: true };
    await render(<RecitedAyah words={words} style={style} marks={[mark]} />);
    const word = screen.getByText(words[1]);
    const flat = Object.assign({}, ...[word.props.style].flat(3));
    expect(flat.color).toBe(THEMES.light.colors.clay);
    expect(flat.textShadowRadius).toBeGreaterThan(0);
    expect(flat.backgroundColor).toBeUndefined();
  });

  it("lights the word being said with a soft glow, never a box, and moves it softly", async () => {
    const styleOf = (w: string) => Object.assign({}, ...[screen.getByText(w).props.style].flat(3));
    const view = await render(<RecitedAyah words={words} style={style} current={2} />);
    let on = styleOf(words[1]);
    expect(on.color).toBe(HEARD.light);
    expect(on.textShadowRadius).toBeGreaterThan(0);
    expect(on.backgroundColor).toBeUndefined();

    await view.rerender(<RecitedAyah words={words} style={style} current={3} />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    on = styleOf(words[2]);
    expect(on.color).toBe(HEARD.light);
    expect(on.textShadowColor).toMatch(/0\.45\)$/);
    /* The last word has let its glow go. */
    expect(colours()[1]).toBeNull();
  });

  it("under Reduce Motion the glow moves at once", async () => {
    (globalThis as { __reducedMotion?: boolean }).__reducedMotion = true;
    try {
      const view = await render(<RecitedAyah words={words} style={style} current={1} />);
      await view.rerender(<RecitedAyah words={words} style={style} current={2} />);
      const on = Object.assign({}, ...[screen.getByText(words[1]).props.style].flat(3));
      expect(on.textShadowColor).toMatch(/0\.45\)$/);
    } finally {
      (globalThis as { __reducedMotion?: boolean }).__reducedMotion = false;
    }
  });

  it("says marks as hints", () => {
    expect(markLine({ id: "a", kind: "skipped", at: { surah: 67, ayah: 3, word: 1 }, confirmed: true })).toBe("67:3: a passage may have been skipped");
    expect(markLine({ id: "b", kind: "wrong", at: { surah: 67, ayah: 3, word: 5 }, confirmed: true })).toBe("67:3, word 5: check this word");
  });
});

/* On iOS the first letters set the line's height for all of it: a shorter one cut the tops off (a friend's screenshot, 17 Dec). */
it("gives the whole hint line the height its Arabic needs", async () => {
  const mark: Mark = { id: "x", kind: "tajweed", at: { surah: 112, ayah: 1, word: 2 }, confirmed: true, note: "waw, heard as fa" };
  await render(<VowelNotes marks={[mark]} words={words} />);
  const inner = StyleSheet.flatten(screen.getByText(words[1]).props.style);
  const outer = StyleSheet.flatten(screen.getByText(/^Waw, heard as fa/).props.style);
  expect(outer.lineHeight).toBe(inner.lineHeight);
  expect(outer.lineHeight).toBeGreaterThanOrEqual(2 * inner.fontSize);
});
