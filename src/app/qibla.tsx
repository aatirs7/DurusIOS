import { useEffect, useState } from "react";
import { Linking, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackBar } from "@/components/BackBar";
import { Breath } from "@/components/Breath";
import { GlassButton } from "@/components/Glass";
import { Text } from "@/components/Text";
import { canLocate, locate } from "@/prayer/location";
import { atKaaba, pointName, qiblaFrom } from "@/prayer/qibla";
import { QiblaDial } from "@/prayer/QiblaDial";
import { useQibla } from "@/prayer/useQibla";
import { usePrayer } from "@/state/prayer";
import { MARGIN, space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

/* The Qibla finder (owner, 1 Jan 2027), opened from the next prayer's line in Barakah. */
export default function QiblaPage() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const place = usePrayer((s) => s.place);
  const setPlace = usePrayer((s) => s.setPlace);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  const bearing = place ? qiblaFrom(place) : null;
  const near = place ? atKaaba(place) : false;
  const q = useQibla(near ? null : bearing);
  const { turnAt, northAt, state, turn, facing } = q;
  const on = state === "on";

  /* No compass: north at the top, and the Kaaba where it lies from it. */
  useEffect(() => {
    if (state !== "none" || bearing === null) return;
    turnAt.value = bearing;
    northAt.value = 0;
  }, [state, bearing, turnAt, northAt]);

  const find = async () => {
    if (denied) {
      void Linking.openSettings();
      return;
    }
    setBusy(true);
    const r = await locate();
    setBusy(false);
    if ("place" in r) setPlace(r.place);
    else setDenied(r.error === "denied");
  };

  const size = Math.min(width - MARGIN * 2, 360, height * 0.46);
  const where = bearing === null ? "" : `${Math.round(bearing)}° ${pointName(bearing)}`;
  const say = facing ? "You are facing the Qibla" : on ? "Turn until the ring closes" : state === "none" ? "This device has no compass" : "Finding north";
  /* An unsure compass is said even when lined up: that is when it matters. */
  const hint = !on
    ? state === "none"
      ? "Use the direction above with any compass."
      : " "
    : q.unsure
      ? "Your compass is unsure. Move the phone in a figure eight, away from metal."
      : q.rough
        ? "Close, but may be a few degrees off until your location is found."
        : facing
          ? " "
          : "Hold the phone flat, away from metal.";

  return (
    <View style={{ flex: 1, overflow: "hidden", backgroundColor: theme.colors.paper }}>
      <Breath calm words="page" />
      <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + space(2), paddingHorizontal: MARGIN }}>
        <BackBar fallback="/barakah" />
        <View style={{ alignItems: "center", gap: space(0.5) }}>
          <Text variant="pageTitle">Qibla</Text>
          {place ? (
            <Text bare color="inkSoft" numberOfLines={1} style={{ textAlign: "center" }}>
              {near ? place.name : `${where} from ${place.name}`}
            </Text>
          ) : null}
        </View>

        {!place || near ? (
          <View style={{ flex: 1, justifyContent: "center", gap: space(3) }}>
            <Text style={{ textAlign: "center" }}>
              {near
                ? "You are in Makkah. Face the Kaaba itself, or follow the signs where you are."
                : !canLocate()
                  ? "The Qibla finder needs the newest version of Durus from the App Store."
                  : denied
                    ? "Location is off for Durus. Turn it on in Settings to find the Qibla."
                    : "Durus needs to know where you are to find the Qibla."}
            </Text>
            {!near && canLocate() ? <GlassButton primary disabled={busy} label={busy ? "Finding where you are" : denied ? "Open Settings" : "Use my location"} onPress={find} /> : null}
          </View>
        ) : (
          <>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <QiblaDial size={size} turnAt={turnAt} northAt={northAt} on={on} facing={facing}>
                <Text variant="numeral" color={facing ? "verdigris" : "ink"} maxFontSizeMultiplier={1.1} style={{ fontSize: 60, lineHeight: 66, textAlign: "center" }}>
                  {on ? `${Math.abs(turn)}°` : state === "none" ? `${Math.round(bearing!)}°` : " "}
                </Text>
                <Text color={facing ? "verdigris" : "inkSoft"} maxFontSizeMultiplier={1.2} style={{ textAlign: "center" }}>
                  {facing ? "Lined up" : on ? (turn > 0 ? "to your right" : "to your left") : state === "none" ? pointName(bearing!) : " "}
                </Text>
              </QiblaDial>
            </View>
            <View accessible accessibilityLiveRegion="polite" style={{ minHeight: 92, alignItems: "center", gap: space(0.75) }}>
              <Text color={facing ? "verdigris" : "ink"} style={{ fontSize: 20, lineHeight: 26, textAlign: "center" }}>
                {say}
              </Text>
              <Text bare variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                {hint}
              </Text>
            </View>
          </>
        )}
      </View>
    </View>
  );
}
