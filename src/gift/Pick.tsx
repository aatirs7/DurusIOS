import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptics } from "@/lib/haptics";
import { SCENES } from "@/scenes";
import { SceneGround } from "@/scenes/SceneGround";
import { MARGIN, space } from "@/theme/layout";
import { PRIVATE_NAMES, THEMES, withAlpha, type PrivateKey } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { Layer } from "./Layer";
import { Arrive, Pill } from "./parts";
import { Words } from "./Words";

/*
  She chooses the theme she starts on (owner, 28 Dec: not the Princess look by
  default). Touching one turns the whole screen into it, so she sees it before
  she takes it; nothing is chosen for her, so the way on comes with her choice.
  It is put on when the welcome ends (gift/GiftHost).
*/
export function Pick({ looks, from, picked, still, again = false, onPick, onNext }: { looks: readonly PrivateKey[]; /* The look it opens on: the last one she was shown. */ from: PrivateKey; picked: PrivateKey | null; still: boolean; /* Watching it again: she already has a theme, and may keep it. */ again?: boolean; onPick: (look: PrivateKey) => void; onNext: () => void }) {
  const insets = useSafeAreaInsets();
  const look = picked ?? from;
  const [under, setUnder] = useState<PrivateKey | null>(null);
  const c = THEMES[look].colors;
  return (
    <View testID="gift-pick" style={{ flex: 1 }}>
      {under ? <SceneGround key={`u-${under}`} look={under} dark={THEMES[under].dark} /> : null}
      <Layer key={`l-${look}`} look={look} still={still || under === null} />
      <View style={{ flex: 1, paddingTop: insets.top + space(1.5), paddingBottom: insets.bottom + space(3), paddingHorizontal: MARGIN }}>
        {/* High on the page: every look has its scenery low, and that is what she is choosing. */}
        <Arrive at={200} still={still} style={{ borderRadius: 28, backgroundColor: withAlpha(c.surface, 0.88), padding: space(1), paddingTop: space(2), gap: space(1) }}>
          <Words still={still} at={200} text={"Which one do you want\nto start with?"} style={{ fontFamily: FONTS.uiMedium, fontSize: 24, lineHeight: 32, letterSpacing: -0.4, textAlign: "center", color: c.ink }} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }}>
            {looks.map((k) => {
              const on = k === picked;
              const Glyph = SCENES[k].Icon;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={PRIVATE_NAMES[k]}
                  onPress={() => {
                    if (on) return;
                    haptics.select();
                    if (k !== look) setUnder(look);
                    onPick(k);
                  }}
                  style={({ pressed }) => ({ width: "33.33%", minHeight: 54, alignItems: "center", justifyContent: "center", gap: 2, paddingVertical: 4, paddingHorizontal: 2, borderRadius: 18, backgroundColor: on ? withAlpha(c.ink, 0.12) : "transparent", opacity: pressed ? 0.6 : 1 })}
                >
                  <Glyph color={c.ink} size={22} />
                  <Text maxFontSizeMultiplier={1.1} numberOfLines={2} style={{ fontFamily: on ? FONTS.uiMedium : FONTS.uiRegular, fontSize: 12.5, lineHeight: 16, color: c.ink, textAlign: "center" }}>
                    {PRIVATE_NAMES[k]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Arrive>
        <View style={{ flex: 1 }} />
        {picked || again ? <Pill label={picked ? "Start with this one" : "Keep the one I have"} c={c} onPress={onNext} /> : null}
      </View>
    </View>
  );
}
