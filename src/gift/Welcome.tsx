import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SceneGround } from "@/scenes/SceneGround";
import { useExtras, type Gift } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { CHOSEN_GLOW, PRIVATE_KEYS, PRIVATE_NAMES, THEMES, type PrivateKey } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { plan } from "./art/door";
import { Doorway } from "./Door";
import { Journey } from "./Journey";
import { CROSS, Layer } from "./Layer";
import { Arrive, Pill } from "./parts";
import { Pick } from "./Pick";
import { Words } from "./Words";

/*
  Her welcome (owner, 18 Dec), shown once when the gift first reaches her
  phone, full screen:

    1. a pink garden whose flowers part on a door with her name on it, which
       opens onto her places (gift/Garden, gift/Door,
       gift/Opening), then a garden where each place is a window onto a theme
       made for her, then sunrise (gift/Windows, gift/Journey). A gift with
       no places opens in the Princess look instead;
    2. the looks that are hers alone (the ones her account has), one at a time with its name:
       Next goes through them, and Continue comes at the last;
       then she picks the one she starts on (gift/Pick);
    3. what will be waiting: the ayah that glows, and a dua every Friday;
       then how to choose one back, once a month;
    4. the note from the one who made the app.

  Every word but the looks' names comes from the server (state/extras). The
  giver can open the same thing from Settings to see what she will see.
*/
/* The page on choosing an ayah back, between what is waiting (2) and the note (3). */
const CHOOSE = 4;
const WORDS = ["", "One theme", "Two themes", "Three themes", "Four themes", "Five themes", "Six themes", "Seven themes", "Eight themes", "Nine themes", "Ten themes", "Eleven themes", "Twelve themes"];
/* Which look she starts on, after the looks (1). */
const PICK = 5;

function Looks({ gift, still, onNext }: { gift: Gift; still: boolean; onNext: (last: PrivateKey) => void }) {
  const insets = useSafeAreaInsets();
  /* Only the looks this account has, so she is never shown one that is not hers. */
  const granted = useExtras((st) => st.looks);
  const visited = (gift.places ?? []).map((p) => p.look);
  const rest = granted.filter((k) => !visited.includes(k));
  const LOOKS: readonly PrivateKey[] = rest.length ? rest : granted.length ? granted : PRIVATE_KEYS;
  const [i, setI] = useState(0);
  const [under, setUnder] = useState<number | null>(null);
  /* One at a time, by her own hand, and on only from the last (owner, 27 Dec). */
  const last = i >= LOOKS.length - 1;
  const step = () => {
    if (last) return;
    setUnder(i);
    setI(i + 1);
  };
  const look = LOOKS[Math.min(i, LOOKS.length - 1)];
  const c = THEMES[look].colors;
  return (
    <Pressable accessible={false} onPress={step} style={{ flex: 1 }}>
      {under !== null ? <SceneGround key={`u${under}`} look={LOOKS[Math.min(under, LOOKS.length - 1)]} dark={THEMES[LOOKS[Math.min(under, LOOKS.length - 1)]].dark} /> : null}
      <Layer key={`l${i}`} look={look} still={still} />
      <View style={{ flex: 1, paddingTop: insets.top + space(5), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }}>
        <Arrive still={still} style={{ alignItems: "center", gap: space(1) }}>
          <Text maxFontSizeMultiplier={1.2} style={[s.eyebrow, { color: c.inkSoft }]}>
            ONLY FOR YOU
          </Text>
          <Words still={still} at={300} text={visited.length && rest.length ? "I made you more themes" : `${WORDS[LOOKS.length] ?? `${LOOKS.length} themes`}, made for ${gift.name}`} style={[s.title, { color: c.ink }]} />
          <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.inkSoft }]}>
            {visited.length ? "Switch to any of them in Settings,\nwhenever you like." : "No one else in the world has them."}
          </Text>
        </Arrive>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(1.5), paddingBottom: space(8) }}>
          <Words key={look} still={still} ms={CROSS} text={PRIVATE_NAMES[look]} style={[s.name, { color: c.ink }]} />
          <View style={{ flexDirection: "row", gap: 7 }}>
            {LOOKS.map((k, n) => (
              <View key={k} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.ink, opacity: n === i ? 0.9 : 0.25 }} />
            ))}
          </View>
        </View>
        <Pill label={last ? "Continue" : "Next"} c={c} onPress={last ? () => onNext(look) : step} />
      </View>
    </Pressable>
  );
}

export function GiftWelcome({ gift, onDone }: { gift: Gift; onDone: (start: PrivateKey | null) => void }) {
  const still = !!useReducedMotion();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const looks = useExtras((st) => st.looks);
  const again = useExtras((st) => st.welcomed === true) && gift.role === "her";
  const [last, setLast] = useState<PrivateKey>("princess");
  const [start, setStart] = useState<PrivateKey | null>(null);
  const done = () => onDone(start);
  const afterLooks = () => setPage(sky || gift.duas.length ? 2 : 3);
  /* With places the welcome opens on her own horizon and sky (Journey); without, in the Princess look. */
  const sky = !!gift.places?.length;
  /* No two pages share a world (owner, 26 Dec: "why every slide is the night desert"): lanterns for what is waiting, the Princess garden for the note. */
  const ground: PrivateKey = sky && page === 2 ? "lanterns" : page === CHOOSE ? "cherry" : "princess";
  const c = THEMES[ground].colors;
  const note = gift.note;
  const { width: w, height: h } = useWindowDimensions();
  const d = plan(w, h);
  return (
    <Modal visible animationType="fade" onRequestClose={done} statusBarTranslucent>
      <View testID="gift-welcome" style={{ flex: 1, backgroundColor: c.paper }}>
        {sky && page === 0 ? (
          <Journey gift={gift} still={still} onNext={() => setPage(1)} />
        ) : page === 1 ? (
          <Looks
            gift={gift}
            still={still}
            onNext={(k) => {
              setLast(k);
              /* With one look there is nothing to choose between. */
              if (looks.length > 1) setPage(PICK);
              else {
                if (!again) setStart(looks[0] ?? null);
                afterLooks();
              }
            }}
          />
        ) : page === PICK ? (
          <Pick looks={looks} from={last} picked={start} still={still} again={again} onPick={setStart} onNext={afterLooks} />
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
                  <Words at={1100} still={still} text={gift.name} style={[s.hero, { color: c.ink }]} />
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
                  <Words at={900} still={still} text={sky ? "Look for the glow" : "A dua, chosen for you"} style={[s.title, { color: c.ink, textShadowColor: CHOSEN_GLOW.giver, textShadowRadius: 16, textShadowOffset: { width: 0, height: 0 } }]} />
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
                          When the ayah on your home page glows blue, I picked it for you.
                        </Text>
                      </Arrive>
                    </>
                  ) : null}
                  {gift.duas.length ? (
                  <Arrive at={sky ? 2700 : 1900} still={still}>
                    <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.inkSoft, maxWidth: 300 }]}>
                      {sky ? "And every Friday, a dua will be waiting." : "Each Friday when you open Durus, a dua I picked for you will be waiting."}
                    </Text>
                  </Arrive>
                  ) : null}
                </View>
                <Arrive at={2800} still={still}>
                  <Pill label="Continue" c={c} onPress={() => setPage(sky && note.sign ? CHOOSE : 3)} />
                </Arrive>
              </View>
            ) : page === CHOOSE ? (
              <View key="choose" testID="gift-choose" style={{ flex: 1, paddingTop: insets.top + space(4), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }}>
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space(2) }}>
                  <Words at={300} still={still} text="Your turn" style={[s.name, { color: c.ink }]} />
                  <Words at={800} still={still} text={"You can pick an ayah\nfor my home page too."} style={[s.lead, { color: c.ink, maxWidth: 310 }]} />
                  <Arrive at={1500} still={still} style={{ alignSelf: "stretch", marginVertical: space(1) }}>
                    <View style={{ borderRadius: 26, backgroundColor: c.surface, paddingHorizontal: space(2.5), paddingVertical: space(2.5), gap: space(1.5) }}>
                      <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.ink }]}>
                        {"1. Press and hold any ayah\nwhile you read."}
                      </Text>
                      <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.ink }]}>
                        2. Tap this, twice:
                      </Text>
                      <Text maxFontSizeMultiplier={1.2} style={[s.soft, { fontFamily: FONTS.uiMedium, color: c.lapis }]}>
                        {`Choose for ${note.sign}'s home page`}
                      </Text>
                      <View style={{ alignSelf: "center", marginTop: space(0.5), borderRadius: 24, borderWidth: 2, borderColor: CHOSEN_GLOW.her, shadowColor: CHOSEN_GLOW.her, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, backgroundColor: c.surface, paddingHorizontal: space(2.5), paddingVertical: space(1.25) }}>
                        <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.ink }]}>
                          {"Today's ayah"}
                        </Text>
                      </View>
                      <Text maxFontSizeMultiplier={1.2} style={[s.soft, { color: c.ink }]}>
                        {"It glows pink on mine,\nso I know it was you."}
                      </Text>
                    </View>
                  </Arrive>
                  <Words at={2300} still={still} text={"You get one a month,\nso pick a good one :)"} style={[s.lead, { color: c.ink, maxWidth: 310 }]} />
                </View>
                <Arrive at={2900} still={still}>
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
                    {note.title ? <Words at={300} still={still} text={note.title} style={[s.title, { color: c.ink }]} /> : null}
                  </Arrive>
                  {note.body.map((line, k) => (
                    <Words key={k} at={900 + k * 700} still={still} text={line} style={[s.note, { color: c.ink }]} />
                  ))}
                  {note.sign ? (
                    <Arrive at={900 + note.body.length * 700} still={still}>
                      <Text maxFontSizeMultiplier={1.3} style={[s.sign, { color: c.lapis }]}>
                        {note.sign}
                      </Text>
                    </Arrive>
                  ) : null}
                </ScrollView>
                <Arrive at={Math.min(4000, 1300 + note.body.length * 700)} still={still} style={{ paddingHorizontal: MARGIN, gap: space(1.5) }}>
                  {/* Owner, 27 Dec: she should know it is not gone after this. */}
                  <Text maxFontSizeMultiplier={1.2} style={[s.again, { color: c.ink }]}>
                    {"Want to see this again?\nIt's in Settings, under your themes."}
                  </Text>
                  <Pill label={gift.role === "her" ? "Begin" : "Done"} c={c} onPress={done} />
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
  hero: { fontFamily: FONTS.uiMedium, fontSize: 56, lineHeight: 76, textAlign: "center" },
  title: { fontFamily: FONTS.uiMedium, fontSize: 28, lineHeight: 37, letterSpacing: -0.5, textAlign: "center" },
  name: { fontFamily: FONTS.uiMedium, fontSize: 38, lineHeight: 50, textAlign: "center" },
  lead: { fontFamily: FONTS.uiMedium, fontSize: 20, lineHeight: 28, textAlign: "center" },
  soft: { fontFamily: FONTS.uiRegular, fontSize: 19, lineHeight: 27, textAlign: "center" },
  note: { fontFamily: FONTS.uiMedium, fontSize: 20, lineHeight: 30, textAlign: "center" },
  again: { fontFamily: FONTS.uiRegular, fontSize: 16, lineHeight: 23, textAlign: "center" },
  sign: { fontFamily: FONTS.uiMedium, fontSize: 22, lineHeight: 32, textAlign: "center", marginTop: space(1) },
});
