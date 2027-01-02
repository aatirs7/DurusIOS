import { useLocalSearchParams, useRouter } from "expo-router";

import { FEEDBACK_WORDS, FeedbackForm } from "@/components/FeedbackForm";
import { SettingsPage } from "@/settings/kit";
import { useTheme } from "@/theme/useTheme";

/* Settings, Help and about: an idea or a problem, written here and sent from here. */
export default function FeedbackPage() {
  const { kind: asked } = useLocalSearchParams<{ kind?: string }>();
  const kind = asked === "idea" ? "idea" : "problem";
  const router = useRouter();
  const { colors: c } = useTheme();
  const done = () => (router.canGoBack() ? router.back() : router.replace("/settings/help"));
  return (
    <SettingsPage title={FEEDBACK_WORDS[kind].title} fallback="/settings/help">
      <FeedbackForm kind={kind} titled={false} onDone={done} colors={{ ink: c.ink, soft: c.inkSoft, field: c.surface, rule: c.rule, button: c.lapis, buttonInk: c.paper }} />
    </SettingsPage>
  );
}
