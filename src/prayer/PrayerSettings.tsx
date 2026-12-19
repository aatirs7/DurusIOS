import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Switch, View } from "react-native";

import { Field, Segmented } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { Text } from "@/components/Text";
import { usePrayer } from "@/state/prayer";
import { useTheme } from "@/theme/useTheme";
import { LookPicker } from "@/widgets/LookPicker";
import { hadithWidgetAvailable, liveAvailable, widgetsAvailable } from "@/widgets/sync";

import { canLocate, locate } from "./location";
import { asrFor, METHODS, methodFor } from "./times";

/*
  Prayer times in Settings (owner, 14 Dec): the place, the calculation
  method and Asr reckoning (both follow the country until changed), and the
  Live Activity. Hidden on a build without location support.
*/
export function PrayerSettings() {
  const theme = useTheme();
  const place = usePrayer((s) => s.place);
  const method = usePrayer((s) => s.method);
  const asr = usePrayer((s) => s.asr);
  const live = usePrayer((s) => s.live);
  const { setPlace, setMethod, setAsr, setLive } = usePrayer.getState();
  const [busy, setBusy] = useState(false);
  const [showMethods, setShowMethods] = useState(false);
  if (!canLocate()) return null;
  const sw = { true: theme.colors.lapis, false: theme.colors.rule };
  const m = method ?? methodFor(place?.country);
  const a = asr ?? asrFor(place?.country);
  const label = METHODS.find((x) => x.value === m)?.label ?? m;
  return (
    <Group
      title="Prayer times"
      footer={`Worked out on this phone from where you are. Add the widgets from the Home Screen or Lock Screen: press and hold, then Edit or Customize, and look for Durus.${hadithWidgetAvailable() ? " The Lock Screen also has a daily hadith." : ""}`}
    >
      <LinkRow
        label={place ? place.name : "Use my location"}
        hint={busy ? "Finding where you are" : place ? "Tap to update" : "For prayer times and the widgets"}
        onPress={async () => {
          setBusy(true);
          const r = await locate();
          setBusy(false);
          if ("place" in r) setPlace(r.place);
        }}
      />
      {place ? (
        <>
          <LinkRow label="Method" hint={method ? label : `${label} (usual here)`} onPress={() => setShowMethods((v) => !v)} />
          {showMethods
            ? METHODS.map((x) => (
                <Pressable
                  key={x.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: x.value === m }}
                  onPress={() => {
                    setMethod(x.value === methodFor(place.country) ? null : x.value);
                    setShowMethods(false);
                  }}
                  style={{ paddingVertical: 10 }}
                >
                  <Text color={x.value === m ? "lapis" : "ink"}>{x.label}</Text>
                </Pressable>
              ))
            : null}
          <Field label="Asr" hint={a === "hanafi" ? "Hanafi: when a shadow is twice its length" : "Shafi'i, Maliki, Hanbali: once its length"}>
            <Segmented
              value={a}
              options={[
                { value: "standard", label: "Standard" },
                { value: "hanafi", label: "Hanafi" },
              ]}
              onChange={(v) => setAsr(v === asrFor(place.country) ? null : v)}
            />
          </Field>
          {widgetsAvailable() ? (
            <>
              {/* One row, centred, so the heading, the hint and the swatches are not ruled apart. */}
              <View style={{ alignItems: "center", paddingVertical: 14, gap: 4 }}>
                <Text style={{ textAlign: "center" }}>Widget colors</Text>
                <Text variant="label" color="inkSoft" style={{ textAlign: "center", paddingBottom: 8 }}>
                  For every Durus widget on your Home Screen.
                </Text>
                <LookPicker />
              </View>
              <LinkRow label="Widget studio" hint="Paint your own colors, add effects, choose what shows" onPress={() => router.push("/widgets" as never)} />
            </>
          ) : null}
          {liveAvailable() ? (
            <Field label="Next prayer on the Lock Screen" hint="A Live Activity with a countdown, updated each time you open Durus">
              <Switch value={live} onValueChange={setLive} trackColor={sw} />
            </Field>
          ) : null}
        </>
      ) : null}
    </Group>
  );
}
