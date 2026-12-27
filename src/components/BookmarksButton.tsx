import { useRouter, type Href } from "expo-router";
import { Keyboard, Pressable } from "react-native";
import Svg, { Path } from "react-native-svg";

import { BOOKMARK_PATH } from "@/components/BookmarkGlyph";
import { haptics } from "@/lib/haptics";
import { useTheme } from "@/theme/useTheme";

/*
  The way to the bookmarks page from a tab's top bar, beside the "?" (Read,
  and Home too: owner, 18 Dec). Drawn like the "?" beside it and the gear
  across from it: a flat lapis glyph, no box.
*/
export function BookmarksButton() {
  const router = useRouter();
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Bookmarks"
      hitSlop={4}
      onPress={() => {
        haptics.select();
        Keyboard.dismiss();
        router.push("/bookmarks" as Href);
      }}
      style={({ pressed }) => ({ width: 32, height: 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 1 : 0.7 })}
    >
      <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
        <Path d={BOOKMARK_PATH} stroke={theme.colors.lapis} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}
