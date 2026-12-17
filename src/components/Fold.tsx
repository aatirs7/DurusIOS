import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

/*
  A drop down that opens and closes where it is (owner, 17 Dec: closing About
  flashed the whole page). Its content is laid out at full height from the
  start and uncovered as the room grows, so nothing inside is squeezed, faded
  or moved, which also keeps glass inside it drawn. `bleed`: how far past its
  sides the content may draw.
*/
const MS = 320;
const CURVE = Easing.bezier(0.32, 0.72, 0, 1);

export function Fold({ open, bleed = 0, children }: { open: boolean; bleed?: number; children?: ReactNode }) {
  const still = useReducedMotion();
  const [kept, setKept] = useState(open);
  if (open && !kept) setKept(true);
  /* What was in it stays while it closes. */
  const last = useRef(children);
  if (open) last.current = children;
  const full = useRef(0);
  const h = useSharedValue(0);
  const to = (px: number) => {
    h.value = still ? px : withTiming(px, { duration: MS, easing: CURVE });
  };
  useEffect(() => {
    if (open) {
      if (full.current > 0) to(full.current);
      return;
    }
    to(0);
    const id = setTimeout(
      () => {
        full.current = 0;
        setKept(false);
      },
      still ? 0 : MS + 30,
    );
    return () => clearTimeout(id);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const room = useAnimatedStyle(() => ({ height: h.value }));
  if (!kept) return null;
  return (
    <Animated.View pointerEvents={open ? "auto" : "none"} accessibilityElementsHidden={!open} style={[{ alignSelf: "stretch", overflow: "hidden", marginHorizontal: -bleed }, room]}>
      <View
        onLayout={(e) => {
          const px = Math.ceil(e.nativeEvent.layout.height);
          if (px === full.current) return;
          full.current = px;
          if (open) to(px);
        }}
        style={{ position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: bleed }}
      >
        {last.current}
      </View>
    </Animated.View>
  );
}
