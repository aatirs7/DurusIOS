import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Breath } from "@/components/Breath";
import { EdgeFade } from "@/components/EdgeFade";
import { Glass } from "@/components/Glass";
import { GroupGlass } from "@/components/Group";
import { Text } from "@/components/Text";
import { db } from "@/data/client";
import { syncReminders } from "@/data/reminders";
import { getSettingsFor, updateSettings } from "@/data/settings";
import { requestPermission } from "@/lib/notifications";
import { useSession } from "@/state/session";
import { pendingCount } from "@/sync/engine";
import { MARGIN, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

/*
  The pieces every Settings page shares: the page itself, the profile's
  settings with the one way to change them, and the reminder permission step.
  The hub (app/settings.tsx) and each page under app/settings/ use these, so
  none of them carries its own copy.
*/

/*
  A Settings page on the app's own ground (Breath: the washes in Light and
  Dark, the garden in Flower), its groups on glass, Back floating on glass,
  and everything drawn in one pass (the owner, 14 Dec 2026: Settings should
  look like the rest of Durus, not a stock list).

  `hub` is the Settings hub: the title sits small in the bar beside Back, the
  garden keeps its meadow and petals, and nothing scrolls under a fade. The
  pages behind it keep a large title and a calm ground.
*/
export function SettingsPage({
  title,
  fallback,
  hub = false,
  children,
}: {
  title: string;
  /* Where Back goes when there is nothing to go back to. */
  fallback: Href;
  hub?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  /* The paper fades only match a plain ground; the Flower sky has no single colour to fade to. */
  const fades = !hub && theme.key !== "flower";
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.paper }}>
      <Breath calm={!hub} />
      <GroupGlass.Provider value>
        <ScrollView
          /* A page that fits stays still; one that does not (a small phone, large text) still scrolls. */
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: insets.top + (hub ? 56 : 60),
            paddingBottom: insets.bottom + (hub ? space(1) : space(6)),
            paddingHorizontal: MARGIN,
            gap: hub ? space(2.5) : space(3),
          }}
          showsVerticalScrollIndicator={false}
        >
          {hub ? null : (
            <Text variant="pageTitle" accessibilityRole="header" style={{ textAlign: "center", fontSize: 30, lineHeight: 36 }}>
              {title}
            </Text>
          )}
          {children}
        </ScrollView>
      </GroupGlass.Provider>
      {fades ? <EdgeFade edge="top" height={insets.top + 64} /> : null}
      {fades ? <EdgeFade edge="bottom" height={insets.bottom + 36} /> : null}
      {hub ? (
        <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 6, left: 0, right: 0, height: 40, alignItems: "center", justifyContent: "center" }}>
          <Text accessibilityRole="header" style={{ fontFamily: FONTS.uiMedium, fontSize: 17, lineHeight: 22 }}>
            {title}
          </Text>
        </View>
      ) : null}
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
