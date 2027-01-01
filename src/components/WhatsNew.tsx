import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Modal, Pressable, ScrollView, View } from "react-native";
import { create } from "zustand";

import { GlassButton } from "@/components/Glass";
import { SpokenLabel } from "@/components/SpokenButton";
import { Text } from "@/components/Text";
import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { haptics } from "@/lib/haptics";
import { noteWhatsNewSeen, shouldShowWhatsNew } from "@/lib/rating";
import { count } from "@/lib/usage";
import { newBuild } from "@/lib/wordAudio";
import { useExtras } from "@/state/extras";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  What's new, once, with the build after 20 (owner, 28 Dec): the translation
  read aloud and how to turn it on and off, then the rest in a line each. Not
  for somebody new to Durus, to whom all of it is. A line goes in here only
  when what it says is in the build. It comes before the other full screens.
*/
const WAIT_MS = 2000;
const LINES: { title: string; body: string }[] = [
  { title: "Listen with your phone locked", body: "Pause or change ayah from the Lock Screen or your AirPods." },
  { title: "The adhan at prayer times", body: "Turn on Prayer alerts in Settings, under Prayer times." },
  { title: "Two new widgets", body: "An ayah each day, and a map of the surahs you know by heart." },
  { title: "On your Apple Watch", body: "Read the Quran, count your dhikr and see the next prayer." },
];

export const useWhatsNew = create<{ open: boolean }>(() => ({ open: false }));

/* The player drawn small. Its voice goes to English once by itself, then it is theirs to tap. */
function MiniPlayer() {
  const { colors: c } = useTheme();
  const [english, setEnglish] = useState(false);
  const touched = useRef(false);
  useEffect(() => {
    const id = setTimeout(() => !touched.current && setEnglish(true), 1600);
    return () => clearTimeout(id);
  }, []);
  return (
    <View style={{ alignItems: "center", gap: space(1) }}>
      <View style={{ height: 46, flexDirection: "row", alignItems: "center", gap: space(1.5), borderRadius: RADIUS.pill, borderWidth: 1, borderColor: c.rule, backgroundColor: c.surface, paddingLeft: space(2), paddingRight: 5 }}>
        <Text variant="label">Listening, 1:2</Text>
        <Text variant="label" color="inkSoft">
          1x
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={english ? "Try it: change to Arabic only" : "Try it: change to Arabic, then English"}
          hitSlop={8}
          onPress={() => {
            touched.current = true;
            haptics.select();
            setEnglish(!english);
          }}
        >
          <SpokenLabel on={english} />
        </Pressable>
      </View>
      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
        {english ? "On: each ayah, then its translation" : "Off: the Arabic alone"}
      </Text>
    </View>
  );
}

function useComesOnce() {
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  const busy = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    if (!newBuild()) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const clear = () => !done && !busyRef.current && MAIN_TABS.includes(at.current) && !useWhatsNew.getState().open;
    const look = () => {
      clearTimeout(id);
      if (done) return;
      id = setTimeout(() => {
        if (!clear()) return;
        void shouldShowWhatsNew().then((due) => {
          if (!due || !clear() || !claimFullScreen()) return;
          done = true;
          void noteWhatsNewSeen();
          count("whatsNew:shown");
          useWhatsNew.setState({ open: true });
        });
      }, WAIT_MS);
    };
    look();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
      else clearTimeout(id);
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, []);
}

export function WhatsNew() {
  useComesOnce();
  const open = useWhatsNew((s) => s.open);
  const { colors: c } = useTheme();
  if (!open) return null;
  const hide = () => useWhatsNew.setState({ open: false });
  return (
    <Modal visible transparent animationType="fade" onRequestClose={hide} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: withAlpha(c.ink, 0.35), justifyContent: "center", paddingHorizontal: MARGIN }} accessibilityViewIsModal>
        <ScrollView bounces={false} style={{ flexGrow: 0, maxHeight: "86%", borderRadius: RADIUS.card, backgroundColor: c.paper }} contentContainerStyle={{ padding: space(3), gap: space(2), alignItems: "center" }}>
          <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
            {"What\u2019s new"}
          </Text>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            Hear the translation
          </Text>
          <Text style={{ textAlign: "center" }}>Play any ayah, then tap Translation in the player to hear the English after each one. Tap again to turn it off.</Text>
          <MiniPlayer />
          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            Prefer Urdu? Turn it on in Settings, under Reciter and offline.
          </Text>
          {LINES.map((x) => (
            <View key={x.title} style={{ alignSelf: "stretch", gap: 2, borderTopWidth: 1, borderTopColor: c.rule, paddingTop: space(2) }}>
              <Text style={{ textAlign: "center" }}>{x.title}</Text>
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                {x.body}
              </Text>
            </View>
          ))}
          <View style={{ alignSelf: "stretch" }}>
            <GlassButton primary label="Got it" onPress={hide} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
