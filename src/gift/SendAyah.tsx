import { useEffect, useState } from "react";
import { Pressable } from "react-native";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { nextChoice, sendAyah, useExtras } from "@/state/extras";

/*
  On an ayah's card, for the two of them only: put this ayah on the other's
  home page (owner, 25 Dec: choosing, not sending). One quiet line; it asks
  for a second tap, so a stray one changes nothing. She has one a month
  (owner, 27 Dec); the giver, as many as they like. For everyone else it is
  nothing at all.
*/
type Step = "idle" | "sure" | "sending" | "sent" | "preview" | "month" | "failed";

export function SendAyah({ surah, ayah }: { surah: number; ayah: number }) {
  const name = useExtras((s) => (s.gift?.role === "giver" ? s.gift.name : s.gift?.note.sign || null));
  const her = useExtras((s) => s.gift?.role === "her");
  const choseAt = useExtras((s) => s.choseAt ?? null);
  const [step, setStep] = useState<Step>("idle");
  useEffect(() => setStep("idle"), [surah, ayah]);
  if (!name) return null;
  const next = her ? nextChoice(choseAt, new Date()) : null;
  const used = next !== null && step !== "sent" && step !== "sending";
  const label: Record<Step, string> = {
    idle: `Choose for ${name}'s home page`,
    sure: her ? `Tap again to put it on ${name}'s home page. You have one a month` : `Tap again to put it on ${name}'s home page`,
    sending: "Saving",
    sent: `On ${name}'s home page`,
    preview: "On your own home page for now, as a preview",
    month: "You have chosen for this month",
    failed: "Not saved. Tap to try again",
  };
  const done = used || step === "sending" || step === "sent" || step === "preview" || step === "month";
  const says = used ? `You have chosen for this month. The next one opens ${next.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}` : label[step];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says}
      disabled={done}
      hitSlop={10}
      onPress={() => {
        haptics.select();
        if (step === "idle") return setStep("sure");
        setStep("sending");
        void sendAyah(surah, ayah).then(setStep);
      }}
      style={({ pressed }) => ({ alignSelf: "center", opacity: pressed ? 0.6 : 1 })}
    >
      <Text variant="label" color={done ? "inkSoft" : "lapis"} style={{ textAlign: "center" }}>
        {says}
      </Text>
    </Pressable>
  );
}
