import { act, fireEvent, render, screen } from "@testing-library/react-native";

import WrappedPreview from "@/app/wrapped-preview";
import { WORDS } from "@/data/wordsContent";
import { globalIndex } from "@/quran/text";
import { useExtras } from "@/state/extras";

import { figuresOf } from "../figures";
import { lightMine, mineOf, plainWords, sampleMine, type Mine, type Raw } from "../mine";
import { useWrapped, useWrappedOpen } from "../store";
import { WrappedHost } from "../WrappedHost";
import { behind, Doors } from "./Doors";
import { Guess, questions } from "./Guess";
import { kindOf, KindOfReader, stepsOf } from "./Kind";
import { placesOf, Road } from "./Road";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }), usePathname: () => "/home", Redirect: ({ href }: { href: string }) => jest.requireActual("react").createElement(jest.requireActual("react-native").Text, null, `to ${href}`) }));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) }));
jest.mock("@/settings/kit", () => ({ SettingsPage: ({ children }: { children: unknown }) => children }));

const words = (node: unknown): string => {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(words).join(" ");
  const n = node as { children?: unknown[]; props?: { accessibilityLabel?: string } } | null;
  return n ? `${n.props?.accessibilityLabel ?? ""} ${words(n.children ?? [])}` : "";
};
/* No zero, no percentage, no word of blame, and no counting of good deeds. */
const clean = () => {
  const said = words(screen.toJSON());
  expect(said).not.toMatch(/(^|[^\d:,.])0([^\d:]|$)|%/);
  expect(said).not.toMatch(/\b(missed|only read|streak|out of|less than|haven't|fell behind|deeds?|wrong(?! one))\b/i);
  return said;
};
const press = (label: string) => act(async () => void fireEvent.press(screen.getByLabelText(label)));
const tap = (label: string) => act(async () => void fireEvent(screen.getByLabelText(label), "accessibilityTap"));
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
const p = () => ({ onDone: jest.fn(), onRead: jest.fn() });

const glosses = WORDS.lemmas.map((l) => l.gloss?.text ?? "");
const fillIn = (on: boolean) => WORDS.lemmas.forEach((l, i) => l.gloss && (l.gloss.text = on ? `meaning ${"abcdefghij"[i % 10]}${"abcdefghij"[Math.floor(i / 10) % 10]}${"abcdefghij"[Math.floor(i / 100)]}` : glosses[i]));

beforeEach(() => {
  jest.useFakeTimers();
  useWrapped.setState({ wishes: [] });
});
afterEach(() => {
  jest.useRealTimers();
  fillIn(false);
});

describe.each([["light", lightMine], ["full", sampleMine]] as const)("a %s year", (kind, year) => {
  it("is guessed to the end", async () => {
    const q = p();
    await render(<Guess m={year()} {...q} />);
    for (let k = 0; k < 12 && !screen.queryByLabelText("Done"); k++) {
      clean();
      if (screen.queryByLabelText("That’s my guess")) {
        await press("That’s my guess");
        await wait(1500);
      } else if (!screen.queryByLabelText("Next") && !screen.queryByLabelText("Start")) {
        const ask = questions(year())[k];
        if (ask.kind === "pick") await press(ask.options[0].label);
        await wait(700);
      }
      clean();
      await press(k === 0 ? "Start" : "Next");
      await wait(300);
    }
    expect(clean()).toContain("And that was only the first 16 days");
    await press("Done");
    expect(q.onDone).toHaveBeenCalled();
  });

  it("is walked to the end of the road", async () => {
    const q = p();
    await render(<Road m={year()} {...q} />);
    await press("Start walking");
    for (let k = 0; k < 10 && !screen.queryByLabelText("Done"); k++) {
      clean();
      await press("Walk on");
    }
    expect(clean()).toContain("The road goes on");
    await press("Done");
    expect(q.onDone).toHaveBeenCalled();
  });

  it("says what kind of reader it was", async () => {
    const m = year();
    const q = p();
    await render(<KindOfReader m={m} {...q} />);
    await press("Start");
    for (const s of stepsOf(m)) {
      clean();
      await tap(s.drops[0].label);
      await wait(500);
      await press("Next");
    }
    await tap("Hold to see");
    const said = clean();
    expect(said).toContain("The Keeper");
    /* A quiet year is never told it did what it only wished for. */
    expect(said).toContain(kind === "light" ? "You want to carry it with you, by heart." : "You learn it by heart");
    await wait(800);
    await press("Next");
    clean();
    await press("Done");
    expect(q.onDone).toHaveBeenCalled();
  });

  it("has something behind every door", async () => {
    const q = p();
    const m = year();
    expect(behind(m.days)).toHaveLength(16);
    await render(<Doors m={m} {...q} />);
    await press("December 16, open the door");
    await wait(1000);
    for (let k = 0; k < 16; k++) {
      clean();
      if (!screen.queryByLabelText("Next door")) break;
      await press("Next door");
    }
    expect(screen.queryByLabelText("Next door")).toBeNull();
    await press("Back to the doors");
    await wait(1000);
    await tap("Hold to open 2027");
    await wait(1300);
    expect(clean()).toContain("And that was only the first 16 days");
    await press("Done");
    expect(q.onDone).toHaveBeenCalled();
  });
});

describe("what each one tells", () => {
  const none: Raw = { readLog: {}, spent: {}, passedAt: {}, bookmarkAt: {}, reciter: "Someone", words: [] };
  const from = (r: Partial<Raw>): Mine => {
    const raw = { ...none, ...r };
    return mineOf(figuresOf({ ...raw, barakah: [], words: 0, share: 0, began: [] }), raw);
  };
  it("leaves 2027 out of 2026", () => {
    const m = from({ readLog: { "2027-01-01": [0, 1] }, spent: { "2027-01-01": { read: 9000, listen: 0, recite: 0 } }, passedAt: { 5: new Date(2027, 0, 1, 12).getTime() } });
    expect(m.stops).toEqual([]);
    expect(m.mix.read).toBe(0);
  });
  it("walks past at most six surahs, in the mushaf's order, the one most returned to among them", () => {
    const day = (d: number) => `2026-12-${d}`;
    const log = Object.fromEntries([17, 18, 19, 20, 21, 22, 23, 24].map((d, k) => [day(d), [globalIndex(100 + k, 1), globalIndex(67, 1)]]));
    const at = placesOf(from({ readLog: log }));
    expect(at).toHaveLength(8);
    const s = at.slice(1, -1).map((x) => x.surah);
    expect(s).toEqual([...s].sort((a, b) => a - b));
    expect(at.find((x) => x.surah === 67)?.line).toBe("You kept coming back here, on 8 different days.");
  });
  it("calls someone by what they did, and by what they chose when there is nothing to go on", () => {
    const listened = from({ spent: { "2026-12-20": { read: 60, listen: 4000, recite: 0 } } });
    expect(kindOf(listened, stepsOf(listened), [0, 0, 1, 0])).toBe("listener");
    const light = lightMine();
    expect(kindOf(light, stepsOf(light), [1, 0, 1, 2])).toBe("finder");
  });
  it("asks about a surah's name while a phone has no word meanings, and about a word once it has", () => {
    const picks = (m: Mine) => questions(m).flatMap((q) => (q.kind === "pick" ? [q.ask] : []));
    expect(plainWords(5)).toEqual([]);
    expect(picks(lightMine())).toContain("Which surah’s name means the cave?");
    fillIn(true);
    expect(picks(lightMine())).toContain("You’ll meet this one again and again. What does it mean?");
  });
  it("marks the right answer right, wherever it stands", () => {
    fillIn(true);
    for (const m of [lightMine(), sampleMine()])
      for (const q of questions(m)) {
        if (q.kind !== "pick") continue;
        expect(new Set(q.options.map((o) => o.label)).size).toBe(4);
        const right = q.options[q.right].label;
        if (/shortest/.test(q.ask)) expect(right).toBe("Al-Kawthar");
        if (/bee/.test(q.ask)) expect(right).toBe("An-Nahl");
        if (/come back/.test(q.ask)) expect(right).toBe("Al-Mulk");
      }
  });
});

describe("who sees them", () => {
  afterEach(() => act(async () => {
    useExtras.setState({ gift: null });
    useWrappedOpen.setState({ open: false, style: undefined, whose: undefined });
  }));
  it.each([["nobody in particular", null], ["the receiver", { role: "her" }]])("sends %s back to Settings", async (_, gift) => {
    useExtras.setState({ gift: gift as never });
    await render(<WrappedPreview />);
    expect(words(screen.toJSON())).toContain("to /settings/help");
    expect(screen.queryByText("The road")).toBeNull();
  });
  it("lists them for the owner's account and opens the one tapped", async () => {
    useExtras.setState({ gift: { role: "giver" } as never });
    await render(<WrappedPreview />);
    for (const x of ["The garden", "Guess first", "The road", "What kind of reader are you?", "Sixteen doors", "Tiles", "Night town", "Water"]) expect(screen.getByText(x)).toBeTruthy();
    await act(async () => void fireEvent.press(screen.getByText("Sixteen doors")));
    expect(useWrappedOpen.getState()).toMatchObject({ open: true, style: "doors", whose: "mine" });
  });
  it("opens over the app on this phone's own year, and a surah in it opens the reader", async () => {
    await act(async () => useWrappedOpen.setState({ open: true, style: "road", whose: "light" }));
    await render(<WrappedHost />);
    await press("Start walking");
    for (let k = 0; k < 6; k++) await press("Walk on");
    await press("Al-Mulk");
    expect(mockPush).toHaveBeenCalledWith("/surah/67?ayah=1");
    expect(useWrappedOpen.getState().open).toBe(false);
  });
});
