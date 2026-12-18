import { useRouter, useSegments } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";

import { haptics } from "@/lib/haptics";

/*
  Swipe in from the middle of either side edge to move to the next tab: from
  the left edge rightwards goes to the tab on the left, from the right edge
  leftwards to the tab on the right (the owner's ask, 4 Dec 2026). Two thin
  strips at mid height, so lists, pagers and the bar keep their own touches.
*/

export const TABS = ["home", "read", "map", "today", "barakah"] as const;
const EDGE = 22;

export function TabSwipe() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const at = TABS.findIndex((t) => segments.includes(t));
  if (at < 0) return null;
  /* On Android a swipe in from either side edge is the system's back
     gesture, so the strips would fight it. Tabs change from the bar there. */
  if (Platform.OS === "android") return null;

  const go = (d: number) => {
    const to = at + d;
    if (to < 0 || to >= TABS.length) return;
    haptics.select();
    router.navigate(`/${TABS[to]}`);
  };

  /* Worklets: shared values and plain numbers only. */
  const pan = (d: number) =>
    Gesture.Pan()
      .activeOffsetX(d < 0 ? [-1000, 18] : [-18, 1000])
      .failOffsetY([-24, 24])
      .onEnd((e) => {
        "worklet";
        if (d < 0 ? e.translationX > 60 || e.velocityX > 500 : e.translationX < -60 || e.velocityX < -500) runOnJS(go)(d);
      });

  return (
    <>
      {at > 0 ? (
        <GestureDetector gesture={pan(-1)}>
          <View collapsable={false} style={[st.strip, { left: 0 }]} />
        </GestureDetector>
      ) : null}
      {at < TABS.length - 1 ? (
        <GestureDetector gesture={pan(1)}>
          <View collapsable={false} style={[st.strip, { right: 0 }]} />
        </GestureDetector>
      ) : null}
    </>
  );
}

const st = StyleSheet.create({
  strip: { position: "absolute", top: "28%", height: "44%", width: EDGE },
});
