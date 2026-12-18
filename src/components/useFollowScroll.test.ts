import { renderHook } from "@testing-library/react-native";
import type { LayoutChangeEvent, ScrollView } from "react-native";

import { useFollowScroll } from "./useFollowScroll";

/*
  The memorization test opened "lower, with the title cut off" on long ayahs
  (owner, 18 Dec): on starting, it scrolled to where the first ayah sat under
  the card that starting takes away. It must not scroll for the place it
  starts at, and must still follow once the reciter moves.
*/

const layout = (y: number, height: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height } } }) as LayoutChangeEvent;

async function mount(active: boolean, key: string | null, fraction: number) {
  const scrollTo = jest.fn();
  const hook = await renderHook((p: { active: boolean; key: string | null; fraction: number }) => useFollowScroll(p.active, p.key, p.fraction), { initialProps: { active, key, fraction } });
  (hook.result.current.ref as { current: unknown }).current = { scrollTo } as unknown as ScrollView;
  hook.result.current.scrollProps.onLayout(layout(0, 500));
  return { ...hook, scrollTo };
}

it("does not scroll when the test starts, even with a long ayah sitting far down the page", async () => {
  const h = await mount(false, "2:255", 0.02);
  /* Under the title and the card: 420 down, and 900 tall. */
  h.result.current.layoutFor("2:255")(layout(420, 900));
  await h.rerender({ active: true, key: "2:255", fraction: 0.02 });
  expect(h.scrollTo).not.toHaveBeenCalled();
});

it("follows once the reciter has moved, from where the ayah sits by then", async () => {
  const h = await mount(false, "2:255", 0.02);
  h.result.current.layoutFor("2:255")(layout(420, 900));
  await h.rerender({ active: true, key: "2:255", fraction: 0.02 });
  /* The card has gone: the ayah now sits just under the title. */
  h.result.current.layoutFor("2:255")(layout(110, 900));
  await h.rerender({ active: true, key: "2:255", fraction: 0.5 });
  expect(h.scrollTo).toHaveBeenCalledTimes(1);
  expect(h.scrollTo).toHaveBeenCalledWith({ y: 110 + 450 - 175, animated: true });
});

it("starts over with the next session", async () => {
  const h = await mount(true, "1:2", 0.5);
  h.result.current.layoutFor("1:2")(layout(400, 600));
  await h.rerender({ active: false, key: "1:2", fraction: 0.5 });
  await h.rerender({ active: true, key: "1:2", fraction: 0.5 });
  expect(h.scrollTo).not.toHaveBeenCalled();
  await h.rerender({ active: true, key: "1:2", fraction: 1 });
  expect(h.scrollTo).toHaveBeenCalledTimes(1);
});
