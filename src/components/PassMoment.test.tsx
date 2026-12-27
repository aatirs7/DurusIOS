import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { useThemeChoice } from "@/state/theme";

import { PassMoment } from "./PassMoment";

/*
  The pass moment (owner, 18 Dec): the whole screen, the words straight on
  it, and each theme's own elements: the garden in Flower, the washes and
  motes in Light and Dark.
*/

const props = { eyebrow: "You memorized", arabic: "الملك", name: "Surah Al-Mulk", line: "12 of 114 surahs memorized", action: "Done" };

beforeEach(() => {
  jest.useFakeTimers();
  (globalThis as { __reducedMotion?: boolean }).__reducedMotion = false;
});
afterEach(() => {
  jest.useRealTimers();
  (globalThis as { __reducedMotion?: boolean }).__reducedMotion = false;
});

it.each([
  ["light", "pass-light"],
  ["dark", "pass-dark"],
  ["flower", "pass-flower"],
] as const)("in %s it shows the words on that theme's own scene", async (choice, scene) => {
  await act(async () => useThemeChoice.setState({ choice }));
  await render(<PassMoment {...props} onAction={jest.fn()} />);
  expect(screen.getByTestId(scene)).toBeTruthy();
  for (const words of ["You memorized", "الملك", "Surah Al-Mulk", "12 of 114 surahs memorized", "Done"]) expect(screen.getByText(words)).toBeTruthy();
});

it("takes no touch on its buttons until they have arrived, then both work", async () => {
  const onAction = jest.fn();
  const onLater = jest.fn();
  await render(<PassMoment {...props} action="Next part" onAction={onAction} later="Finish later" onLater={onLater} />);
  const hidden = () => screen.getByText("Next part", { includeHiddenElements: true });
  let box = hidden().parent;
  while (box && box.props.pointerEvents === undefined) box = box.parent;
  expect(box?.props.pointerEvents).toBe("none");
  await act(async () => void jest.advanceTimersByTime(2400));
  await fireEvent.press(screen.getByText("Next part"));
  await fireEvent.press(screen.getByText("Finish later"));
  expect(onAction).toHaveBeenCalledTimes(1);
  expect(onLater).toHaveBeenCalledTimes(1);
});

it("has one way on when there is no second", async () => {
  await render(<PassMoment {...props} onAction={jest.fn()} />);
  expect(screen.queryByText("Finish later")).toBeNull();
});

it.each(["light", "dark", "flower"] as const)("under Reduce Motion in %s it is simply there, buttons ready", async (choice) => {
  (globalThis as { __reducedMotion?: boolean }).__reducedMotion = true;
  await act(async () => useThemeChoice.setState({ choice }));
  const onAction = jest.fn();
  await render(<PassMoment {...props} onAction={onAction} />);
  await fireEvent.press(screen.getByText("Done"));
  expect(onAction).toHaveBeenCalledTimes(1);
});
