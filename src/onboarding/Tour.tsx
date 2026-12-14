import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

import { CardsLook, SheetLook, WindowLook } from "./Garden";
import { BloomLook, MeadowLook, PetalsLook } from "./Quiet";

/*
  The Garden welcome in six looks, for the owner to choose from (13 Dec).
  The first three carry each tab's live demo; the last three are quiet: the
  garden, the words and a few small things, no demo. In the preview and in
  Run setup again a row of chips sits on top to switch looks in place.
*/
export type GardenStyle = "window" | "sheet" | "cards" | "bloom" | "meadow" | "petals";
export const GARDEN_STYLES: { value: GardenStyle; label: string }[] = [
  { value: "window", label: "Window" },
  { value: "sheet", label: "Sheet" },
  { value: "cards", label: "Cards" },
  { value: "bloom", label: "Bloom" },
  { value: "meadow", label: "Meadow" },
  { value: "petals", label: "Petals" },
];

/* The height the look picker takes at the top. */
export const PICKER_H = 44;

export function Garden({ onDone, look = "window", top = 0 }: { onDone: () => void; look?: GardenStyle; top?: number }) {
  const props = { onDone, top };
  if (look === "sheet") return <SheetLook {...props} />;
  if (look === "cards") return <CardsLook {...props} />;
  if (look === "bloom") return <BloomLook {...props} />;
  if (look === "meadow") return <MeadowLook {...props} />;
  if (look === "petals") return <PetalsLook {...props} />;
  return <WindowLook {...props} />;
}

/* A row of glass chips over the top of the tour; the chosen look is the lapis one. */
export function LookPicker({ value, onChange, extra }: { value: GardenStyle; onChange: (v: GardenStyle) => void; extra?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", top: insets.top + space(0.5), left: 0, right: 0, height: PICKER_H - space(0.5) }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: MARGIN, gap: space(0.75), alignItems: "center" }}>
        {extra}
        {GARDEN_STYLES.map((x) => {
          const on = x.value === value;
          return (
            <Pressable
              key={x.value}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${x.label} look`}
              onPress={() => {
                if (on) return;
                haptics.select();
                onChange(x.value);
              }}
            >
              <Glass interactive primary={on} style={{ borderRadius: 15, height: 30, paddingHorizontal: space(1.5), justifyContent: "center", overflow: "hidden" }}>
                <Text style={{ fontFamily: FONTS.uiMedium, fontSize: 13, color: on ? theme.colors.paper : theme.colors.ink }}>{x.label}</Text>
              </Glass>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
