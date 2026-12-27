import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { haptics } from "@/lib/haptics";
import { maybeAskForRating } from "@/lib/rating";
import { SURAHS } from "@/quran/tanzil";
import { useQuranStatus } from "@/state/quranStatus";

import { CelebrationReplay, ReplayCelebration } from "./ReplayCelebration";

/*
  Replaying the celebration (owner, 18 Dec): a button on a surah that is
  memorized whole, the same full screen as passing the test, and nothing
  about the marks changes by watching it.
*/

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return { ...actual, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock("@/lib/rating", () => ({ maybeAskForRating: jest.fn(async () => false) }));

const start = JSON.stringify(useQuranStatus.getState());
const mark = (surah: number, on = true) => act(async () => useQuranStatus.getState().setSurah(surah, "memorized", on));
const stored = () => JSON.stringify(useQuranStatus.getState());

beforeEach(async () => {
  jest.useFakeTimers();
  await act(async () => useQuranStatus.setState(JSON.parse(start)));
});
afterEach(() => jest.useRealTimers());

it("is not there until the whole surah is memorized", async () => {
  await render(<ReplayCelebration surah={112} />);
  expect(screen.queryByText("Replay celebration")).toBeNull();

  /* Three of its four ayahs. */
  const x = SURAHS[111];
  await act(async () => useQuranStatus.getState().setAyahs([x.start, x.start + 1, x.start + 2], "memorized", true));
  expect(screen.queryByText("Replay celebration")).toBeNull();

  /* Understood whole is not memorized whole. */
  await act(async () => useQuranStatus.getState().setSurah(112, "understood", true));
  expect(screen.queryByText("Replay celebration")).toBeNull();

  await mark(112);
  expect(screen.getByText("Replay celebration")).toBeTruthy();

  await mark(112, false);
  expect(screen.queryByText("Replay celebration")).toBeNull();
});

it("shows the celebration for that surah with the count as it stands, and Done closes it", async () => {
  await mark(112);
  await mark(113);
  await mark(114);
  await render(<ReplayCelebration surah={113} />);
  expect(screen.queryByTestId("pass-moment")).toBeNull();

  await fireEvent.press(screen.getByText("Replay celebration"));
  expect(screen.getByTestId("pass-moment")).toBeTruthy();
  for (const words of ["You memorized", SURAHS[112].ar, `Surah ${SURAHS[112].en}`, "3 of 114 surahs memorized", "Done"]) expect(screen.getByText(words)).toBeTruthy();

  /* Its buttons take no touch until they have arrived. */
  await act(async () => void jest.advanceTimersByTime(2400));
  await fireEvent.press(screen.getByText("Done"));
  expect(screen.queryByTestId("pass-moment")).toBeNull();
  /* Back where they were, and it can be seen again. */
  expect(screen.getByText("Replay celebration")).toBeTruthy();
});

it("changes nothing that is kept, and asks for nothing", async () => {
  await mark(112);
  const taps = (Object.keys(haptics) as (keyof typeof haptics)[]).map((k) => [k, jest.spyOn(haptics, k)] as const);
  const before = stored();

  await render(<ReplayCelebration surah={112} />);
  await fireEvent.press(screen.getByText("Replay celebration"));
  await act(async () => void jest.advanceTimersByTime(2400));
  await fireEvent.press(screen.getByText("Done"));
  await act(async () => void jest.advanceTimersByTime(5000));

  expect(stored()).toBe(before);
  expect(maybeAskForRating).not.toHaveBeenCalled();
  /* The only touch felt is the Done button's own light tap, as on every button: nothing that says something was achieved. */
  for (const [k, t] of taps) expect(t).toHaveBeenCalledTimes(k === "select" ? 1 : 0);
});

it("on its own (the reader) shows only for a surah memorized whole", async () => {
  const onClose = jest.fn();
  const view = await render(<CelebrationReplay surah={112} onClose={onClose} />);
  expect(screen.queryByTestId("pass-moment")).toBeNull();

  await mark(112);
  expect(screen.getByText("1 of 114 surahs memorized")).toBeTruthy();
  await act(async () => void jest.advanceTimersByTime(2400));
  await fireEvent.press(screen.getByText("Done"));
  expect(onClose).toHaveBeenCalledTimes(1);

  await view.rerender(<CelebrationReplay surah={null} onClose={onClose} />);
  expect(screen.queryByTestId("pass-moment")).toBeNull();
});
