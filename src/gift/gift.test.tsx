import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ayahToShow, duaFor, knownGift, nextChoice, useExtras, type Gift } from "@/state/extras";
import { useThemeChoice } from "@/state/theme";

import { approach, castleFront, mist, post, views } from "./art/castle";
import { leafOf, plan, surround } from "./art/door";
import { avenue, border, canopy, grove, heavens, lawn, loose, skyline, spray, vista, wing } from "./art/garden";
import { pace } from "./art/walk";
import { GiftHost, GiftLinks } from "./GiftHost";
import { NameBehind } from "./NameBehind";
import { SendAyah } from "./SendAyah";
import { useGiftShow } from "./show";
import { frames } from "./Windows";

/* The welcome's long walks take over four of jest's five seconds on a quiet computer. */
jest.setTimeout(20_000);

jest.mock("expo-router", () => ({ usePathname: () => "/home" }));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const gift: Gift = {
  role: "her",
  name: "Noor",
  note: { eyebrow: "From the author", title: "To Princess Noor", body: ["One.", "Two."], sign: "A" },
  duas: [{ text: "First" }, { text: "Second", ayah: "25:74" }],
};

beforeEach(() => {
  useExtras.setState({ looks: [], gift: null, welcomed: false, duaSeen: null, choseAt: null, _hydrated: true });
  useGiftShow.setState({ show: null });
  useThemeChoice.setState({ choice: "system", privateLook: null });
});

it("is nothing at all for an account without the gift", async () => {
  await render(
    <>
      <GiftHost />
      <GiftLinks />
    </>,
  );
  expect(screen.queryByTestId("gift-welcome")).toBeNull();
  expect(screen.queryByTestId("gift-links")).toBeNull();
});

/* How many times Next was there before Continue. Then, with more than one look, she picks the one to start on. */
const everyTheme = async (start = "Rose garden") => {
  let n = 0;
  while (screen.queryByLabelText("Next")) {
    expect(screen.queryByLabelText("Continue")).toBeNull();
    await act(async () => fireEvent.press(screen.getByLabelText("Next")));
    n += 1;
  }
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  if (useExtras.getState().looks.length > 1) {
    expect(screen.getByTestId("gift-pick")).toBeTruthy();
    /* Nothing is chosen for her, and there is no going on without a choice. */
    expect(screen.queryByLabelText("Start with this one")).toBeNull();
    await act(async () => fireEvent.press(screen.getByLabelText(start)));
    await act(async () => fireEvent.press(screen.getByLabelText("Start with this one")));
  }
  return n;
};

it("welcomes her once, through the looks to the note", async () => {
  useExtras.setState({ gift, looks: ["princess", "moonlit", "rose"] });
  await render(<GiftHost />);
  expect(screen.getByTestId("gift-welcome")).toBeTruthy();
  expect(screen.getByLabelText("Noor")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("See it")));
  expect(screen.getByLabelText("Three themes, made for Noor")).toBeTruthy();
  /* Next goes through every one; Continue is there only at the last. */
  expect(await everyTheme()).toBe(2);
  expect(screen.getByLabelText("A dua, chosen for you")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByLabelText("To Princess Noor")).toBeTruthy();
  expect(screen.getByText("Two.")).toBeTruthy();
  /* She is told where to find it again, and it is there. */
  expect(screen.getByText(/in Settings, under your themes/)).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Begin")));
  expect(screen.queryByTestId("gift-welcome")).toBeNull();
  expect(useExtras.getState().welcomed).toBe(true);
  expect(useThemeChoice.getState().privateLook).toBe("rose");
  await screen.rerender(
    <>
      <GiftHost />
      <GiftLinks />
    </>,
  );
  /* Watching it again never takes her own theme away: she can go past the choice. */
  await act(async () => useThemeChoice.getState().setChoice("dark"));
  await act(async () => fireEvent.press(screen.getByLabelText("Watch your welcome again")));
  expect(screen.getByTestId("gift-welcome")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("See it")));
  while (screen.queryByLabelText("Next")) await act(async () => fireEvent.press(screen.getByLabelText("Next")));
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  await act(async () => fireEvent.press(screen.getByLabelText("Keep the one I have")));
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  await act(async () => fireEvent.press(screen.getByLabelText("Begin")));
  expect(useThemeChoice.getState().privateLook).toBeNull();
  expect(useThemeChoice.getState().choice).toBe("dark");
});

const pass = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
  });

/* Through the garden, to the door. */
const toDoor = async () => {
  await act(async () => fireEvent.press(screen.getByLabelText("Next")));
  await pass(600);
  await act(async () => fireEvent.press(screen.getByLabelText("Next")));
  await pass(7000);
};

it("writes her name, goes through the door, and each place can be opened in any order", async () => {
  jest.useFakeTimers();
  const places = [
    { look: "dubai" as const, label: "One place", line: "A line." },
    { look: "jade" as const, label: "Another", line: "B line." },
  ];
  useExtras.setState({ gift: { ...gift, places, nameArabic: "اسم", ending: { text: "The end", ref: "R" } }, looks: ["princess", "dubai", "jade"] });
  await render(<GiftHost />);
  /* The garden greets her by name and says who built it, in the giver's voice; then the flowers part and one touch opens the door, and only then can she step inside. */
  expect(screen.getByLabelText("Assalamu alaikum,")).toBeTruthy();
  expect(screen.queryByLabelText("Tap to open")).toBeNull();
  await act(async () => fireEvent.press(screen.getByLabelText("Next")));
  await pass(600);
  expect(screen.getByLabelText("I built this for you.")).toBeTruthy();
  expect(screen.getByLabelText("You're the only one on earth who has ever seen this :)")).toBeTruthy();
  /* The greeting is gone, not only faded: it cannot blink back. */
  expect(screen.queryByLabelText("Assalamu alaikum,")).toBeNull();
  await act(async () => fireEvent.press(screen.getByLabelText("Next")));
  await pass(7000);
  expect(screen.queryByTestId("gift-garden")).toBeNull();
  expect(screen.getByTestId("gift-door", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByLabelText("Step inside")).toBeNull();
  await act(async () => fireEvent.press(screen.getByLabelText("Tap to open")));
  await pass(4000);
  expect(screen.getByLabelText("Noor")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Step inside")));
  await pass(4000);
  expect(screen.getByTestId("gift-windows")).toBeTruthy();
  /* The second first: nothing asks for an order. */
  await act(async () => fireEvent.press(screen.getByLabelText("Another")));
  expect(screen.getByLabelText("B line.")).toBeTruthy();
  expect(screen.getByText("Your theme: Jade mountains")).toBeTruthy();
  /* The way on is there before every place is opened. */
  await act(async () => fireEvent.press(screen.getByLabelText("Skip")));
  expect(screen.getByLabelText("I made you more themes")).toBeTruthy();
  await everyTheme("Jade mountains");
  expect(screen.getByLabelText("Look for the glow")).toBeTruthy();
  /* No page of it stands on the night desert. */
  expect(screen.queryByTestId("scene-desert", { includeHiddenElements: true })).toBeNull();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  /* How she can choose one back, and how often. */
  expect(screen.getByText("Choose for A's home page")).toBeTruthy();
  expect(screen.getByLabelText("You get one a month, so pick a good one :)")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Continue")));
  expect(screen.getByLabelText("To Princess Noor")).toBeTruthy();
  jest.useRealTimers();
});

it("comes down to sunrise and the ayah once every place has been opened", async () => {
  jest.useFakeTimers();
  const places = [{ look: "jade" as const, label: "Only", line: "" }];
  useExtras.setState({ gift: { ...gift, places, ending: { text: "The end", ref: "R", ayah: "2:115" } }, looks: ["jade"] });
  await render(<GiftHost />);
  await toDoor();
  await act(async () => fireEvent.press(screen.getByLabelText("Tap to open")));
  await pass(4000);
  await act(async () => fireEvent.press(screen.getByLabelText("Step inside")));
  await pass(4000);
  await act(async () => fireEvent.press(screen.getByLabelText("Only")));
  await act(async () => fireEvent.press(screen.getByLabelText("Back to the garden")));
  /* Closing, the pause, and the day breaking each start when the one before is over. */
  await pass(3000);
  await pass(5000);
  await pass(5000);
  expect(screen.getByTestId("gift-sunrise")).toBeTruthy();
  expect(screen.getByLabelText("The end")).toBeTruthy();
  jest.useRealTimers();
});

it("draws the garden, and the door for any places", () => {
  for (const [w, h] of [[393, 852], [375, 667], [440, 956]]) {
    for (const count of [1, 3, 4, 6])
      for (const f of frames(count, w, h, 150)) {
        expect(f.x).toBeGreaterThanOrEqual(0);
        expect(f.x + f.w).toBeLessThanOrEqual(w);
        expect(f.w).toBeGreaterThan(60);
        expect(f.y + f.h).toBeLessThan(h * 0.85);
      }
    const art = surround(w, h) + leafOf(w, h, "left", ["dubai", "jade"]) + leafOf(w, h, "right", ["mughal", "chicago"]) + leafOf(w, h, "left", [null, "rose"]) + vista(w, h) + (["l", "r"] as const).map((s) => grove(s, w, h) + canopy(s, w) + border(s, w, h)).join("") + loose(12, 1) + wing(15, 2) + spray(160, 200, 1);
    expect(art).not.toMatch(/NaN|undefined|Infinity/);
  }
});

it("walks to the castle: its foot starts at the end of the path and the door ends as the whole screen", () => {
  for (const [w, h] of [[393, 852], [375, 667], [440, 956]]) {
    const c = approach(w, h);
    const p = plan(w, h);
    expect(c.zoom).toBeGreaterThan(15);
    expect(c.fy + (p.foot * p.u - c.fy) * c.s0).toBeCloseTo(skyline(h) + 3 * Math.min(w / 393, h / 760), 3);
    const v = views(w, h);
    expect(v.near.x).toBeLessThan(0);
    expect(v.near.x + v.near.w).toBeGreaterThan(w);
    const art = castleFront(w, h, ["dubai", "mughal", "jade", "chicago"]) + castleFront(w, h, []) + mist(w, h) + ([0, 1, 2, 3] as const).map((k) => post(k, 200)).join("") + heavens(w, h) + lawn(w, h) + avenue(w, h, c);
    expect(art).not.toMatch(/NaN|undefined|Infinity/);
  }
  /* Nearer things are passed sooner, and are gone once passed. */
  expect(pace(0.5, 1)).toBe(2);
  expect(pace(0.5, 1.5)).toBeGreaterThan(2);
  expect(pace(0.5, 3)).toBe(0);
});

it("takes her name as a drawing only when it is one", () => {
  const raw = { role: "her", name: "Noor", note: { body: ["x"] } };
  const p = Array.from({ length: 40 }, (_, k) => k).join(" ");
  expect(knownGift({ ...raw, nameInk: { w: 1000, h: 1100, d: "M0 0L10 10Q1 2 3 4Z", p } })?.nameInk?.p).toHaveLength(40);
  expect(knownGift({ ...raw, nameInk: { w: 1000, h: 1100, d: "M0 0<script>", p } })?.nameInk).toBeUndefined();
  expect(knownGift({ ...raw, nameInk: { w: 1000, h: 1100, d: "M0 0Z", p: "1 2 x" } })?.nameInk).toBeUndefined();
});

it("shows the giver nothing by itself, and each part from Settings", async () => {
  useExtras.setState({ gift: { ...gift, role: "giver" } });
  await render(
    <>
      <GiftHost />
      <GiftLinks />
    </>,
  );
  expect(screen.queryByTestId("gift-welcome")).toBeNull();
  expect(screen.getByText("Made for Noor")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Preview the Friday dua")));
  expect(screen.getByTestId("gift-dua")).toBeTruthy();
  await act(async () => fireEvent.press(screen.getByLabelText("Ameen")));
  await act(async () => fireEvent.press(screen.getByLabelText("Preview Noor's welcome")));
  expect(screen.getByTestId("gift-welcome")).toBeTruthy();
  /* Looking at it does not use up her one time. */
  expect(useExtras.getState().welcomed).toBe(false);
});

it("lets each choose an ayah for the other, nobody else, and asks twice", async () => {
  const none = await render(<SendAyah surah={13} ayah={28} />);
  expect(screen.queryByText(/home page/)).toBeNull();
  await none.unmount();
  useExtras.setState({ gift });
  const hers = await render(<SendAyah surah={13} ayah={28} />);
  expect(screen.getByText("Choose for A's home page")).toBeTruthy();
  /* Hers is one a month; the giver's is not counted. */
  await act(async () => useExtras.setState({ choseAt: new Date().toISOString() }));
  expect(screen.getByText(/^You have chosen for this month\. The next one opens [A-Z][a-z]+ 1$/)).toBeTruthy();
  await hers.unmount();
  useExtras.setState({ gift: { ...gift, role: "giver" } });
  await render(<SendAyah surah={13} ayah={28} />);
  await act(async () => fireEvent.press(screen.getByText("Choose for Noor's home page")));
  await act(async () => fireEvent.press(screen.getByText("Tap again to put it on Noor's home page")));
  /* Signed out here, so it says so rather than pretending. */
  expect(screen.getByText("Not saved. Tap to try again")).toBeTruthy();
});

it("opens her next choice on the first of the month", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  expect(nextChoice(null, now)).toBeNull();
  expect(nextChoice("2026-11-30T23:59:00Z", now)).toBeNull();
  expect(nextChoice("2025-12-27T12:00:00Z", now)).toBeNull();
  expect(nextChoice("not a date", now)).toBeNull();
  expect(nextChoice("2026-12-01T00:00:00Z", now)?.toISOString()).toBe("2027-01-01T00:00:00.000Z");
});

it("shows a sent ayah until it is opened, and for 24 hours from then", () => {
  const sent = { surah: 13, ayah: 28, at: "a", by: "giver" as const };
  const g = { ...gift, ayah: sent };
  const t = (s: string) => new Date(`2026-12-${s}`);
  const when = t("25T22:00:00").getTime();
  expect(ayahToShow(gift, null, t("25T12:00:00"))).toBeNull();
  /* Not opened: it waits, however long. */
  expect(ayahToShow(g, null, new Date("2027-03-01T12:00:00"))).toBe(sent);
  /* Opened late in the evening: past midnight and until the same hour the next day. */
  expect(ayahToShow(g, { at: "a", when }, t("26T21:59:00"))).toBe(sent);
  expect(ayahToShow(g, { at: "a", when }, t("26T22:00:00"))).toBeNull();
  /* A newer one is not the one that was opened. */
  expect(ayahToShow(g, { at: "older", when }, t("30T12:00:00"))).toBe(sent);
  /* Kept by an earlier version, with only its day. */
  expect(ayahToShow(g, { at: "a", day: "2026-12-25" }, t("25T23:00:00"))).toBe(sent);
  expect(ayahToShow(g, { at: "a", day: "2026-12-25" }, t("26T00:30:00"))).toBeNull();
  const raw = { role: "her", name: "Noor", note: { body: ["x"] } };
  expect(knownGift({ ...raw, ayah: sent })?.ayah).toEqual(sent);
  expect(knownGift({ ...raw, ayah: { ...sent, ayah: 44 } })?.ayah).toBeUndefined();
});

it("draws her name only where the gift carries it", async () => {
  await render(<NameBehind />);
  expect(screen.queryByTestId("name-behind", { includeHiddenElements: true })).toBeNull();
  await act(async () => useExtras.setState({ gift: { ...gift, nameArabic: "اسم" } }));
  expect(screen.getByTestId("name-behind", { includeHiddenElements: true })).toBeTruthy();
  await act(async () => useExtras.setState({ gift: { ...gift, role: "giver", nameArabic: "اسم" } }));
  expect(screen.queryByTestId("name-behind", { includeHiddenElements: true })).toBeNull();
});

it("keeps only places this build can draw", () => {
  const raw = { role: "her", name: "Noor", note: { body: ["x"] }, places: [{ look: "nowhere", label: "X" }, { look: "jade", label: "Y", line: "z" }, { look: "jade", label: "Twice" }], ending: { text: "t", ayah: "2:115" } };
  expect(knownGift(raw)?.places).toEqual([{ look: "jade", label: "Y", line: "z" }]);
  expect(knownGift(raw)?.ending).toEqual({ text: "t", ayah: "2:115" });
});

it("takes only a well formed gift, and turns the duas week by week", () => {
  expect(knownGift({ role: "her", name: "Noor", note: { body: ["x"] }, duas: [{ text: "d", ayah: "999:9999" }, { nope: 1 }] })?.duas).toEqual([{ text: "d" }]);
  expect(knownGift({ role: "other", name: "Noor", note: { body: ["x"] } })).toBeNull();
  expect(knownGift({ role: "her", name: "Noor", note: { body: [] } })).toBeNull();
  const a = duaFor(gift.duas, new Date(2026, 11, 18));
  const b = duaFor(gift.duas, new Date(2026, 11, 25));
  expect(a).not.toBe(b);
  expect(duaFor(gift.duas, new Date(2027, 0, 1))).toBe(a);
  expect(duaFor([], new Date())).toBeNull();
});
