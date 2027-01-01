import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";

import { claimFullScreen, resetFullScreen } from "@/lib/fullScreen";
import { useBarakah } from "@/state/barakah";
import { useExtras } from "@/state/extras";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { useSession } from "@/state/session";
import { useTimeSpent } from "@/state/timeSpent";

import { globalIndex } from "@/quran/text";

import { figuresOf, pagesFor, timeWords } from "./figures";
import { pictureLines } from "./kit";
import { mostMet, sampleMine } from "./mine";
import { stemsOf } from "./bouquet";
import { shareLines, Story } from "./Story";
import { SURAH_NOTES } from "./surahNotes";
import { useWrapped, useWrappedOpen, wrappedGate } from "./store";
import { Tiles } from "./Tiles";
import { TownStory } from "./Town";
import { Water } from "./Water";
import { RecapPill, useRecap } from "./RecapPill";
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

it("tells a full year to the end: the time grown by holding, the surah with its note, the words met most", async () => {
  jest.useFakeTimers();
  const done = jest.fn();
  const f = sampleMine().f;
  await render(<Story f={f} onDone={done} onRead={jest.fn()} />);
  const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
  const clean = () => {
    const said = words(screen.toJSON());
    expect(said).not.toMatch(/(^|[^\d:,.])0([^\d:]|$)|%/);
    expect(said).not.toMatch(/missed|only read|streak|out of|less than|haven't|deeds? you/i);
    return said;
  };
  const all: string[] = [];
  const n = pagesFor(f).length;
  for (let k = 0; k < n; k++) {
    clean();
    const hold = screen.queryByLabelText("Hold to grow it");
    if (hold) {
      /* No way past it before it is grown. */
      expect(screen.queryByLabelText("Next")).toBeNull();
      await act(async () => void fireEvent(hold, "pressIn"));
      await wait(700);
      await act(async () => void fireEvent(hold, "pressOut"));
      expect(clean()).toContain("Keep holding");
      expect(words(screen.toJSON())).toMatch(/seconds/);
      await act(async () => void fireEvent(hold, "pressIn"));
      await wait(6000);
      expect(words(screen.toJSON())).toContain(`${timeWords(f.minutes).n} ${timeWords(f.minutes).unit}`);
    }
    await wait(5000);
    all.push(clean());
    if (k < n - 1) await act(async () => fireEvent.press(screen.getByLabelText(k === 0 ? "Start" : "Next")));
  }
  const said = all.join(" ");
  expect(said).toContain("with the Quran: reading, listening and reciting.");
  expect(said).toContain(SURAH_NOTES[67]);
  expect(said).toContain("You were in it on 4 different days.");
  expect(said).toContain("The ten words you saw the most");
  expect(said).toContain(`${f.byHeart} ayahs by heart`);
  /* The bouquet: one flower for each place, each remembering its page. */
  expect(said).toContain("Thank you from Durus!");
  for (const x of stemsOf(f, pagesFor(f), null, [])) {
    await act(async () => fireEvent.press(screen.getByLabelText(x.says)));
    expect(screen.getByText(x.says)).toBeTruthy();
  }
  await act(async () => fireEvent.press(screen.getByLabelText("Done")));
  expect(done).toHaveBeenCalled();
  jest.useRealTimers();
});

it("gives each page a place of its own, and each flower its ayah", async () => {
  await act(async () => useWrapped.setState({ flower: null }));
  const f = sampleMine().f;
  await render(<Story f={f} onDone={jest.fn()} onRead={jest.fn()} />);
  const pages = pagesFor(f);
  for (let k = 0; k < pages.indexOf("flower"); k++) {
    if (k > 0) expect(screen.getByTestId(`place-${pages[k]}`, { includeHiddenElements: true })).toBeTruthy();
    if (pages[k] === "time") await act(async () => void fireEvent(screen.getByLabelText("Hold to grow it"), "accessibilityTap"));
    await act(async () => fireEvent.press(screen.getByLabelText(k === 0 ? "Start" : "Next")));
  }
  for (const [name, at] of [["Hope", "39:53"], ["Patience", "2:153"], ["Gratitude", "2:152"], ["Peace", "13:28"]]) {
    await act(async () => fireEvent.press(screen.getByLabelText(name)));
    expect(words(screen.toJSON())).toContain(at);
    await act(async () => fireEvent.press(screen.getByText("Pick another")));
  }
  expect(useWrapped.getState().flower).toBeNull();
});

it("ties as full a bouquet for a quiet year, with nothing in it they did not do", () => {
  const f = light();
  const stems = stemsOf(f, pagesFor(f), "hope", ["Reading"]);
  expect(stems.map((x) => x.page)).toEqual(["days", "early", "time", "ayahs", "words", "heart", "flower", "wish"]);
  const said = stems.map((x) => x.says).join(" ");
  expect(said).not.toMatch(/(^|[^\d:,.])0([^\d:]|$)|ayahs? read|by heart|hours|minutes|came back/);
});

describe("the words met most", () => {
  const seenIn = (days: number, s: number, n: number) => Object.fromEntries(Array.from({ length: n }, (_, k) => [globalIndex(s, k + 1), days]));
  it("counts them in the ayahs read, once for each day, without the small ones", () => {
    const met = mostMet(seenIn(2, 55, 78));
    expect(met).toHaveLength(10);
    const fav = met.find((x) => x.arabic === "ءَالَآءِ") ?? met.find((x) => x.times === 62);
    expect(fav?.times).toBe(62);
    expect(met.map((x) => x.times)).toEqual(met.map((x) => x.times).sort((a, b) => b - a));
  });
  it("says nothing of ten for someone who has not met ten", () => {
    expect(mostMet({})).toEqual([]);
    expect(mostMet(seenIn(5, 112, 4))).toEqual([]);
  });
});

const light = () => figuresOf({ readLog: {}, spent: {}, passedAt: {}, barakah: [], words: 0, share: 0, began: ["2026-12-28"] });
const busy = () => figuresOf({ readLog: { "2026-12-20": Array.from({ length: 640 }, (_, k) => k) }, spent: { "2026-12-20": { read: 7200, listen: 0, recite: 0 } }, passedAt: Object.fromEntries(Array.from({ length: 36 }, (_, k) => [6100 + k, Date.parse("2026-12-25")])), barakah: [1, 2, 3, 4].map((d) => ({ day: `2026-12-2${d}`, practiceId: "fajr", value: 1 })), words: 120, share: 0.38, began: ["2026-12-18"] });

/* The other versions keep the same promises, whatever each asks for before it goes on. */
describe.each([["tiles", Tiles], ["town", TownStory], ["water", Water]] as const)("the %s version", (_, Telling) => {
  it.each([["light", light], ["full", busy]] as const)("tells a %s year to the end, without a zero or a word of blame", async (kind, year) => {
    const f = year();
    const done = jest.fn();
    await render(<Telling f={f} onDone={done} onRead={jest.fn()} />);
    const clean = () => {
      const said = words(screen.toJSON());
      expect(said).not.toMatch(/(^|[^\d:,.])0([^\d:]|$)/);
      expect(said).not.toMatch(/missed|only read|streak|out of|less than|haven't|behind/i);
    };
    /* Each may leave out a page of its own accord, so it is read until it offers Done. */
    for (let k = 0; k < 14; k++) {
      clean();
      const light = screen.queryByLabelText("Light it all up");
      if (light) await act(async () => fireEvent.press(light));
      const pour = screen.queryByLabelText("Hold to pour");
      if (pour) await act(async () => fireEvent(pour, "accessibilityTap"));
      clean();
      if (screen.queryByLabelText("Done")) break;
      await act(async () => fireEvent.press(screen.getByLabelText(k === 0 ? "Start" : "Next")));
    }
    expect(words(screen.toJSON())).toContain("And that was only the first 16 days");
    expect(!!screen.queryByLabelText("Put my reading numbers on the picture")).toBe(kind === "full");
    await act(async () => fireEvent.press(screen.getByLabelText("Done")));
    expect(done).toHaveBeenCalled();
  });
});

it("never counts good deeds (owner, 31 Dec), and keeps worship off the other versions' picture", () => {
  expect(pagesFor(busy())).not.toContain("good");
  expect(pictureLines(busy()).join(" ")).not.toMatch(/good|deed|prayer|adhkar/i);
});

it("opens the version that was picked in the preview", async () => {
  await act(async () => useWrappedOpen.setState({ open: true, style: "water", whose: "light" }));
  await render(<WrappedHost />);
  expect(screen.getByText("Drop by drop")).toBeTruthy();
  await act(async () => useWrappedOpen.setState({ open: false, style: undefined, whose: undefined }));
});

it("keeps worship off the picture", () => {
  const f = figuresOf({ readLog: {}, spent: { "2026-12-20": { read: 7200, listen: 0, recite: 0 } }, passedAt: {}, barakah: [1, 2, 3, 4].map((d) => ({ day: `2026-12-2${d}`, practiceId: "fajr", value: 1 })), words: 0, share: 0, began: [] });
  expect(pagesFor(f)).not.toContain("good");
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
    wrappedGate.live = true;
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

it("is out for everyone (owner, 1 Jan)", () => {
  expect(wrappedGate.live).toBe(true);
});

describe("the way back in, under today's ayah", () => {
  const began = (at: number | null) =>
    act(async () => {
      for (const s of [usePrefs, useTimeSpent, useBarakah, useSession]) (s as unknown as typeof useSession).setState({ _hydrated: true });
      useSession.setState({ onboardedAt: at });
      usePrefs.setState({ readLog: {} });
      useTimeSpent.setState({ days: {}, since: null });
      useBarakah.setState({ since: null });
      useWrapped.setState({ seen: false });
      useWrappedOpen.setState({ open: false });
    });
  const there = async (now: Date) => (await renderHook(() => useRecap(now))).result.current;
  const DEC = new Date(2026, 11, 20).getTime();

  it("is there all January for someone who began in 2026, and for nobody else", async () => {
    await began(DEC);
    expect(await there(new Date(2027, 0, 1))).toBe(true);
    expect(await there(new Date(2027, 0, 31, 23))).toBe(true);
    expect(await there(new Date(2027, 1, 1))).toBe(false);
    expect(await there(new Date(2026, 11, 31, 23))).toBe(false);
    await began(new Date(2027, 0, 1, 0, 5).getTime());
    expect(await there(new Date(2027, 0, 2))).toBe(false);
    await began(null);
    await act(async () => usePrefs.setState({ readLog: { "2026-12-30": [5] } }));
    expect(await there(new Date(2027, 0, 2))).toBe(true);
  });

  it("opens their own recap, as often as they like, and then it does not come by itself", async () => {
    await began(DEC);
    await render(<RecapPill on />);
    for (let k = 0; k < 2; k++) {
      await act(async () => fireEvent.press(screen.getByLabelText("Watch your 2026 recap")));
      expect(useWrappedOpen.getState()).toMatchObject({ open: true, whose: "mine" });
      await act(async () => useWrappedOpen.setState({ open: false }));
    }
    expect(useWrapped.getState().seen).toBe(true);
  });
});
