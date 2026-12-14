import { usePathname } from "expo-router";
import { Pressable } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { LookIcon } from "@/components/LookIcon";
import { switchTheme } from "@/components/ThemeFade";
import { nextLook, useThemeChoice } from "@/state/theme";
import { useTheme } from "@/theme/useTheme";

/* The review card face stays bare. Nothing to tap but the card. */
const HIDDEN_ON = ["/review"];

const NAMES = { flower: "Flower", light: "Light", dark: "Dark" } as const;

/*
  A flower, a sun and a moon in the corner. Flat: no border, no fill, no
  circle. It is a glyph rather than a control competing with the primary
  button, and the 40pt box is only there so a thumb has something to land on.

  It shows the look a tap takes you to, and walks Flower, Dark, Light and
  round again (owner, 14 Dec): in Flower it shows the moon, in Dark the sun,
  in Light the flower. System stays available in Settings.
*/
export function ThemeToggle({ width = 40 }: { width?: number } = {}) {
  const theme = useTheme();
  const toggle = useThemeChoice((s) => s.toggle);
  const pathname = usePathname();
  const still = useReducedMotion();

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const now = theme.key;
  const next = nextLook(now);
  const color = next === "light" ? theme.colors.saffron : next === "flower" ? theme.colors.clay : theme.colors.lapis;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${NAMES[next]}`}
      onPress={() => switchTheme(now, next, () => toggle(now), still)}
      hitSlop={width < 40 ? 4 : undefined}
      style={({ pressed }) => ({
        width,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 1 : 0.7,
      })}
    >
      <LookIcon look={next} color={color} size={22} />
    </Pressable>
  );
}
