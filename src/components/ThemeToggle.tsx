import { usePathname } from "expo-router";
import { Pressable } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { LookIcon } from "@/components/LookIcon";
import { switchTheme } from "@/components/ThemeFade";
import { SCENES } from "@/scenes";
import { useExtras } from "@/state/extras";
import { nextStop, useThemeChoice } from "@/state/theme";
import { PRIVATE_NAMES, isPrivateKey } from "@/theme/tokens";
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
  const setChoice = useThemeChoice((s) => s.setChoice);
  const setPrivateLook = useThemeChoice((s) => s.setPrivateLook);
  /* Empty for everyone but an account with private looks, and then the walk is the usual three. */
  const unlocked = useExtras((s) => s.looks);
  const pathname = usePathname();
  const still = useReducedMotion();

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const now = theme.key;
  const next = nextStop(now, unlocked);
  const color = next === "light" ? theme.colors.saffron : next === "flower" ? theme.colors.clay : theme.colors.lapis;
  const Glyph = isPrivateKey(next) ? SCENES[next].Icon : null;
  const go = () => (isPrivateKey(next) ? setPrivateLook(next) : setChoice(next));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${isPrivateKey(next) ? PRIVATE_NAMES[next] : NAMES[next]}`}
      onPress={() => switchTheme(now, next, go, still)}
      hitSlop={width < 40 ? 4 : undefined}
      style={({ pressed }) => ({
        width,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 1 : 0.7,
      })}
    >
      {/* Drawn as a component, never called as a function: a glyph may use hooks of its own (18 Dec, a crash walking to Winter palace). */}
      {Glyph ? <Glyph color={color} size={22} /> : <LookIcon look={next as "flower" | "light" | "dark"} color={color} size={22} />}
    </Pressable>
  );
}
