import Constants from "expo-constants";
import { Alert, Linking, Platform } from "react-native";

import { build, update } from "./errorReport";

/* Where help and problem reports go (owner, 16 Dec). */
export const HELP_EMAIL = "elysiumventuresgroup@gmail.com";

function mail(subject: string, body: string) {
  const url = `mailto:${HELP_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  Linking.openURL(url).catch(() =>
    Alert.alert("No mail app found", `Email ${HELP_EMAIL} and we will get back to you.`),
  );
}

/* Report a problem: a new email with the app's version filled in, so a screenshot can go with it. */
export function reportProblem() {
  const info = `Durus ${Constants.expoConfig?.version ?? ""} (build ${build()}, update ${update().slice(0, 8)}), ${Platform.OS} ${String(Platform.Version)}`;
  mail("Durus: a problem", `What happened:\n\n\nWhat you were doing just before:\n\n\n(A screenshot helps.)\n\n${info}\n`);
}

/* From the last page of What's new (owner, 1 Jan). */
export function featureIdea() {
  mail("Durus: an idea", "I wish Durus had:\n\n\n");
}

export function emailHelp() {
  mail("Durus: a question", "");
}
