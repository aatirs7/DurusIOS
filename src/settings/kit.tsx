import { useFocusEffect, useRouter, type Href } from "expo-router";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode, type Ref } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Breath } from "@/components/Breath";
import { Glass } from "@/components/Glass";
import { GroupGlass } from "@/components/Group";
import { Text } from "@/components/Text";
import { db } from "@/data/client";
import { syncReminders } from "@/data/reminders";
import { getSettingsFor, updateSettings } from "@/data/settings";
import { requestPermission } from "@/lib/notifications";
import { SYSTEM_SETTINGS } from "@/lib/platformWords";
import { useSession } from "@/state/session";
import { pendingCount } from "@/sync/engine";
import { MARGIN, space } from "@/theme/layout";
import { isPrivateKey, withAlpha } from "@/theme/tokens";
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
  Dark, the garden in Flower), its groups on glass, and everything drawn in
  one pass (the owner, 14 Dec 2026: Settings should look like the rest of
  Durus, not a stock list).

  Built like the tabs and the adhkar page: a bar at the top holds Back on
  glass and the title, and the page scrolls in the space below it, so
  nothing runs up under the status bar and no paper band covers the ground.
  Every page keeps a calm ground, the hub too: only the look's own sky, with
  no meadow or skyline behind the words (owner, 26 Dec: "for all themes make
  sure settings is visible"). A private look also gets a wash of its own
  paper color, since several skies are too pale or too bright for small text.
*/
export const BAR_H = 52;

/* True inside the hub, where a page's settings open in place under its row (owner, 18 Dec: no new page for each section). */
export const Embedded = createContext(false);

export function SettingsPage({
  title,
  fallback,
  hub = false,
  children,
  scrollRef,
}: {
  title: string;
  /* Where Back goes when there is nothing to go back to. */
  fallback: Href;
  hub?: boolean;
  children: ReactNode;
  /* The hub's scroll, so it can bring an opened section into view. */
  scrollRef?: Ref<ScrollView>;
}) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const embedded = useContext(Embedded);
  /* In the hub: only what the page holds, no bar and no scroll of its own. */
  if (embedded && !hub)
    return (
      <GroupGlass.Provider value>
        <View style={{ gap: space(2), paddingTop: space(1), paddingBottom: space(1) }}>{children}</View>
      </GroupGlass.Provider>
    );
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.paper }}>
      <Breath calm />
      {isPrivateKey(theme.key) ? <View testID="settings-wash" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(theme.colors.paper, 0.6) }]} /> : null}
      <View style={{ height: insets.top + BAR_H, paddingTop: insets.top + 6, paddingHorizontal: MARGIN, flexDirection: "row", alignItems: "flex-start" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        >
          <Glass interactive style={{ height: 40, borderRadius: 20, paddingLeft: 10, paddingRight: 16, flexDirection: "row", alignItems: "center", gap: 4, overflow: "hidden" }}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d="M15 5l-7 7 7 7" stroke={theme.colors.lapis} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Text color="lapis">Back</Text>
          </Glass>
        </Pressable>
        <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 6, left: 0, right: 0, height: 40, alignItems: "center", justifyContent: "center" }}>
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ fontFamily: FONTS.uiMedium, fontSize: 17, lineHeight: 22, maxWidth: "50%" }}>
            {title}
          </Text>
        </View>
      </View>
      <GroupGlass.Provider value>
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          /* A page that fits stays still; one that does not (a small phone, large text) still scrolls. */
          alwaysBounceVertical={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: space(1),
            paddingBottom: insets.bottom + (hub ? space(1) : space(4)),
            paddingHorizontal: MARGIN,
            gap: hub ? space(2) : space(3),
          }}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </GroupGlass.Provider>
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
        `Durus cannot schedule reminders until notifications are allowed for it in ${SYSTEM_SETTINGS}.`,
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
  /* Plain words (owner, 16 Dec: "Everything here has been sent" was unclear). */
  if (pending === 0) return "Progress saved to your account.";
  return pending === 1 ? "1 lesson answer still to save to your account." : `${pending} lesson answers still to save to your account.`;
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
