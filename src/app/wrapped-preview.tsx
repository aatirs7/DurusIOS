import { useState } from "react";
import { View } from "react-native";

import { Group, LinkRow } from "@/components/Group";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { SettingsPage } from "@/settings/kit";
import { space } from "@/theme/layout";
import { useWrappedOpen, type WrappedStyle } from "@/wrapped/store";

/* The versions of the wrapped, for the owner to pick from. Developer rows only (hold the version in About). */
const VERSIONS: { style: WrappedStyle; label: string; hint: string }[] = [
  { style: "tiles", label: "Tiles", hint: "Bold color and star patterns. Ends in a star made from your numbers" },
  { style: "town", label: "Night town", hint: "Move a light to find each page in the dark, and wake the town" },
  { style: "water", label: "Water", hint: "Hold to pour, and the water rises through your number" },
  { style: "garden", label: "Garden", hint: "The first version, from before Fajr to sunrise" },
];

export default function WrappedPreview() {
  const [light, setLight] = useState(false);
  return (
    <SettingsPage title="Preview the wrapped" fallback="/settings/help">
      <Group>
        {VERSIONS.map((v) => (
          <LinkRow key={v.style} label={v.label} hint={v.hint} chevron={false} onPress={() => useWrappedOpen.setState({ open: true, style: v.style, light })} />
        ))}
      </Group>
      <Group footer="Shows what someone who hardly used Durus would see. Off, it uses your own numbers.">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(2), paddingVertical: space(1.25) }}>
          <Text style={{ flexShrink: 1 }}>Show a light year</Text>
          <Switch accessibilityLabel="Show a light year" value={light} onValueChange={setLight} />
        </View>
      </Group>
    </SettingsPage>
  );
}
