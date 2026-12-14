import { Linking, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useReducedMotion } from "react-native-reanimated";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  Shown above the results when a search sounds like someone thinking about
  ending their life or hurting themselves (src/lib/crisis.ts). The ayahs
  still follow; this points to people who can help now. Plain words, no
  ruling, nothing sent anywhere. Find a Helpline lists free, confidential
  lines by country; 988 is the US line (call or text).

  A plain surface like the AI notice: it fades in, and glass does not draw
  under an animated opacity.
*/

const useStyles = makeStyles((t) => ({
  card: {
    marginTop: space(2),
    marginHorizontal: space(0.5),
    padding: space(2),
    gap: space(1),
    borderRadius: 20,
    backgroundColor: t.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.colors.rule,
  },
  actions: { flexDirection: "row", gap: space(1), paddingTop: space(0.5) },
}));

export function CrisisCard() {
  const s = useStyles();
  const still = useReducedMotion();
  return (
    <Animated.View entering={still ? undefined : FadeIn.duration(320).easing(Easing.out(Easing.cubic))} style={s.card} accessibilityRole="summary">
      <Text variant="eyebrow" color="lapis">
        You are not alone
      </Text>
      <Text color="inkSoft">
        If you are thinking about ending your life or hurting yourself, please talk to someone now. Free, confidential help is there day and night. If you are in danger right now, call your local emergency number.
      </Text>
      <View style={s.actions}>
        <View style={{ flex: 1 }}>
          <Button label="Call 988 (US)" variant="quiet" onPress={() => void Linking.openURL("tel:988")} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Find a helpline" onPress={() => void Linking.openURL("https://findahelpline.com")} />
        </View>
      </View>
    </Animated.View>
  );
}
