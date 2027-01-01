import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { useExtras } from "@/state/extras";
import { usePrayer } from "@/state/prayer";
import { useTheme } from "@/theme/useTheme";

import { canLocate, locate } from "./location";
import { PRAYER_NAMES } from "./times";
import { clock, until, usePrayerDay } from "./usePrayerDay";

/*
  The header line inside the five prayers card in Barakah (owner, 14 Dec):
  the next prayer, its time and how long until it, where. Without a place
  yet, a quiet lapis line asks for the location (it used to be a pill
  floating above the card, which looked messy). On a build without location
  support it shows nothing.
*/
export function PrayerLine() {
  const day = usePrayerDay();
  const theme = useTheme();
  const router = useRouter();
  /* On the owner's phone first (owner, 1 Jan: "push the ota to me"). Drop this to release it. */
  const qibla = useExtras((s) => s.gift?.role === "giver");
  const setPlace = usePrayer((s) => s.setPlace);
  const [state, setState] = useState<"idle" | "busy" | "denied" | "failed">("idle");
  const find = useCallback(async () => {
    setState("busy");
    const r = await locate();
    if ("place" in r) {
      setPlace(r.place);
      setState("idle");
    } else setState(r.error === "denied" ? "denied" : "failed");
  }, [setPlace]);
  /*
    Tapped from an empty prayer widget (durus://barakah?setup=prayer): ask for
    the location straight away instead of leaving them to find the line
    (owner, 14 Dec: the widget sent them here and there was nothing to do).
  */
  const { setup } = useLocalSearchParams<{ setup?: string }>();
  const asked = useRef(false);
  useEffect(() => {
    if (setup !== "prayer" || day || asked.current || !canLocate()) return;
    asked.current = true;
    void find();
  }, [setup, day, find]);
  if (day) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}>
      {/* Wrong town? A tap looks again (owner, 17 Dec). */}
      <Pressable
        style={{ flexShrink: 1 }}
        accessibilityRole="button"
        accessibilityHint="Tap to look up where you are again"
        disabled={state === "busy" || !canLocate()}
        hitSlop={10}
        onPress={() => {
          haptics.select();
          void find();
        }}
      >
        <Text variant="label" color="inkSoft" numberOfLines={1} style={LINE}>
          {`${PRAYER_NAMES[day.next]} at ${clock(day.nextAt)}, ${until(day.nextAt, day.now)}. ${
            state === "busy" ? "Finding where you are" : state === "denied" ? "Location is off in Settings" : state === "failed" ? "Could not find you" : day.place
          }`}
        </Text>
      </Pressable>
      {/* The Qibla finder (owner, 1 Jan: here, where the next prayer is). */}
      {qibla ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Find the Qibla"
        hitSlop={{ top: 10, bottom: 10, left: 4, right: 12 }}
        onPress={() => router.push("/qibla" as never)}
        style={{ flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 13, paddingVertical: 5, paddingHorizontal: 10, backgroundColor: theme.colors.lapisWash }}
      >
        <Svg width={11} height={11} viewBox="0 0 24 24">
          <Path d="M12 2l8 19-8-4.5-8 4.5z" fill={theme.colors.lapis} />
        </Svg>
        <Text variant="label" color="lapis" maxFontSizeMultiplier={1.15} style={{ fontSize: 12, lineHeight: 16 }}>
          Qibla
        </Text>
      </Pressable>
      ) : null}
      </View>
    );
  }
  if (!canLocate()) return null;
  if (state === "denied") {
    return (
      <Pressable accessibilityRole="button" onPress={() => Linking.openSettings()} hitSlop={8}>
        <Text variant="label" color="inkSoft" style={LINE}>
          Location is off for Durus. Turn it on in Settings for prayer times.
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Show prayer times for where you are"
      disabled={state === "busy"}
      hitSlop={10}
      onPress={() => {
        haptics.select();
        void find();
      }}
    >
      {/* Larger than the filled line: it is the one thing to do here until there is a place. */}
      <Text variant="label" color="lapis" style={ASK}>
        {state === "busy" ? "Finding where you are" : state === "failed" ? "Could not find you. Tap to try again" : "Show prayer times"}
      </Text>
    </Pressable>
  );
}

const LINE = { textAlign: "center" as const, fontSize: 12, lineHeight: 16 };
const ASK = { textAlign: "center" as const, fontSize: 15, lineHeight: 20 };
