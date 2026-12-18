import Svg, { Circle } from "react-native-svg";

import type { Scene } from "./types";

/* The art for this look is still to be drawn: for now, its sky alone. */
export const princess: Scene = {
  Scenery: () => null,
  Drift: () => null,
  Celebrate: () => null,
  Icon: ({ color, size }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={6} stroke={color} strokeWidth={1.6} fill="none" />
    </Svg>
  ),
};
