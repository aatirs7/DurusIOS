import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

import { LOOKS, Look } from "./Hybrid";

/*
  The Garden welcome in the looks the owner is choosing between (13 Dec):
  Bloom and Meadow and three hybrids of them (src/onboarding/Hybrid.tsx, LOOKS).
  In the preview and in Run setup again a row of chips on top switches looks in place.
*/
export type GardenStyle = keyof typeof LOOKS;
export const GARDEN_STYLES: { value: GardenStyle; label: string }[] = [
  { value: "bloomDemo", label: "Bloom" },
  { value: "meadowDemo", label: "Meadow" },
  { value: "meadowCentre", label: "Meadow centred" },
  { value: "bloomGarden", label: "Bloom garden" },
  { value: "meadowBloom", label: "Meadow + bloom" },
];

/* The height the look picker takes at the top. */
export const PICKER_H = 44;

export function Garden({ onDone, look = "bloomDemo", top = 0 }: { onDone: () => void; look?: GardenStyle; top?: number }) {
  return <Look name={LOOKS[look] ? look : "bloomDemo"} onDone={onDone} top={top} />;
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
