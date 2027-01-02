import { Alert, Linking } from "react-native";

/* Where questions go (owner, 16 Dec). */
export const HELP_EMAIL = "elysiumventuresgroup@gmail.com";

function mail(subject: string, body: string) {
  const url = `mailto:${HELP_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  Linking.openURL(url).catch(() =>
    Alert.alert("No mail app found", `Email ${HELP_EMAIL} and we will get back to you.`),
  );
}

/* A question needs an answer, so it stays an email; ideas and problems are written in the app (src/lib/feedback.ts). */
export function emailHelp() {
  mail("Durus: a question", "");
}
