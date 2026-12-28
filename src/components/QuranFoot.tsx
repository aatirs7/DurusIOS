import { createContext, useContext, type Context, type ReactNode } from "react";
import { Text as RNText, unstable_TextAncestorContext, type StyleProp, type TextStyle } from "react-native";

import { quranRoom } from "@/theme/quranRoom";

/* Whether a Text is inside another: React Native's own mark, and ours under a text that has been given a foot. */
const Footed = createContext(false);
const Inside = (unstable_TextAncestorContext as Context<boolean> | undefined) ?? Footed;

/* The room a Quran face needs on Android (src/theme/quranRoom.ts). Words inside a longer text are left to it. */
export function useQuranRoom(style: StyleProp<TextStyle>, numberOfLines?: number) {
  const inside = useContext(Inside);
  const footed = useContext(Footed);
  return inside || footed ? null : quranRoom(style, !!numberOfLines);
}

/* The words, then an empty last line for what hangs below them. The break belongs to the line above, and keeps its height. */
export function WithFoot({ height, children }: { height: number; children?: ReactNode }) {
  return (
    <Footed.Provider value>
      {children}
      {"\n"}
      <RNText allowFontScaling={false} style={{ fontSize: 1, lineHeight: height }}>
        {"\u00A0"}
      </RNText>
    </Footed.Provider>
  );
}
