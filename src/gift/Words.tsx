import type { StyleProp, TextStyle } from "react-native";
import { Text } from "react-native";

import { Arrive } from "./parts";

/*
  A line of the welcome's words. It fades in where it is, whole, and that is
  all (owner, 27 Dec: letters arriving one by one, each page its own way,
  looked like slide transitions).
*/
export function Words({ text, at = 0, ms = 900, still, style }: { text: string; at?: number; ms?: number; still: boolean; style: StyleProp<TextStyle> }) {
  return (
    <Arrive at={at} ms={ms} still={still}>
      <Text accessibilityLabel={text.replace("\n", " ")} maxFontSizeMultiplier={1.15} style={[{ textAlign: "center" }, style]}>
        {text}
      </Text>
    </Arrive>
  );
}
