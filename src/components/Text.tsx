import { Text as RNText, type TextProps as RNTextProps } from "react-native";

import { WithFoot, useQuranRoom } from "@/components/QuranFoot";
import type { ColorToken } from "@/theme/tokens";
import { textStyles, type TextVariant } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  color?: ColorToken;
  /* Words set straight on the page's ground, with no glass or card under them. */
  bare?: boolean;
};

/*
  On a private look the ground is a picture, and its soft inks are too close to
  the towers and domes to read there, blurred or not (owner, 26 Dec). So bare
  words are drawn in the full ink. Light, Dark and Flower are not touched.
*/
const softInk = (c: ColorToken) => c === "inkSoft" || c === "inkFaint";

/*
  The one place allowed to reach react-native's Text. Everything else in the app
  imports this, so the type scale and the palette are applied by construction
  rather than by remembering - there is an eslint rule enforcing it.

  This component is for ENGLISH ONLY. Arabic goes through <Arabic>, which has
  its own text style with no tracking and its own line height. Spec section 7.3
  rule 3: Arabic and English never share a text node, because bidi reorders them
  around each other.
*/
export function Text({ variant = "body", color = "ink", bare = false, style, children, ...rest }: TextProps) {
  const theme = useTheme();
  const room = useQuranRoom(style, rest.numberOfLines);
  return (
    /* Larger Text sizes are honoured up to 1.3x, so the one-screen layouts
       (Progress, Barakah) still fit on a small iPhone with large text. */
    <RNText
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[textStyles[variant], { color: theme.colors[bare && theme.ground === "scene" && softInk(color) ? "ink" : color] }, style, room?.style]}
    >
      {room?.foot ? <WithFoot height={room.foot}>{children}</WithFoot> : children}
    </RNText>
  );
}
