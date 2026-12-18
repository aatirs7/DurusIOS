import { useContext, type ReactNode } from "react";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaInsetsContext, initialWindowMetrics } from "react-native-safe-area-context";

import { TabSwipe } from "@/components/TabSwipe";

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
  /* Android can report the launch inset as zero before the window has its
     bars, so the larger of the two is used there, or the page would sit
     under the status bar. */
  if (Platform.OS === "android") return Math.max(initialWindowMetrics?.insets.top ?? 0, live?.top ?? 0);
  return initialWindowMetrics?.insets.top ?? live?.top ?? 0;

}

/*
  No slide between tabs any more (the owner, 13 Dec 2026: "abrupt shift"
  going from Read to Progress). iOS shows the new tab before JavaScript hears
  about it, so a slide could only start a frame late: the page appeared, then
  jumped sideways and glided back. A fade would hide the glass. A clean cut
  is the steady choice.
*/
export function TabSafe({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const top = useTabTop();
  return (
    <View style={[style, { paddingTop: top }]}>
      <View style={{ flex: 1 }}>{children}</View>
      {/* Edge swipes to the neighbouring tab (src/components/TabSwipe.tsx). */}
      <TabSwipe />
    </View>
  );
}
