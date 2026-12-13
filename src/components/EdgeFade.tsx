import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useTheme } from "@/theme/useTheme";

/*
  A soft fade from the page colour to clear, laid over the top or bottom edge
  of a scrolling page, so rows melt away under the status bar and the home
  indicator instead of being cut by a hard line (the owner, 13 Dec 2026).
*/
export function EdgeFade({ edge, height }: { edge: "top" | "bottom"; height: number }) {
  const theme = useTheme();
  const id = `edge-${edge}`;
  const top = edge === "top";
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", left: 0, right: 0, height, top: top ? 0 : undefined, bottom: top ? undefined : 0 }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1={top ? "0" : "1"} x2="0" y2={top ? "1" : "0"}>
            <Stop offset="0" stopColor={theme.colors.paper} stopOpacity={1} />
            <Stop offset="0.55" stopColor={theme.colors.paper} stopOpacity={0.85} />
            <Stop offset="1" stopColor={theme.colors.paper} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
