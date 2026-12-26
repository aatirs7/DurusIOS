import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SceneGround } from "@/scenes/SceneGround";
import { useExtras, type Gift } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { PRIVATE_KEYS, PRIVATE_NAMES, THEMES, type PrivateKey } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { Arrive, Pill } from "./parts";

/*
  Her welcome (owner, 18 Dec), shown once when the gift first reaches her
  phone, full screen, in four parts:

    1. a greeting by name, in the Princess look;
    2. the looks that are hers alone (the ones her account has), each fading into the next with its
       name, so she sees them all before she chooses;
    3. what comes every Friday: a dua the giver chose for her;
    4. the note from the one who made the app.

  Every word but the looks' names comes from the server (state/extras). The
  giver can open the same thing from Settings to see what she will see.
*/
const HOLD = 2800;
const WORDS = ["", "One look", "Two looks", "Three looks", "Four looks", "Five looks", "Six looks", "Seven looks", "Eight looks", "Nine looks", "Ten looks", "Eleven looks", "Twelve looks"];
const CROSS = 1100;

/* One look, fading in over whatever was there. */
function Layer({ look, still }: { look: PrivateKey; still: boolean }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(1, { duration: still ? 0 : CROSS, easing: Easing.inOut(Easing.sin) });
  }, [still, v]);
  const st = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st]}>
      <SceneGround look={look} dark={THEMES[look].dark} />
    </Animated.View>
  );
}

function Looks({ gift, still, onNext }: { gift: Gift; still: boolean; onNext: () => void }) {
  const insets = useSafeAreaInsets();
  /* Only the looks this account has, so she is never shown one that is not hers. */
  const granted = useExtras((st) => st.looks);
  const LOOKS: readonly PrivateKey[] = granted.length ? granted : PRIVATE_KEYS;
  const [i, setI] = useState(0);
  const [under, setUnder] = useState<number | null>(null);
  const step = () =>
    setI((n) => {
      setUnder(n);
      return (n + 1) % LOOKS.length;
    });
  useEffect(() => {
    const id = setTimeout(step, HOLD);
    return () => clearTimeout(id);
  }, [i]);
  const look = LOOKS[i % LOOKS.length];
  const c = THEMES[look].colors;
  return (
    <Pressable accessibilityLabel="Show the next look" onPress={step} style={{ flex: 1 }}>
      {under !== null ? <SceneGround key={`u${under}`} look={LOOKS[under % LOOKS.length]} dark={THEMES[LOOKS[under % LOOKS.length]].dark} /> : null}
      <Layer key={`l${i}`} look={look} still={still} />
      <View style={{ flex: 1, paddingTop: insets.top + space(5), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }}>
        <Arrive still={still} style={{ alignItems: "center", gap: space(1) }}>
          <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
            ONLY FOR YOU
          </Text>
          <Text maxFontSizeMultiplier={1.2} style={[s.title, { color: c.ink }]}>{`${WORDS[LOOKS.length] ?? `${LOOKS.length} looks`}, made for ${gift.name}`}</Text>
          <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.inkSoft }]}>
            No one else in the world has them.
          </Text>
        </Arrive>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(1.5), paddingBottom: space(8) }}>
          <Arrive key={look} still={still} ms={CROSS}>
            <Text maxFontSizeMultiplier={1.2} style={[s.name, { color: c.ink }]}>
              {PRIVATE_NAMES[look]}
            </Text>
          </Arrive>
          <View style={{ flexDirection: "row", gap: 7 }}>
            {LOOKS.map((k, n) => (
              <View key={k} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.ink, opacity: n === i ? 0.9 : 0.25 }} />
            ))}
          </View>
        </View>
        <Pill label="Continue" c={c} onPress={onNext} />
      </View>
    </Pressable>
  );
}

export function GiftWelcome({ gift, onDone }: { gift: Gift; onDone: () => void }) {
  const still = !!useReducedMotion();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const c = THEMES.princess.colors;
  const note = gift.note;
  return (
    <Modal visible animationType="fade" onRequestClose={onDone} statusBarTranslucent>
      <View testID="gift-welcome" style={{ flex: 1, backgroundColor: c.paper }}>
        {page === 1 ? (
          <Looks gift={gift} still={still} onNext={() => setPage(gift.duas.length ? 2 : 3)} />
        ) : (
          <>
            <SceneGround look="princess" dark={false} calm={page === 3} />
            {page === 0 ? (
              <View style={{ flex: 1, paddingTop: insets.top + space(10), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }}>
                <View style={{ flex: 1, alignItems: "center", gap: space(1.5) }}>
                  <Arrive at={500} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
                      ASSALAMU ALAYKUM
                    </Text>
                  </Arrive>
                  <Arrive at={1100} ms={1200} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.hero, { color: c.ink }]}>
                      {gift.name}
                    </Text>
                  </Arrive>
                  <Arrive at={2300} ms={1100} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.lead, { color: c.ink, maxWidth: 300 }]}>
                      This app exists because of you.
                    </Text>
                  </Arrive>
                  <Arrive at={3700} ms={1100} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.inkSoft, maxWidth: 290 }]}>
                      So a part of it was made for you alone. No one else will ever see what you are about to see.
                    </Text>
                  </Arrive>
                </View>
                <Arrive at={5000} still={still}>
                  <Pill label="See it" c={c} onPress={() => setPage(1)} />
                </Arrive>
              </View>
            ) : page === 2 ? (
              <View key="friday" style={{ flex: 1, paddingTop: insets.top + space(10), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }}>
                <View style={{ flex: 1, alignItems: "center", gap: space(1.5) }}>
                  <Arrive at={300} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
                      EVERY FRIDAY
                    </Text>
                  </Arrive>
                  <Arrive at={900} ms={1200} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.title, { color: c.ink }]}>
                      A dua, chosen for you
                    </Text>
                  </Arrive>
                  <Arrive at={1900} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.inkSoft, maxWidth: 300 }]}>
                      {`Each Friday when you open Durus, a dua will be waiting that ${note.sign || "the author"} picked for you that week.`}
                    </Text>
                  </Arrive>
                </View>
                <Arrive at={2800} still={still}>
                  <Pill label="Continue" c={c} onPress={() => setPage(3)} />
                </Arrive>
              </View>
            ) : (
              <View style={{ flex: 1, paddingTop: insets.top + space(5), paddingBottom: insets.bottom + space(3) }}>
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: MARGIN + space(1), paddingBottom: space(3), gap: space(2) }} showsVerticalScrollIndicator={false}>
                  <Arrive at={300} still={still} style={{ alignItems: "center", gap: space(1) }}>
                    {note.eyebrow ? (
                      <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
                        {note.eyebrow.toUpperCase()}
                      </Text>
                    ) : null}
                    {note.title ? (
                      <Text maxFontSizeMultiplier={1.2} style={[s.title, { color: c.ink }]}>
                        {note.title}
                      </Text>
                    ) : null}
                  </Arrive>
                  {note.body.map((line, k) => (
                    <Arrive key={k} at={1100 + k * 1100} ms={1100} still={still}>
                      <Text maxFontSizeMultiplier={1.3} style={[s.note, { color: c.ink }]}>
                        {line}
                      </Text>
                    </Arrive>
                  ))}
                  {note.sign ? (
                    <Arrive at={1100 + note.body.length * 1100 + 300} still={still}>
                      <Text maxFontSizeMultiplier={1.3} style={[s.sign, { color: c.lapis }]}>
                        {note.sign}
                      </Text>
                    </Arrive>
                  ) : null}
                </ScrollView>
                <Arrive at={Math.min(6000, 1100 + note.body.length * 1100)} still={still} style={{ paddingHorizontal: MARGIN }}>
                  <Pill label={gift.role === "her" ? "Begin" : "Done"} c={c} onPress={onDone} />
                </Arrive>
              </View>
            )}
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  eyebrow: { fontFamily: FONTS.uiMedium, fontSize: 12, lineHeight: 16, letterSpacing: 1.6, textAlign: "center" },
  hero: { fontFamily: FONTS.uiMedium, fontSize: 52, lineHeight: 60, textAlign: "center" },
  title: { fontFamily: FONTS.uiMedium, fontSize: 26, lineHeight: 32, textAlign: "center" },
  name: { fontFamily: FONTS.uiMedium, fontSize: 30, lineHeight: 36, textAlign: "center" },
  lead: { fontFamily: FONTS.uiMedium, fontSize: 20, lineHeight: 28, textAlign: "center" },
  soft: { fontFamily: FONTS.uiRegular, fontSize: 16, lineHeight: 23, textAlign: "center" },
  note: { fontFamily: FONTS.uiRegular, fontSize: 18, lineHeight: 28, textAlign: "center" },
  sign: { fontFamily: FONTS.uiMedium, fontSize: 18, lineHeight: 26, textAlign: "center", marginTop: space(1) },
});
