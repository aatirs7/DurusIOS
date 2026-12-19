import { Pressable, View } from "react-native";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { space } from "@/theme/layout";
import { WIDGET_LOOKS, WIDGET_SKIES, type WidgetSky } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

import { LookSwatch } from "./Mock";
import { CUSTOM } from "./style";

/*
  The widgets' colours, chosen in the app (owner, 19 Dec: the App Store
  build has no Edit Widget). One choice for every Durus widget. The keys are
  WIDGET_LOOKS's; null is the sky of the hour.
*/
export const LOOK_NAMES: { key: string | null; label: string }[] = [
  { key: null, label: "Sky of the hour" },
  { key: "dawn", label: "Dawn" },
  { key: "midday", label: "Midday" },
  { key: "golden", label: "Golden hour" },
  { key: "sunset", label: "Sunset" },
  { key: "night", label: "Night" },
  { key: "paper", label: "Paper" },
  { key: "ink", label: "Ink" },
  { key: "lapis", label: "Lapis" },
  { key: "rose", label: "Rose" },
  { key: "sage", label: "Sage" },
];

/*
  With `value` given, the picker shows that choice and only reports a tap
  (the widget studio, one design per kind of widget). Without it, it reads
  and writes the shared choice.
*/
export function LookPicker({ size = 38, onPick, value }: { size?: number; onPick?: (key: string | null) => void; value?: string | null }) {
  const theme = useTheme();
  const shared = usePrayer((s) => s.widgetLook ?? null);
  const pick = value === undefined ? shared : value;
  /* Colours painted by hand in the widget studio are none of these. */
  const own = pick === CUSTOM;
  const chosen = own ? null : (LOOK_NAMES.find((l) => l.key === pick) ?? LOOK_NAMES[0]);
  /* The sky of the hour is shown by the hour it is now. */
  const hour = new Date().getHours();
  const nowSky = WIDGET_SKIES[hour < 5 ? 0 : hour < 12 ? 1 : hour < 15 ? 2 : hour < 17 ? 3 : hour < 19 ? 4 : 5];
  return (
    <View style={{ alignItems: "center", gap: space(1) }}>
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(1) }}>
        {LOOK_NAMES.map((l) => {
          const on = !!chosen && l.key === chosen.key;
          const sky: WidgetSky = l.key ? WIDGET_LOOKS[l.key] : nowSky;
          return (
            <Pressable
              key={l.label}
              accessibilityRole="radio"
              accessibilityLabel={l.label}
              accessibilityState={{ selected: on }}
              hitSlop={4}
              onPress={() => {
                haptics.select();
                if (value === undefined) usePrayer.getState().setWidgetLook(l.key);
                onPick?.(l.key);
              }}
              style={{ padding: 3, borderRadius: size, borderWidth: 2, borderColor: on ? theme.colors.lapis : "transparent" }}
            >
              <LookSwatch sky={sky} size={size} />
            </Pressable>
          );
        })}
      </View>
      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
        {chosen ? chosen.label : "Your own colors"}
      </Text>
    </View>
  );
}
