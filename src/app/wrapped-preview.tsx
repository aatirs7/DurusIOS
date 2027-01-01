import { Redirect } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Group, LinkRow } from "@/components/Group";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { SettingsPage } from "@/settings/kit";
import { space } from "@/theme/layout";
import { useMayPreview, useWrappedOpen, type Whose, type WrappedStyle } from "@/wrapped/store";

/* The versions of the wrapped, for the owner to pick from, on their account only. Each row says what it tells and what you do in it. */
type Row = { style: WrappedStyle; label: string; hint: string };
const NEW: Row[] = [
  { style: "garden", label: "The garden", hint: "The first one, back and more to play with. Your numbers, a flower to pick and a wish" },
  { style: "guess", label: "Guess first", hint: "Questions about your year. Pour your guess with a finger, then see the answer" },
  { style: "road", label: "The road", hint: "A walk past the surahs you were in, all in one piece. Pull it along" },
  { style: "kind", label: "What kind of reader are you?", hint: "Drop four colors into a ball of liquid, and it tells you" },
  { style: "doors", label: "Sixteen doors", hint: "One for each day since we launched, with that day behind it" },
];
const BEFORE: Row[] = [
  { style: "tiles", label: "Tiles", hint: "Bright color, and a star made from your numbers" },
  { style: "town", label: "Night town", hint: "Find each page with a lantern" },
  { style: "water", label: "Water", hint: "Hold to pour each number in" },
];
export default function WrappedPreview() {
  const [whose, setWhose] = useState<Whose>("mine");
  if (!useMayPreview()) return <Redirect href="/settings/help" />;
  const rows = (list: Row[]) => list.map((v) => <LinkRow key={v.style} label={v.label} hint={v.hint} chevron={false} onPress={() => useWrappedOpen.setState({ open: true, style: v.style, whose })} />);
  return (
    <SettingsPage title="Preview the wrapped" fallback="/settings/help">
      <Group footer="Each one says something different. You can pick the look of one and the content of another. Only your account can see this.">{rows(NEW)}</Group>
      <Group footer="With both off, it tells your own story.">
        {(["full", "light"] as const).map((k) => {
          const label = k === "full" ? "Show an example with everything in it" : "Show a light year";
          return (
            <View key={k} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(2), paddingVertical: space(1.25) }}>
              <Text style={{ flexShrink: 1 }}>{label}</Text>
              <Switch accessibilityLabel={label} value={whose === k} onValueChange={(on) => setWhose(on ? k : "mine")} />
            </View>
          );
        })}
      </Group>
      <Group footer="The three from before, for comparing.">{rows(BEFORE)}</Group>
    </SettingsPage>
  );
}
