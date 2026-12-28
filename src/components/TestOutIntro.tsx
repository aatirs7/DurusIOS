import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Modal, Pressable, View } from "react-native";

import { BarakahRing } from "@/components/BarakahRing";
import { GlassButton } from "@/components/Glass";
import { Text } from "@/components/Text";
import { claimFullScreen } from "@/lib/fullScreen";
import { useGuide } from "@/lib/guide";
import { noteTestOutIntroSeen, shouldShowTestOutIntro } from "@/lib/rating";
import { count } from "@/lib/usage";
import { useExtras } from "@/state/extras";
import { usePrefs } from "@/state/prefs";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  What's new in Learn (owner, 28 Dec: "a what's new that shows up in the learn
  tab that explains the test out"): once, the next time Learn is open, for
  somebody who used Durus before today. It takes its turn with the other full
  screens. "Show me" opens the stages.
*/
const WAIT_MS = 900;

/* A stage before its test and after it: what the test does, drawn. */
function Stage({ line, known, faint = false }: { line: string; known: number; faint?: boolean }) {
  const { colors: c } = useTheme();
  return (
    <View style={{ alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: space(1.5), borderRadius: 20, borderWidth: 1, borderColor: c.rule, backgroundColor: c.surface, paddingVertical: space(1.25), paddingHorizontal: space(2) }}>
      <BarakahRing fills={[known]} size={32} stroke={4} />
      <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
        <Text color={faint ? "inkSoft" : "ink"} style={{ textAlign: "center" }}>
          Words of salah
        </Text>
        <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
          {line}
        </Text>
      </View>
      <View style={{ width: 32 }} />
    </View>
  );
}

export function TestOutIntro({ onShow }: { onShow: () => void }) {
  const [open, setOpen] = useState(false);
  const { colors: c } = useTheme();
  const here = usePathname() === "/today";
  const hereRef = useRef(here);
  hereRef.current = here;
  const gift = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  /* Learn's own tips come first, on a first visit: this waits until they are done. */
  const tips = usePrefs((st) => !(st.tipsSeen ?? []).includes("learn"));
  const guide = useGuide((st) => st.open !== null);
  const busy = gift || tips || guide;

  useEffect(() => {
    if (!here || busy) return;
    let live = true;
    let id: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(id);
      id = setTimeout(() => {
        void shouldShowTestOutIntro().then((due) => {
          if (!due || !live || !hereRef.current || AppState.currentState === "background" || !claimFullScreen()) return;
          void noteTestOutIntroSeen();
          count("testOutIntro:shown");
          setOpen(true);
        });
      }, WAIT_MS);
    };
    look();
    const sub = AppState.addEventListener("change", (st) => (st === "active" ? look() : clearTimeout(id)));
    return () => {
      live = false;
      clearTimeout(id);
      sub.remove();
    };
  }, [here, busy]);

  if (!open) return null;
  const hide = () => setOpen(false);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={hide} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: withAlpha(c.ink, 0.35), justifyContent: "center", paddingHorizontal: MARGIN }} accessibilityViewIsModal>
        <View style={{ borderRadius: RADIUS.card, backgroundColor: c.paper, padding: space(3), gap: space(2), alignItems: "center" }}>
          <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
            New in Learn
          </Text>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            Skip the words you know
          </Text>
          <View style={{ alignSelf: "stretch", gap: space(1), alignItems: "center" }}>
            <Stage line="51 words" known={0} faint />
            <Text variant="label" color="inkSoft">
              after a short test
            </Text>
            <Stage line="38 of 51 words known" known={38 / 51} />
          </View>
          <Text style={{ textAlign: "center" }}>In Quranic Words, tap any stage to test out. The words you get right count as known, and you go straight past their lessons.</Text>
          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            The ones you miss stay there for you to learn.
          </Text>
          <View style={{ alignSelf: "stretch", gap: space(0.5) }}>
            <GlassButton
              primary
              label="Show me"
              onPress={() => {
                hide();
                onShow();
              }}
            />
            <Pressable accessibilityRole="button" onPress={hide} style={{ alignSelf: "center", paddingVertical: space(1.25), paddingHorizontal: space(2) }}>
              <Text color="lapis">Not now</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
