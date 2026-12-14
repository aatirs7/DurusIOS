import { useEffect } from "react";
import { Pressable, View } from "react-native";
import type { AlertButton } from "react-native";

import { Text } from "@/components/Text";
import { answerAlert, useAlerts } from "@/lib/alert.web";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles } from "@/theme/useTheme";

/*
  Web only: the system alert, drawn in the app's own look. Shaped like the
  iOS one: title, message, then the buttons, the cancel one on the left and
  a destructive one in clay. Escape picks Cancel (or closes an alert that
  allows it); Enter picks the last button that is not Cancel.
*/
const useStyles = makeStyles((t) => ({
  scrim: {
    position: "fixed" as "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    alignItems: "center",
    justifyContent: "center",
    padding: space(3),
    backgroundColor: t.dark ? "rgba(8,10,16,0.55)" : "rgba(20,30,60,0.28)",
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: RADIUS.card + 4,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.rule,
    paddingTop: space(3),
    paddingHorizontal: space(3),
    paddingBottom: space(2),
    gap: space(1),
  },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: space(1), paddingTop: space(2) },
  button: { borderRadius: RADIUS.button, paddingHorizontal: 16, paddingVertical: 10, minWidth: 88, alignItems: "center" },
  primary: { backgroundColor: t.colors.lapis },
  destructive: { backgroundColor: t.colors.clay },
  quiet: { backgroundColor: t.colors.surfaceSunk },
}));

const isCancel = (b: AlertButton) => b.style === "cancel";

export function AlertHost() {
  const s = useStyles();
  const alert = useAlerts((st) => st.queue[0] ?? null);

  useEffect(() => {
    if (!alert) return;
    /* The page behind must not keep the keyboard: typing would land in a field under the alert. */
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const cancel = alert.buttons.find(isCancel);
        if (cancel) answerAlert(alert.id, cancel);
        else if (alert.cancelable && alert.buttons.length === 1) answerAlert(alert.id, null);
        e.preventDefault();
      } else if (e.key === "Enter") {
        const main = [...alert.buttons].reverse().find((b) => !isCancel(b));
        if (main) answerAlert(alert.id, main);
        e.preventDefault();
      }
    };
    /* Capture, so a focused control behind the alert cannot swallow the key. */
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [alert]);

  if (!alert) return null;
  /* The cancel button sits first, as on iOS with two buttons. */
  const ordered = [...alert.buttons.filter(isCancel), ...alert.buttons.filter((b) => !isCancel(b))];
  const lastMain = ordered.length - 1;

  return (
    <View style={s.scrim} accessibilityViewIsModal>
      <View style={s.card} accessibilityRole="alert" aria-modal>
        <Text variant="pageTitle" style={{ fontSize: 20, lineHeight: 26 }}>
          {alert.title}
        </Text>
        {alert.message ? <Text color="inkSoft">{alert.message}</Text> : null}
        <View style={s.row}>
          {ordered.map((b, i) => {
            const tone = b.style === "destructive" ? s.destructive : isCancel(b) || i !== lastMain ? s.quiet : s.primary;
            const onTone = tone === s.quiet ? "ink" : "paper";
            return (
              <Pressable
                key={`${b.text ?? "OK"}-${i}`}
                accessibilityRole="button"
                onPress={() => answerAlert(alert.id, b)}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  s.button,
                  tone,
                  (pressed || hovered) && { opacity: 0.85 },
                ]}
              >
                <Text color={onTone}>{b.text ?? "OK"}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
