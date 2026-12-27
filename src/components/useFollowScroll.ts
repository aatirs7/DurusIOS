import { useEffect, useRef } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";

/*
  Keeps the place being recited in view (owner, 16 Dec: "as u recite the
  screen should scroll down"). Each ayah reports where it sits; as the
  reciter moves through one, the list scrolls so that point stays about a
  third of the way down the screen. Only ever forward, and it waits a few
  seconds after the reader scrolls by hand.

  It never scrolls for the place it started at (owner, 18 Dec: the test
  "loads lower, so the title is cut off" on long ayahs). Starting takes the
  card above the ayahs away, so where the first ayah sat a moment ago is
  stale; scrolling to it pushed the title off the top, and a long ayah kept
  it there. It follows from the first move on, by when every ayah has
  reported where it now sits.
*/
const HAND_MS = 3000;

export function useFollowScroll(active: boolean, key: string | null, fraction: number) {
  const ref = useRef<ScrollView>(null);
  const boxes = useRef<Record<string, { y: number; h: number }>>({});
  const offset = useRef(0);
  const viewH = useRef(0);
  const handAt = useRef(0);
  const step = Math.round(fraction * 8);
  /* The place it was at when following began; "" once it has moved on. */
  const began = useRef<string | null>(null);

  useEffect(() => {
    if (!active) {
      began.current = null;
      return;
    }
    const here = `${key}|${step}`;
    if (began.current === null) began.current = here;
    if (began.current === here) return;
    began.current = "";
    if (!key || Date.now() - handAt.current < HAND_MS) return;
    const box = boxes.current[key];
    if (!box || viewH.current === 0) return;
    const want = box.y + box.h * Math.min(1, fraction) - viewH.current * 0.35;
    if (want > offset.current + 24) ref.current?.scrollTo({ y: want, animated: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, key, step]);

  return {
    ref,
    layoutFor: (k: string) => (e: LayoutChangeEvent) => {
      boxes.current[k] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height };
    },
    scrollProps: {
      onLayout: (e: LayoutChangeEvent) => {
        viewH.current = e.nativeEvent.layout.height;
      },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        offset.current = e.nativeEvent.contentOffset.y;
      },
      onScrollBeginDrag: () => {
        handAt.current = Date.now();
      },
      scrollEventThrottle: 64,
    },
  };
}
