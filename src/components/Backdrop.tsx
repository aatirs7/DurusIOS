import { requireOptionalNativeModule } from "expo-modules-core";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { makeStyles } from "@/theme/useTheme";

/*
  The heavy blur behind a card that opens over the page (the owner's ask,
  4 Dec 2026: the page outside an opened ayah should be super blurred).

  expo-blur is native and arrived in build 15; an over-the-air update can
  land on builds 12 to 14 without it, so there the page is covered by a
  denser tint instead, never a crash.
*/

let blur: typeof import("expo-blur") | null | undefined;
function loadBlur() {
  if (blur !== undefined) return blur;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    blur = requireOptionalNativeModule("ExpoBlur") ? (require("expo-blur") as typeof import("expo-blur")) : null;
  } catch {
    blur = null;
  }
  return blur;
}

const useStyles = makeStyles((t) => ({
  tint: { backgroundColor: t.dark ? "rgba(8,10,16,0.35)" : "rgba(20,30,60,0.12)" },
  dense: { backgroundColor: t.dark ? "rgba(8,10,16,0.86)" : "rgba(230,232,240,0.9)" },
}));

export function Backdrop({ onPress, dark, children }: { onPress: () => void; dark: boolean; children?: ReactNode }) {
  const s = useStyles();
  const B = loadBlur();
  return (
    <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onPress}>
      {B ? (
        <>
          <B.BlurView intensity={100} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.tint]} />
        </>
      ) : (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.dense]} />
      )}
      {children}
    </Pressable>
  );
}
