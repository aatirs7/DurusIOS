import { Pressable, StyleSheet, View } from "react-native";
import Animated, { Easing, FadeIn, useReducedMotion } from "react-native-reanimated";

import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  The one-time notice that search uses AI (Apple 5.1.2(i)). It waits for the
  first search that would actually go to the AI, then sits quietly at the top
  of the results, never as an alert over the screen. Nothing is sent before
  Continue. "Not now" keeps search on the phone only for this visit, with a
  quiet line to change your mind; the notice comes back next time.

  A plain surface, no glass: the results fade in, and glass does not draw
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
  off: { flexDirection: "row", justifyContent: "center", gap: space(0.75), paddingTop: space(2) },
}));

export function AiNotice({ onContinue, onLater }: { onContinue: () => void; onLater: () => void }) {
  const s = useStyles();
  const still = useReducedMotion();
  return (
    <Animated.View entering={still ? undefined : FadeIn.duration(320).easing(Easing.out(Easing.cubic))} style={s.card}>
      <Text variant="eyebrow" color="lapis">
        Search uses AI
      </Text>
      <Text color="inkSoft">
        To find places in the Quran, Durus sends what you type to an AI service (Google Gemini, or Groq as a backup), never your name or account. The AI only points to ayahs and never gives rulings. The Quran text and translation are never AI.
      </Text>
      {/* Side by side, so the whole card stays above the keyboard. */}
      <View style={s.actions}>
        <View style={{ flex: 1 }}>
          <Button label="Not now" variant="quiet" onPress={onLater} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Continue" onPress={onContinue} />
        </View>
      </View>
    </Animated.View>
  );
}

/* After "Not now": the results below are from the phone alone. */
export function AiOff({ onUse }: { onUse: () => void }) {
  const s = useStyles();
  return (
    <View style={s.off}>
      <Text variant="label" color="inkFaint">
        Searching without AI.
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Use AI for search" onPress={onUse} hitSlop={8}>
        <Text variant="label" color="lapis">
          Use AI
        </Text>
      </Pressable>
    </View>
  );
}
