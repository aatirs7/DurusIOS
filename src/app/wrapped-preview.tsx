import { Redirect } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Group, LinkRow } from "@/components/Group";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { SettingsPage } from "@/settings/kit";
import { space } from "@/theme/layout";
import { useLookOpen, useMayPreview, type LookName, type Whose } from "@/wrapped/store";

/* The new looks of the wrapped, for the owner to pick from, on their account only. */
const LOOKS: { look: LookName; label: string; hint: string }[] = [
  { look: "paper", label: "Cut paper", hint: "Layers of colored paper with light behind. Each page takes you through the opening" },
  { look: "silk", label: "Silk", hint: "Long folds of cloth that slide and catch the light" },
  { look: "marble", label: "Marbled paint", hint: "Ink on water. Each page opens as a drop in the last one" },
  { look: "glass", label: "Colored glass", hint: "A window of stars that lights up pane by pane, with sun moving across it" },
  { look: "glow", label: "Glow", hint: "Pools of colored light that melt together, with the largest words" },
];
export default function WrappedPreview() {
  const [whose, setWhose] = useState<Whose>("mine");
  if (!useMayPreview()) return <Redirect href="/settings/help" />;
  return (
    <SettingsPage title="Preview the wrapped" fallback="/settings/help">
      <Group footer="Tap to go on, and hold and drag to play with the picture. Only your account can see this.">
        {LOOKS.map((v) => (
          <LinkRow key={v.look} label={v.label} hint={v.hint} chevron={false} onPress={() => useLookOpen.setState({ look: v.look, whose })} />
        ))}
      </Group>
      <Group footer="With both off, it tells your own story.">
        {(["full", "light"] as const).map((k) => {
          const label = k === "full" ? "Show an example with every page" : "Show a light year";
          return (
            <View key={k} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(2), paddingVertical: space(1.25) }}>
              <Text style={{ flexShrink: 1 }}>{label}</Text>
              <Switch accessibilityLabel={label} value={whose === k} onValueChange={(on) => setWhose(on ? k : "mine")} />
            </View>
          );
        })}
      </Group>
    </SettingsPage>
  );
}
