import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { claimFullScreen, resetFullScreen } from "@/lib/fullScreen";
import { useBarakah } from "@/state/barakah";
import { useExtras } from "@/state/extras";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { useSession } from "@/state/session";
import { useTimeSpent } from "@/state/timeSpent";

import { figuresOf, pagesFor } from "./figures";
import { shareLines, Story } from "./Story";
import { useWrapped, useWrappedOpen, wrappedGate } from "./store";
import { WrappedHost } from "./WrappedHost";

let mockPath = "/home";
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => mockPath }));

jest.mock("react-native-safe-area-context", () => ({ ...jest.requireActual("react-native-safe-area-context"), useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) }));

/* Every word on the page now, as read. */
const words = (node: unknown): string => {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(words).join(" ");
  const n = node as { children?: unknown[]; props?: { accessibilityLabel?: string } } | null;
  return n ? `${n.props?.accessibilityLabel ?? ""} ${words(n.children ?? [])}` : "";
};

it("tells a light year without a zero or a word of blame, to the end", async () => {
  const f = figuresOf({ readLog: {}, spent: {}, passedAt: {}, barakah: [], words: 0, share: 0, began: ["2026-12-28"] });
  const done = jest.fn();
  await render(<Story f={f} onDone={done} onRead={jest.fn()} />);
  const n = pagesFor(f).length;
  for (let k = 0; k < n; k++) {
    const said = words(screen.toJSON());
    expect(said).not.toMatch(/(^|[^\d:,.])0([^\d:]|$)/);
    expect(said).not.toMatch(/missed|only read|streak|out of|less than|haven't|behind/i);
    if (k < n - 1) await act(async () => fireEvent.press(screen.getByLabelText(k === 0 ? "Start" : "Next")));
  }
  expect(screen.getByText("And that was only the first 16 days")).toBeTruthy();
  /* Nothing to put on a picture, so it is not offered. */
  expect(screen.queryByLabelText("Put my reading numbers on the picture")).toBeNull();
  await act(async () => fireEvent.press(screen.getByLabelText("Done")));
  expect(done).toHaveBeenCalled();
});

it("keeps worship off the picture", () => {
  const f = figuresOf({ readLog: {}, spent: { "2026-12-20": { read: 7200, listen: 0, recite: 0 } }, passedAt: {}, barakah: [1, 2, 3, 4].map((d) => ({ day: `2026-12-2${d}`, practiceId: "fajr", value: 1 })), words: 0, share: 0, began: [] });
  expect(pagesFor(f)).toContain("good");
  expect(shareLines(f)).toEqual(["2 hours with the Quran"]);
});

describe("when it comes", () => {
  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date(2027, 0, 3, 9) });
    mockPath = "/home";
    resetFullScreen();
    wrappedGate.live = true;
    await act(async () => {
      for (const s of [usePrefs, useQuranStatus, useTimeSpent, useBarakah, useSession]) (s as unknown as typeof useSession).setState({ _hydrated: true });
      useSession.setState({ onboardedAt: new Date(2026, 11, 20).getTime() });
      useExtras.setState({ gift: null });
      useWrapped.setState({ _hydrated: true, seen: false });
      useWrappedOpen.setState({ open: false });
    });
  });
  afterEach(() => {
    wrappedGate.live = false;
    jest.useRealTimers();
  });
  const go = async () => {
    await render(<WrappedHost />);
    await act(async () => jest.advanceTimersByTime(2000));
    return useWrappedOpen.getState().open;
  };

  it("comes once in January, ahead of the announcements", async () => {
    expect(await go()).toBe(true);
    expect(useWrapped.getState().seen).toBe(true);
    expect(claimFullScreen()).toBe(false);
  });
  it("never comes twice", async () => {
    useWrapped.setState({ seen: true });
    expect(await go()).toBe(false);
  });
  it("does not come while it is switched off", async () => {
    wrappedGate.live = false;
    expect(await go()).toBe(false);
  });
  it("does not come in December", async () => {
    jest.setSystemTime(new Date(2026, 11, 31, 23, 50));
    expect(await go()).toBe(false);
  });
  it("does not come to someone who began in 2027", async () => {
    useSession.setState({ onboardedAt: new Date(2027, 0, 2).getTime() });
    expect(await go()).toBe(false);
  });
  it("waits for a gift's welcome, and for a main tab", async () => {
    useExtras.setState({ gift: { role: "her" } as never, welcomed: false });
    expect(await go()).toBe(false);
    await act(async () => useExtras.setState({ gift: null }));
    mockPath = "/surah/2";
    expect(await go()).toBe(false);
  });
});

it("is switched off in the app until the owner says yes", () => {
  expect(wrappedGate.live).toBe(false);
});
