import { useAuth, useUser } from "@clerk/clerk-expo";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { Field, Segmented } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { Text } from "@/components/Text";
import { canLocate } from "@/prayer/location";
import { SettingsPage, syncLine, useFocusTick } from "@/settings/kit";
import { usePrefs } from "@/state/prefs";
import { useSession } from "@/state/session";
import { useThemeChoice, type ThemeChoice } from "@/state/theme";
import { RADIUS, space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { makeStyles, useTheme } from "@/theme/useTheme";

const useStyles = makeStyles((t) => ({
  card: {
    borderRadius: 20,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.rule,
    paddingHorizontal: space(2),
    paddingTop: space(2),
    paddingBottom: space(0.5),
  },
  name: { fontFamily: FONTS.uiMedium, fontSize: 22, color: t.colors.ink, paddingVertical: 0 },
  account: { paddingVertical: space(1.5), gap: space(0.25) },
  signedOut: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space(1.5), gap: space(2) },
  pill: { borderRadius: RADIUS.pill, backgroundColor: t.colors.lapisWash, paddingVertical: space(1), paddingHorizontal: space(2) },
  rule: { height: 1, backgroundColor: t.colors.rule },
}));

/*
  Settings, the hub (the owner, 14 Dec 2026: the long page was confusing and
  slow to scroll). It fits on one screen: who you are, the theme, and six
  rows that each open a short page of their own under app/settings/. Small
  enough to draw in one pass, so nothing arrives a frame late.
*/
export default function SettingsHub() {
  const s = useStyles();
  const theme = useTheme();
  const router = useRouter();
  const profileId = useSession((st) => st.activeProfileId);
  const themeChoice = useThemeChoice((st) => st.choice);
  const setThemeChoice = useThemeChoice((st) => st.setChoice);
  const name = usePrefs((st) => st.name);
  const setName = usePrefs((st) => st.setName);
  const [nameDraft, setNameDraft] = useState(name);
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  /* Fresh each time the hub is back in view, so the sync line is current after Sync now. */
  const tick = useFocusTick();

  if (profileId === null) return null;

  return (
    <SettingsPage title="Settings" fallback="/today">
      <View style={s.card}>
        <TextInput
          value={nameDraft}
          onChangeText={setNameDraft}
          onEndEditing={() => setName(nameDraft)}
          placeholder="Your name"
          placeholderTextColor={theme.colors.inkFaint}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          maxLength={40}
          accessibilityLabel="Your name"
          accessibilityHint="For the greeting on Search"
          style={s.name}
        />
        <Text variant="label" color="inkFaint">
          For the greeting on Search
        </Text>
        <View style={[s.rule, { marginTop: space(1.5) }]} />
        {isSignedIn ? (
          <View style={s.account}>
            <Text color="inkSoft" numberOfLines={1}>
              {user?.primaryEmailAddress?.emailAddress ?? "Signed in"}
            </Text>
            <Text variant="label" color="inkFaint">
              {syncLine(profileId, tick)}
            </Text>
          </View>
        ) : (
          <View style={s.signedOut}>
            <Text variant="label" color="inkSoft" style={{ flex: 1 }}>
              Your progress lives only on this phone.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/sign-in")}
              style={({ pressed }) => [s.pill, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Text color="lapis">Sign in</Text>
            </Pressable>
          </View>
        )}
        <View style={s.rule} />
        <Field label="Theme">
          <Segmented<ThemeChoice>
            value={themeChoice}
            options={[
              { value: "flower", label: "Flower" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
              { value: "system", label: "System" },
            ]}
            onChange={setThemeChoice}
          />
        </Field>
      </View>

      <Group>
        <LinkRow label="Learning" tone="ink" onPress={() => router.push("/settings/learning")} />
        <LinkRow label="Reminders" tone="ink" onPress={() => router.push("/settings/reminders")} />
        {canLocate() ? <LinkRow label="Prayer times" tone="ink" onPress={() => router.push("/settings/prayer")} /> : null}
        <LinkRow label="This phone" tone="ink" onPress={() => router.push("/settings/phone")} />
        <LinkRow label="Account and data" tone="ink" onPress={() => router.push("/settings/account")} />
        <LinkRow label="About and help" tone="ink" onPress={() => router.push("/settings/help")} />
      </Group>
    </SettingsPage>
  );
}
