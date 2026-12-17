import { useEffect, useRef } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";

/*
  Keeps the place being recited in view (owner, 16 Dec: "as u recite the
  screen should scroll down"). Each ayah reports where it sits; as the
  reciter moves through one, the list scrolls so that point stays about a
  third of the way down the screen. Only ever forward, and it waits a few
  seconds after the reader scrolls by hand.
*/
const HAND_MS = 3000;

export function useFollowScroll(active: boolean, key: string | null, fraction: number) {
  const ref = useRef<ScrollView>(null);
  const boxes = useRef<Record<string, { y: number; h: number }>>({});
  const offset = useRef(0);
  const viewH = useRef(0);
  const handAt = useRef(0);
  const step = Math.round(fraction * 8);

  useEffect(() => {
    if (!active || !key || Date.now() - handAt.current < HAND_MS) return;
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
