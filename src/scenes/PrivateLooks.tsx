import { Pressable, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { Text } from "@/components/Text";
import { switchTheme } from "@/components/ThemeFade";
import { haptics } from "@/lib/haptics";
import { useExtras } from "@/state/extras";
import { useThemeChoice } from "@/state/theme";
import { space } from "@/theme/layout";
import { PRIVATE_NAMES, isPrivateKey } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

import { SCENES } from "./index";

/*
  The private looks, in "Your themes" under the three in Settings (owner, 17 and 28 Dec), three to a row. Drawn only
  for an account that has some: for everyone else this is nothing at all.
  Plain glyphs with a name, no boxes; the one worn is in full ink.
*/
export function PrivateLooks() {
  const theme = useTheme();
  const still = !!useReducedMotion();
  const looks = useExtras((s) => s.looks);
  const setPrivateLook = useThemeChoice((s) => s.setPrivateLook);
  if (looks.length === 0) return null;
  return (
    <View testID="private-looks" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", rowGap: space(0.5) }}>
      {looks.map((k) => {
        const on = theme.key === k;
        const color = on ? theme.colors.ink : theme.colors.inkSoft;
        const Glyph = SCENES[k].Icon;
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${PRIVATE_NAMES[k]} look`}
            onPress={() => {
              if (on) return;
              haptics.select();
              switchTheme(theme.key, k, () => setPrivateLook(k), still);
            }}
            style={({ pressed }) => ({ alignItems: "center", gap: 4, width: "33.3%", paddingHorizontal: 3, paddingVertical: space(0.75), opacity: pressed ? 0.6 : 1 })}
          >
            <Glyph color={color} size={24} />
            <Text variant="label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ color, textAlign: "center" }}>
              {PRIVATE_NAMES[k]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* The plain look a screen should treat this theme as, where only the three are known (the look cards). */
export function plainLook(key: string): "flower" | "light" | "dark" | null {
  return isPrivateKey(key) ? null : (key as "flower" | "light" | "dark");
}
