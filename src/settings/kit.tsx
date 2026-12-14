import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { EdgeFade } from "@/components/EdgeFade";
import { Glass } from "@/components/Glass";
import { Text } from "@/components/Text";
import { db } from "@/data/client";
import { syncReminders } from "@/data/reminders";
import { getSettingsFor, updateSettings } from "@/data/settings";
import { requestPermission } from "@/lib/notifications";
import { useSession } from "@/state/session";
import { pendingCount } from "@/sync/engine";
import { MARGIN, space } from "@/theme/layout";
import { useTheme } from "@/theme/useTheme";

/*
  The pieces every Settings page shares: the page itself, the profile's
  settings with the one way to change them, and the reminder permission step.
  The hub (app/settings.tsx) and each page under app/settings/ use these, so
  none of them carries its own copy.
*/

/*
  A Settings page: paper running edge to edge under soft fades, Back floating
  on glass, a centred title, and everything drawn in one pass.
*/
export function SettingsPage({
  title,
  fallback,
  children,
}: {
  title: string;
  /* Where Back goes when there is nothing to go back to. */
  fallback: Href;
  children: ReactNode;
}) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.paper }}>
      <ScrollView
        /* A page that fits stays still; one that does not (a small phone, large text) still scrolls. */
        alwaysBounceVertical={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 60,
          paddingBottom: insets.bottom + space(6),
          paddingHorizontal: MARGIN,
          gap: space(3),
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text variant="pageTitle" style={{ textAlign: "center", fontSize: 30, lineHeight: 36 }}>
          {title}
        </Text>
        {children}
      </ScrollView>
      <EdgeFade edge="top" height={insets.top + 64} />
      <EdgeFade edge="bottom" height={insets.bottom + 36} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        style={{ position: "absolute", top: insets.top + 6, left: MARGIN }}
      >
        <Glass interactive style={{ height: 40, borderRadius: 20, paddingLeft: 10, paddingRight: 16, flexDirection: "row", alignItems: "center", gap: 4, overflow: "hidden" }}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path d="M15 5l-7 7 7 7" stroke={theme.colors.lapis} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
          <Text color="lapis">Back</Text>
        </Glass>
      </Pressable>
    </View>
  );
}

export type SettingsPatch = Parameters<typeof updateSettings>[2];

/*
  The active profile's settings and the one way to change them. Read again
  whenever the page comes back into view, because a drill opened from here
  (Find my speed) writes to them too.
*/
export function useSettingsConfig() {
  const profileId = useSession((st) => st.activeProfileId);
  const [config, setConfig] = useState(() => (profileId === null ? null : getSettingsFor(db, profileId)));
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      if (profileId !== null) setConfig(getSettingsFor(db, profileId));
    }, [profileId]),
  );

  const patch = useCallback(
    (next: SettingsPatch) => {
      if (profileId === null) return;
      const updated = updateSettings(db, profileId, next);
      setConfig(updated);
      /* Any change to a reminder field invalidates the scheduled window. */
      void syncReminders(db, profileId);
    },
    [profileId],
  );

  return { profileId, config, patch };
}

/* Switch track colours, the same on every page. */
export function useSwitchColors() {
  const theme = useTheme();
  return { true: theme.colors.lapis, false: theme.colors.rule };
}

/*
  Wraps a reminder switch. Permission is asked here and nowhere else. iOS
  gives exactly one chance, so it is spent on an explicit toggle.
*/
export const reminderSwitch = (apply: (on: boolean) => void) => async (next: boolean) => {
  if (next) {
    const granted = await requestPermission();
    if (!granted) {
      Alert.alert(
        "Notifications are off",
        "Durus cannot schedule reminders until notifications are allowed for it in iOS Settings.",
      );
      return;
    }
  }
  apply(next);
};

/* 12 hour labels, because a reminder time is read, not calculated. */
export function hourLabel(h: number): string {
  const suffix = h < 12 ? "am" : "pm";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${suffix}`;
}

/*
  The sync line. Deliberately plain: no relative-time library, no colour, and
  no count when there is nothing to say. The tick only forces a fresh read.
*/
export function syncLine(profileId: number, _tick: number): string {
  const pending = pendingCount(profileId);
  if (pending === 0) return "Everything here has been sent.";
  return pending === 1
    ? "1 answer has not been sent yet."
    : `${pending} answers have not been sent yet.`;
}

/* A number that goes up each time the page comes back into view, for lines
   that read live state (the sync line) and would otherwise go stale. */
export function useFocusTick(): number {
  const [tick, setTick] = useState(0);
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      setTick((n) => n + 1);
    }, []),
  );
  return tick;
}
