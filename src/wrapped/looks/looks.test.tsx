import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Share } from "react-native";

import WrappedPreview from "@/app/wrapped-preview";
import { useExtras } from "@/state/extras";
import { globalIndex } from "@/quran/text";

import { useLookOpen, useWrapped } from "../store";
import { LookHost, LOOKS } from "./LookHost";
import { lightTale, sampleTale, taleOf, type Raw } from "./tale";
import { Teller } from "./Teller";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }), usePathname: () => "/home", Redirect: ({ href }: { href: string }) => jest.requireActual("react").createElement("Text", null, `to ${href}`) }));
jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) }));

jest.mock("@/settings/kit", () => ({ SettingsPage: ({ children }: { children: unknown }) => children }));

const words = (node: unknown): string => {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(words).join(" ");
  const n = node as { children?: unknown[]; props?: { accessibilityLabel?: string } } | null;
  return n ? `${n.props?.accessibilityLabel ?? ""} ${words(n.children ?? [])}` : "";
};
const none: Raw = { readLog: {}, spent: {}, passedAt: {}, bookmarkAt: {}, reciter: "", words: [], english: {} };

describe.each(Object.entries(LOOKS))("%s", (_, look) => {
  it.each([["light", lightTale], ["full", sampleTale]] as const)("tells a %s year to the end, with no zero, percentage or word of blame", async (kind, tale) => {
    const pages = tale();
    const done = jest.fn();
    await render(<Teller look={look} pages={pages} onDone={done} />);
    for (let k = 0; k < pages.length; k++) {
      const said = words(screen.toJSON());
      expect(said).not.toMatch(/(^|[^\d:,.])0([^\d:]|$)|%/);
      expect(said).not.toMatch(/\b(missed|only|streak|out of|less than|haven't|behind|deeds?)\b/i);
      if (k < pages.length - 1) await act(async () => fireEvent.press(screen.getByLabelText(k === 0 ? "Start" : "Next")));
    }
    expect(screen.getByText("See you in 2027")).toBeTruthy();
    if (kind === "full") expect(pages.map((p) => p.id)).toEqual(expect.arrayContaining(["surah", "time", "heart", "saved"]));
    await act(async () => fireEvent.press(screen.getByLabelText("Done")));
    expect(done).toHaveBeenCalled();
  });
});

describe("the story", () => {
  it("counts a surah by the days it was read on, not by one long sitting", () => {
    const [mulk, baqarah] = [globalIndex(67, 1), globalIndex(2, 1)];
    const p = taleOf({ ...none, readLog: { "2026-12-20": Array.from({ length: 200 }, (_, k) => baqarah + k), "2026-12-21": [mulk], "2026-12-22": [mulk] } }).find((x) => x.id === "surah")!;
    expect(p.title).toBe("You kept coming back to Al-Mulk");
    expect(p.lines).toEqual(["You read it on 2 different days."]);
  });
  it("leaves 2027 out of 2026", () => {
    expect(taleOf({ ...none, spent: { "2027-01-01": { read: 9000, listen: 0, recite: 0 } } }).some((x) => x.id === "time")).toBe(false);
  });
  it("shows the whole of a short surah said from memory, and never an ayah too long for the page", () => {
    const at = new Date(2026, 11, 22, 12).getTime();
    const all = (s: number, n: number) => Object.fromEntries(Array.from({ length: n }, (_, k) => [globalIndex(s, k + 1), at]));
    expect(taleOf({ ...none, passedAt: all(112, 4) }).find((x) => x.id === "heart")!.ayahs).toHaveLength(4);
    expect(taleOf({ ...none, bookmarkAt: { [globalIndex(2, 282)]: at } }).some((x) => x.id === "saved")).toBe(false);
  });
});

describe("who sees them", () => {
  afterEach(async () => {
    await act(async () => {
      useExtras.setState({ gift: null });
      useLookOpen.setState({ look: null, whose: "mine" });
      useWrapped.setState({ wishes: [] });
    });
  });
  it.each([["nobody in particular", null], ["the receiver", { role: "her" }]])("sends %s back to Settings", async (_, gift) => {
    useExtras.setState({ gift: gift as never });
    await render(<WrappedPreview />);
    expect(words(screen.toJSON())).toContain("to /settings/help");
    expect(screen.queryByText("Cut paper")).toBeNull();
  });
  it("lists five for the owner's account, and opens the one tapped", async () => {
    useExtras.setState({ gift: { role: "giver" } as never });
    await render(<WrappedPreview />);
    for (const x of ["Cut paper", "Silk", "Marbled paint", "Colored glass", "Glow"]) expect(screen.getByText(x)).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByText("Silk")));
    expect(useLookOpen.getState()).toEqual({ look: "silk", whose: "mine" });
  });
  it("opens over the app, tells this phone's story, and closes", async () => {
    jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as never);
    await render(<LookHost />);
    await act(async () => useLookOpen.setState({ look: "glow", whose: "mine" }));
    expect(await screen.findByLabelText("Start")).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByLabelText("Close")));
    expect(screen.queryByLabelText("Start")).toBeNull();
  });
});
