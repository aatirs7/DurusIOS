import { useState } from "react";
import { Linking, Pressable, View } from "react-native";

import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { space } from "@/theme/layout";

import { canLocate, locate } from "./location";
import { PRAYER_NAMES } from "./times";
import { clock, until, usePrayerDay } from "./usePrayerDay";

/*
  The line over the five prayers in Barakah (owner, 14 Dec): the next
  prayer, its time and how long until it, where. Without a place yet, one
  quiet button asks for the location. On a build without location support
  it shows nothing.
*/
export function PrayerLine() {
  const day = usePrayerDay();
  const setPlace = usePrayer((s) => s.setPlace);
  const [state, setState] = useState<"idle" | "busy" | "denied" | "failed">("idle");
  if (day) {
    return (
      <Text variant="label" color="inkSoft" style={{ textAlign: "center", paddingBottom: space(1) }}>
        {`${PRAYER_NAMES[day.next]} at ${clock(day.nextAt)}, ${until(day.nextAt, day.now)}. ${day.place}`}
      </Text>
    );
  }
  if (!canLocate()) return null;
  if (state === "denied") {
    return (
      <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} style={{ paddingBottom: space(1) }}>
        <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
          Location is off for Durus. Turn it on in Settings for prayer times.
        </Text>
      </Pressable>
    );
  }
  return (
    <View style={{ alignItems: "center", paddingBottom: space(1) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Show prayer times for where you are"
        disabled={state === "busy"}
        onPress={async () => {
          haptics.select();
          setState("busy");
          const r = await locate();
          if ("place" in r) {
            setPlace(r.place);
            setState("idle");
          } else setState(r.error === "denied" ? "denied" : "failed");
        }}
      >
        <Glass interactive style={{ borderRadius: 999, paddingVertical: 7, paddingHorizontal: space(1.75), overflow: "hidden" }}>
          <Text variant="label" color="lapis">
            {state === "busy" ? "Finding where you are" : state === "failed" ? "Could not find you. Try again" : "Show prayer times"}
          </Text>
        </Glass>
      </Pressable>
    </View>
  );
}
