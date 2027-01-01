import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { usePrayer } from "@/state/prayer";
import { useTheme } from "@/theme/useTheme";

import { canLocate, locate } from "./location";
import { PRAYER_NAMES } from "./times";
import { clock, until, usePrayerDay } from "./usePrayerDay";

/*
  The header line inside the five prayers card in Barakah (owner, 14 Dec):
  the next prayer, its time and how long until it, where, and the Qibla
  finder. There is nothing to switch on (owner, 1 Jan: "just make it default,
  remove the show option"): the first time Barakah is opened the phone asks
  for the location by itself. On a build without location support it shows
  nothing.
*/
export function PrayerLine() {
  const day = usePrayerDay();
  const theme = useTheme();
  const router = useRouter();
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
  /* Each time Barakah comes up without a place: iOS asks once, and after that this only looks. An empty prayer widget opens Barakah for the same reason. */
  const hydrated = usePrayer((s) => s._hydrated);
  const has = usePrayer((s) => s.place !== null);
  const looking = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!hydrated || has || looking.current || !canLocate()) return;
      looking.current = true;
      void find().finally(() => {
        looking.current = false;
      });
    }, [hydrated, has, find]),
  );
  /* The Qibla finder (owner, 1 Jan: here, where the next prayer is). */
  const qibla = (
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
  );
  if (day) {
    return (
      <View style={ROW}>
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
        {qibla}
      </View>
    );
  }
  if (!canLocate()) return null;
  const off = state === "denied";
  return (
    <View style={ROW}>
      <Pressable
        style={{ flexShrink: 1 }}
        accessibilityRole="button"
        disabled={!off && state !== "failed"}
        hitSlop={10}
        onPress={() => {
          haptics.select();
          if (off) void Linking.openSettings();
          else void find();
        }}
      >
        <Text variant="label" color="inkSoft" style={LINE}>
          {off ? "Turn on location in Settings for prayer times" : state === "failed" ? "Could not find you. Tap to try again" : "Finding where you are"}
        </Text>
      </Pressable>
      {qibla}
    </View>
  );
}

const ROW = { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8 };
const LINE = { textAlign: "center" as const, fontSize: 12, lineHeight: 16 };
