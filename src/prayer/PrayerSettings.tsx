import { useState } from "react";
import { Alert, Pressable, View } from "react-native";

import { adhanAvailable, remindersAvailable, sendTestAlert } from "@/lib/notifications";
import { PRAYER_PLACE_HINT, prayerFooter, SYSTEM_SETTINGS } from "@/lib/platformWords";
import { Field, Segmented } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { Switch } from "@/components/Switch";
import { Text } from "@/components/Text";
import { reminderSwitch } from "@/settings/kit";
import { usePrayer } from "@/state/prayer";
import { useTheme } from "@/theme/useTheme";
import { hadithWidgetAvailable, liveAvailable } from "@/widgets/sync";

import { canLocate, locate } from "./location";
import { ALL_FIVE, type AlertSound } from "./alerts";
import { asrFor, METHODS, methodFor, PRAYER_NAMES } from "./times";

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
      footer={prayerFooter(hadithWidgetAvailable())}
    >
      <LinkRow
        label={place ? place.name : "Use my location"}
        hint={busy ? "Finding where you are" : place ? "Tap to update" : PRAYER_PLACE_HINT}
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
          {remindersAvailable() ? <PrayerAlerts /> : null}
          {liveAvailable() ? (
            <Field label="Next prayer on the Lock Screen" hint="A countdown, updated each time you open Durus">
              <Switch value={live} onValueChange={setLive} trackColor={sw} />
            </Field>
          ) : null}
        </>
      ) : null}
    </Group>
  );
}

/* An alert at each prayer (src/prayer/alerts.ts): on or off, what it sounds like, and for which prayers. */
function PrayerAlerts() {
  const theme = useTheme();
  const on = usePrayer((s) => s.alerts) ?? false;
  const kept = usePrayer((s) => s.alertSound) ?? "adhan";
  const sound: AlertSound = kept === "adhan" && !adhanAvailable() ? "phone" : kept;
  const prayers = usePrayer((s) => s.alertPrayers) ?? ALL_FIVE;
  const { setAlerts, setAlertSound, setAlertPrayers } = usePrayer.getState();
  return (
    <>
      <Field label="Prayer alerts" hint="When each prayer comes in">
        <Switch value={on} onValueChange={reminderSwitch(setAlerts)} trackColor={{ true: theme.colors.lapis, false: theme.colors.rule }} />
      </Field>
      {on ? (
        <>
          <Field label="Sound">
            <Segmented
              value={sound}
              options={[...(adhanAvailable() ? [{ value: "adhan" as AlertSound, label: "Adhan" }] : []), { value: "phone" as AlertSound, label: "Phone" }, { value: "none" as AlertSound, label: "None" }]}
              onChange={setAlertSound}
            />
          </Field>
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10 }}>
            {ALL_FIVE.map((p) => {
              const has = prayers.includes(p);
              return (
                <Pressable
                  key={p}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: has }}
                  accessibilityLabel={`Alert for ${PRAYER_NAMES[p]}`}
                  hitSlop={8}
                  onPress={() => setAlertPrayers(has ? prayers.filter((x) => x !== p) : [...prayers, p].sort())}
                  style={{ minHeight: 32, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: has ? theme.colors.lapis : "transparent" }}
                >
                  <Text color={has ? "lapis" : "inkFaint"}>{PRAYER_NAMES[p]}</Text>
                </Pressable>
              );
            })}
          </View>
          <LinkRow
            label="Hear it now"
            chevron={false}
            onPress={async () => {
              const ok = await sendTestAlert(sound);
              Alert.alert(ok ? "On its way" : "Could not schedule", ok ? "It will arrive in about five seconds." : `Notifications are not allowed for Durus. Turn them on in ${SYSTEM_SETTINGS}.`);
            }}
          />
        </>
      ) : null}
    </>
  );
}
