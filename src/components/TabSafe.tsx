import { useFocusEffect, useSegments } from "expo-router";
import { useCallback, useContext, useRef, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaInsetsContext, initialWindowMetrics } from "react-native-safe-area-context";

import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { TABS, TabSwipe } from "@/components/TabSwipe";

/*
  The top safe area for the five tabs, as a fixed number from launch.

  Each native tab is its own screen with its own safe-area measurement. The
  first time a tab opens, that measurement briefly reads the inset as zero
  and then corrects it, so the whole page jumped down a status bar's height:
  the "flash to adjust" on first switching to a tab. The app is portrait
  only, so the window's top inset at launch is the right value for every tab
  and never changes; using it means there is nothing to correct.

  Tabs only. Sheets and pushed screens keep the ordinary SafeAreaView.
*/
export function useTabTop(): number {
  const live = useContext(SafeAreaInsetsContext);
  return initialWindowMetrics?.insets.top ?? live?.top ?? 0;
}

/* The tab last shown, so the next one slides in from the side it lies on. */
let lastTab = -1;

export function TabSafe({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const top = useTabTop();
  const segments = useSegments() as string[];
  const segRef = useRef(segments);
  segRef.current = segments;
  const still = useReducedMotion();
  /*
    Switching tabs is an instant cut in the system tab bar; the page now
    glides the last stretch in from the side of the tab it came from (the
    owner's ask, 4 Dec 2026: transitions felt snappy). Movement only, never a
    fade, so the glass on the page keeps drawing.
  */
  const x = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      const at = TABS.findIndex((t) => segRef.current.includes(t));
      if (at >= 0 && lastTab >= 0 && at !== lastTab && !still) {
        x.value = (at > lastTab ? 1 : -1) * 36;
        x.value = withTiming(0, { duration: 380, easing: Easing.out(Easing.cubic) });
      }
      if (at >= 0) lastTab = at;
    }, [still, x]),
  );
  const slide = useAnimatedStyle(() => ({ flex: 1, transform: [{ translateX: x.value }] }));
  return (
    <View style={[style, { paddingTop: top }]}>
      <Animated.View style={slide}>{children}</Animated.View>
      {/* Edge swipes to the neighbouring tab (src/components/TabSwipe.tsx). */}
      <TabSwipe />
    </View>
  );
}
