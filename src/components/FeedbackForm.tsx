import { useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { FEEDBACK_MOST, sendFeedback, type FeedbackKind } from "@/lib/feedback";
import { space } from "@/theme/layout";
import { withAlpha, type Hex } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

/*
  Writing to Durus without leaving it (owner, 1 Jan 2027): on the last page of
  What's new, and from Settings. In the colors of the page it is on.
*/
export const FEEDBACK_WORDS: Record<FeedbackKind, { title: string; hint: string; field: string }> = {
  idea: { title: "Suggest a feature", hint: "What do you wish Durus had?", field: "I wish Durus had…" },
  problem: { title: "Report a problem", hint: "What happened, and what were you doing just before?", field: "What happened…" },
};

export type FeedbackColors = { ink: Hex; soft: Hex; field: string; rule: string; button: Hex; buttonInk: Hex };

export function FeedbackForm({ kind, colors: c, onDone, titled = true }: { kind: FeedbackKind; colors: FeedbackColors; onDone: () => void; titled?: boolean }) {
  const words = FEEDBACK_WORDS[kind];
  const [text, setText] = useState("");
  const [state, setState] = useState<"write" | "busy" | "sent" | "failed">("write");
  const ready = text.trim().length > 1 && state !== "busy";
  const send = async () => {
    if (!ready) return;
    haptics.select();
    setState("busy");
    const ok = await sendFeedback(kind, text);
    setState(ok ? "sent" : "failed");
  };
  const button = (label: string, onPress: () => void, on = true) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !on }} disabled={!on} onPress={onPress} style={{ alignSelf: "stretch", minHeight: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.button : withAlpha(c.button, 0.35) }}>
      {state === "busy" ? (
        <ActivityIndicator color={c.ink} />
      ) : (
        <Text maxFontSizeMultiplier={1.15} style={{ color: c.buttonInk, fontFamily: FONTS.uiMedium, fontSize: 17 }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
  const head = { color: c.ink, fontFamily: FONTS.uiMedium, fontSize: 32, lineHeight: 38, letterSpacing: -0.7, textAlign: "center" } as const;
  const line = { color: c.soft, fontSize: 17, lineHeight: 24, textAlign: "center" } as const;

  if (state === "sent")
    return (
      <View style={{ gap: space(3) }}>
        <View accessibilityLiveRegion="polite" style={{ gap: space(1) }}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={head}>
            Thank you
          </Text>
          <Text maxFontSizeMultiplier={1.15} style={line}>
            {kind === "idea" ? "Your idea is with us." : "Your report is with us."}
          </Text>
        </View>
        {button("Done", onDone)}
      </View>
    );
  return (
    <View style={{ gap: space(2) }}>
      <View style={{ gap: space(0.75) }}>
        {titled ? (
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={head}>
            {words.title}
          </Text>
        ) : null}
        <Text maxFontSizeMultiplier={1.15} style={line}>
          {words.hint}
        </Text>
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        editable={state !== "busy"}
        multiline
        autoFocus
        maxLength={FEEDBACK_MOST}
        maxFontSizeMultiplier={1.3}
        accessibilityLabel={words.hint}
        placeholder={words.field}
        placeholderTextColor={withAlpha(c.ink, 0.45)}
        selectionColor={c.ink}
        textAlignVertical="top"
        style={{ height: 150, borderRadius: 24, borderWidth: 1, borderColor: c.rule, backgroundColor: c.field, color: c.ink, fontFamily: FONTS.uiRegular, fontSize: 18, lineHeight: 25, padding: space(2), paddingTop: space(2) }}
      />
      <Text variant="label" accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.15} style={{ color: state === "failed" ? c.ink : c.soft, textAlign: "center" }}>
        {state === "failed" ? "It did not go through. Your words are still here: check your connection and send again." : "Sent with your Durus and phone version, not your name."}
      </Text>
      {button("Send", () => void send(), ready)}
    </View>
  );
}
