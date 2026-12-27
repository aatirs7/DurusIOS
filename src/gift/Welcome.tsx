import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SceneGround } from "@/scenes/SceneGround";
import { useExtras, type Gift } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { CHOSEN_GLOW, PRIVATE_KEYS, PRIVATE_NAMES, THEMES, type PrivateKey } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { plan } from "./art/door";
import { Doorway } from "./Door";
import { Journey } from "./Journey";
import { Letters } from "./Letters";
import { Arrive, Pill } from "./parts";

/*
  Her welcome (owner, 18 Dec), shown once when the gift first reaches her
  phone, full screen:

    1. a door made for her with her name on it, which opens onto her places
       (gift/Door, gift/Opening; owner, 27 Dec), then the sky
       above it, where each place is a theme made for her that she can step
       into, then sunrise (gift/Journey; owner, 25 and 26 Dec). A gift with
       no places opens in the Princess look instead;
    2. the looks that are hers alone (the ones her account has), each fading into the next with its
       name, so she sees them all before she chooses;
    3. what will be waiting: the ayah that glows, and a dua every Friday;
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
  const visited = (gift.places ?? []).map((p) => p.look);
  const rest = granted.filter((k) => !visited.includes(k));
  const LOOKS: readonly PrivateKey[] = rest.length ? rest : granted.length ? granted : PRIVATE_KEYS;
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
          <Letters way="turn" still={still} at={300} text={visited.length && rest.length ? "And these, made for you" : `${WORDS[LOOKS.length] ?? `${LOOKS.length} looks`}, made for ${gift.name}`} style={[s.title, { color: c.ink }]} />
          <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.inkSoft }]}>
            {visited.length ? "Wear any of them, the places too, from Settings." : "No one else in the world has them."}
          </Text>
        </Arrive>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(1.5), paddingBottom: space(8) }}>
          <Letters way="turn" key={look} still={still} ms={CROSS} text={PRIVATE_NAMES[look]} style={[s.name, { color: c.ink }]} />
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
  /* With places the welcome opens on her own horizon and sky (Journey); without, in the Princess look. */
  const sky = !!gift.places?.length;
  /* No two pages share a world (owner, 26 Dec: "why every slide is the night desert"): lanterns for what is waiting, the Princess garden for the note. */
  const ground: PrivateKey = sky && page === 2 ? "lanterns" : "princess";
  const c = THEMES[ground].colors;
  const note = gift.note;
  const { width: w, height: h } = useWindowDimensions();
  const d = plan(w, h);
  /* The note is written a line at a time, each starting as the one before ends. */
  const spans = note.body.map((line) => 500 + line.split(/\s+/).length * 110);
  const begins = [0, ...spans].map((_, k) => spans.slice(0, k).reduce((a, b) => a + b, 0));
  return (
    <Modal visible animationType="fade" onRequestClose={onDone} statusBarTranslucent>
      <View testID="gift-welcome" style={{ flex: 1, backgroundColor: c.paper }}>
        {sky && page === 0 ? (
          <Journey gift={gift} still={still} onNext={() => setPage(1)} />
        ) : page === 1 ? (
          <Looks gift={gift} still={still} onNext={() => setPage(sky || gift.duas.length ? 2 : 3)} />
        ) : (
          <>
            <SceneGround look={ground} dark={THEMES[ground].dark} words={page === 3 ? "page" : undefined} />
            {page === 3 ? <Doorway w={w} h={h} /> : null}
            {page === 0 ? (
              <View style={{ flex: 1, paddingTop: insets.top + space(10), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }}>
                <View style={{ flex: 1, alignItems: "center", gap: space(1.5) }}>
                  <Arrive at={500} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
                      ASSALAMU ALAYKUM
                    </Text>
                  </Arrive>
                  <Letters way="pen" at={1100} still={still} text={gift.name} style={[s.hero, { color: c.ink }]} />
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
                      {sky ? "WAITING FOR YOU" : "EVERY FRIDAY"}
                    </Text>
                  </Arrive>
                  <Letters way="glow" at={900} still={still} text={sky ? "Look for the glow" : "A dua, chosen for you"} style={[s.title, { color: c.ink, textShadowColor: CHOSEN_GLOW.giver, textShadowRadius: 16, textShadowOffset: { width: 0, height: 0 } }]} />
                  {sky ? (
                    <>
                      <Arrive at={1700} still={still}>
                        <View style={{ marginVertical: space(2), borderRadius: 24, borderWidth: 2, borderColor: CHOSEN_GLOW.giver, shadowColor: CHOSEN_GLOW.giver, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, backgroundColor: c.surface, paddingHorizontal: space(2.5), paddingVertical: space(1.25) }}>
                          <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.ink }]}>
                            {"Today's ayah"}
                          </Text>
                        </View>
                      </Arrive>
                      <Arrive at={2100} still={still}>
                        <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.ink, maxWidth: 300 }]}>
                          When the ayah on your home page glows blue, it was picked for you.
                        </Text>
                      </Arrive>
                    </>
                  ) : null}
                  {gift.duas.length ? (
                  <Arrive at={sky ? 2700 : 1900} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.inkSoft, maxWidth: 300 }]}>
                      {sky ? "And every Friday, a dua will be waiting." : `Each Friday when you open Durus, a dua will be waiting that ${note.sign || "the author"} picked for you that week.`}
                    </Text>
                  </Arrive>
                  ) : null}
                </View>
                <Arrive at={2800} still={still}>
                  <Pill label="Continue" c={c} onPress={() => setPage(3)} />
                </Arrive>
              </View>
            ) : (
              /* Inside her doorway: below the point of the arch, above its step. */
              <View style={{ flex: 1, paddingTop: (d.apex + (d.spring - d.apex) * 0.5) * d.u, paddingBottom: h - d.foot * d.u + space(2.5) }}>
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: MARGIN + space(2.5), paddingBottom: space(3), gap: space(2) }} showsVerticalScrollIndicator={false}>
                  <Arrive at={300} still={still} style={{ alignItems: "center", gap: space(1) }}>
                    {note.eyebrow ? (
                      <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
                        {note.eyebrow.toUpperCase()}
                      </Text>
                    ) : null}
                    {note.title ? <Letters way="pen" at={300} still={still} text={note.title} style={[s.title, { color: c.ink }]} /> : null}
                  </Arrive>
                  {note.body.map((line, k) => (
                    <Letters key={k} way="pen" by="word" at={1500 + begins[k]} ms={spans[k]} still={still} text={line} style={[s.note, { color: c.ink }]} />
                  ))}
                  {note.sign ? (
                    <Arrive at={1700 + begins[note.body.length]} still={still}>
                      <Text maxFontSizeMultiplier={1.3} style={[s.sign, { color: c.lapis }]}>
                        {note.sign}
                      </Text>
                    </Arrive>
                  ) : null}
                </ScrollView>
                <Arrive at={Math.min(6000, 1500 + begins[note.body.length])} still={still} style={{ paddingHorizontal: MARGIN }}>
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
  hero: { fontFamily: FONTS.arabicRegular, fontSize: 56, lineHeight: 76, textAlign: "center" },
  title: { fontFamily: FONTS.arabicRegular, fontSize: 31, lineHeight: 42, textAlign: "center" },
  name: { fontFamily: FONTS.arabicRegular, fontSize: 36, lineHeight: 50, textAlign: "center" },
  lead: { fontFamily: FONTS.uiMedium, fontSize: 20, lineHeight: 28, textAlign: "center" },
  soft: { fontFamily: FONTS.uiRegular, fontSize: 16, lineHeight: 23, textAlign: "center" },
  note: { fontFamily: FONTS.arabicRegular, fontSize: 20, lineHeight: 31, textAlign: "center" },
  sign: { fontFamily: FONTS.arabicRegular, fontSize: 22, lineHeight: 32, textAlign: "center", marginTop: space(1) },
});
