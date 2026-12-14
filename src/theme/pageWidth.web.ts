import { useWindowDimensions } from "react-native";

import { COLUMN, WIDE } from "@/theme/web";

/*
  Web only: from WIDE up every page keeps to a centred column COLUMN wide
  (src/theme/web.ts), so anything sized from the window is sized from that.
*/
export function usePageWidth(): number {
  const { width } = useWindowDimensions();
  return width >= WIDE ? Math.min(width, COLUMN) : width;
}
