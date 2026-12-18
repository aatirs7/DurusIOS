import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay } from "@/quran/text";
import { SceneGround } from "@/scenes/SceneGround";
import { duaFor, type Gift } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { THEMES, isPrivateKey, type PrivateKey } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

import { Arrive, Pill } from "./parts";

/*
  A dua for her each Friday (owner, 18 Dec), chosen by the giver and sent
  with the gift. Full screen, once that day, in the look she is wearing (or
  Princess). A dua from the Quran is shown in the app's own text of the ayah.
*/
function arabicOf(ayah: string | undefined, given: string | undefined): string | null {
  if (given) return given;
  if (!ayah) return null;
  const [sn, an] = ayah.split(":").map(Number);
  const x = SURAHS[sn - 1];
  if (!x || !(an >= 1 && an <= x.ayahs)) return null;
  try {
    return ayahForDisplay(x.start + an - 1);
  } catch {
    return null;
  }
}

export function FridayDua({ gift, now, onDone }: { gift: Gift; now: Date; onDone: () => void }) {
  const still = !!useReducedMotion();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const look: PrivateKey = isPrivateKey(theme.key) ? theme.key : "princess";
  const c = THEMES[look].colors;
  const dua = duaFor(gift.duas, now);
  if (!dua) return null;
  const arabic = arabicOf(dua.ayah, dua.arabic);
  return (
    <Modal visible animationType="fade" onRequestClose={onDone} statusBarTranslucent>
      <View testID="gift-dua" style={{ flex: 1, backgroundColor: c.paper }}>
        <SceneGround look={look} dark={THEMES[look].dark} calm />
        <View style={{ flex: 1, paddingTop: insets.top + space(5), paddingBottom: insets.bottom + space(3) }}>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: MARGIN + space(1), paddingBottom: space(3), gap: space(2.5) }} showsVerticalScrollIndicator={false}>
            <Arrive at={300} still={still} style={{ alignItems: "center", gap: space(1) }}>
              <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
                A DUA FOR YOU THIS FRIDAY
              </Text>
              <Text maxFontSizeMultiplier={1.2} style={[s.title, { color: c.ink }]}>{`Jumu'ah Mubarak, ${gift.name}`}</Text>
            </Arrive>
            {arabic ? (
              <Arrive at={1200} ms={1200} still={still}>
                <Text maxFontSizeMultiplier={1.2} selectable={false} style={[s.arabic, { color: c.ink }]}>
                  {arabic}
                </Text>
              </Arrive>
            ) : null}
            <Arrive at={arabic ? 2400 : 1200} ms={1100} still={still} style={{ gap: space(1) }}>
              <Text maxFontSizeMultiplier={1.3} style={[s.text, { color: c.ink }]}>
                {dua.text}
              </Text>
              {dua.ref ? (
                <Text maxFontSizeMultiplier={1.2} style={[s.ref, { color: c.inkSoft }]}>
                  {dua.ref}
                </Text>
              ) : null}
            </Arrive>
          </ScrollView>
          <Arrive at={3200} still={still} style={{ paddingHorizontal: MARGIN }}>
            <Pill label="Ameen" c={c} onPress={onDone} />
          </Arrive>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  eyebrow: { fontFamily: FONTS.uiMedium, fontSize: 12, lineHeight: 16, letterSpacing: 1.6, textAlign: "center" },
  title: { fontFamily: FONTS.uiMedium, fontSize: 26, lineHeight: 32, textAlign: "center" },
  arabic: { fontFamily: FONTS.quran, fontSize: 28, lineHeight: 58, textAlign: "center", writingDirection: "rtl" },
  text: { fontFamily: FONTS.uiRegular, fontSize: 18, lineHeight: 28, textAlign: "center" },
  ref: { fontFamily: FONTS.uiRegular, fontSize: 13, lineHeight: 18, textAlign: "center" },
});
