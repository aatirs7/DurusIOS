import type { TextStyle } from "react-native";

import { HEARD, withAlpha } from "./tokens";

/*
  The word being recited. Its own colour, not lapis: on a light page lapis and
  the ink are nearly the same blue, so the word could not be found (owner, 17
  Dec). `dark` is the page's, which the reader's tone can make other than the
  app's. A glow, never a box, and nothing else fades (owner, 16 Dec).
*/
export function heardLook(dark: boolean, glow = 1): TextStyle {
  const color = HEARD[dark ? "dark" : "light"];
  return { color, textShadowColor: withAlpha(color, (dark ? 0.75 : 0.45) * glow), textShadowRadius: dark ? 12 : 8, textShadowOffset: { width: 0, height: 0 } };
}
