import { useEffect, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop, SvgXml } from "react-native-svg";

import { SCENES } from "@/scenes";
import { Guard } from "@/scenes/Guard";
import type { GiftPlace } from "@/state/extras";
import { GIFT_DOOR, GIFT_GARDEN as G, GIFT_SKY, SCENE_SKY } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { spray } from "./art/garden";
import { Landscape, Petals } from "./Garden";
import { Arrive } from "./parts";
import type { Tilt } from "./World";

/*
  Her places (owner, 27 Dec: the moon and the little planets were not her at
  all): the same pink garden, with an arched window in a gold frame for each
  place and flowers growing on the frame. She touches one and goes through it.
*/
export type Frame = { x: number; y: number; w: number; h: number };
const LABEL = 40;

/* Two by two under the words, above the meadow; an odd last one stands in the middle. */
export function frames(count: number, w: number, h: number, top: number): Frame[] {
  const rows = Math.max(1, Math.ceil(count / 2));
  const room = h * 0.835 - top;
  const tall = Math.min(212, room / rows - LABEL - 10);
  const wide = Math.min(w * 0.42, tall * 0.84);
  const gap = Math.min(26, (w - wide * 2) / 3);
  const step = Math.min(room / rows, tall + LABEL + 14);
  return Array.from({ length: count }, (_, k) => {
    const alone = k === count - 1 && count % 2 === 1;
    return { x: alone ? (w - wide) / 2 : w / 2 + (k % 2 ? gap / 2 : -gap / 2 - wide), y: top + Math.floor(k / 2) * step, w: wide, h: tall };
  });
}

function Window({ k, place, at, seen, still, onPress }: { k: number; place: GiftPlace; at: Frame; seen: boolean; still: boolean; onPress: () => void }) {
  const sky = SCENE_SKY[place.look];
  const scene = SCENES[place.look];
  const edge = 5;
  const iw = at.w - edge * 2;
  const ih = at.h - edge * 2;
  /* The theme drawn small, cropped to where its picture is. */
  const sh = Math.max(ih, iw * 2.05);
  const top = -(sh - ih) * 0.76;
  const flowers = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" width="${at.w + 40}" height="${at.h + 40}" viewBox="-20 -20 ${at.w + 40} ${at.h + 40}">${spray(at.w, at.h, k)}</svg>`, [at.h, at.w, k]);
  return (
    <View style={{ position: "absolute", left: at.x, top: at.y, width: at.w }}>
      <Arrive at={700 + k * 180} still={still}>
        <Pressable accessibilityRole="button" accessibilityLabel={place.label} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          <View style={{ width: at.w, height: at.h, borderTopLeftRadius: at.w / 2, borderTopRightRadius: at.w / 2, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, backgroundColor: seen ? GIFT_DOOR.gold : G.white, borderWidth: 1.5, borderColor: GIFT_DOOR.gold, padding: edge - 1.5, shadowColor: G.berry, shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }}>
            <View style={{ width: iw, height: ih, borderTopLeftRadius: iw / 2, borderTopRightRadius: iw / 2, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, overflow: "hidden", backgroundColor: sky.mid }}>
              <View pointerEvents="none" style={{ position: "absolute", left: 0, top, width: iw, height: sh }}>
                <Svg width={iw} height={sh} style={StyleSheet.absoluteFill}>
                  <Defs>
                    <LinearGradient id={`gift-w-${place.look}`} x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={sky.top} />
                      <Stop offset="0.55" stopColor={sky.mid} />
                      <Stop offset="1" stopColor={sky.low} />
                    </LinearGradient>
                  </Defs>
                  <Rect width={iw} height={sh} fill={`url(#gift-w-${place.look})`} />
                </Svg>
                <Guard what={`gift window ${place.look}`} color={GIFT_SKY.ink.night}>
                  <scene.Scenery w={iw} h={sh} still />
                </Guard>
              </View>
            </View>
          </View>
          <View pointerEvents="none" style={{ position: "absolute", left: -20, top: -20 }}>
            <SvgXml xml={flowers} width={at.w + 40} height={at.h + 40} />
          </View>
          <Text maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontFamily: FONTS.uiMedium, fontSize: 21, lineHeight: LABEL, color: G.ink, textAlign: "center" }}>
            {place.label}
          </Text>
        </Pressable>
      </Arrive>
    </View>
  );
}

export function Windows({ places, at, tilt, w, h, seen, still, onOpen }: { tilt: Tilt; places: readonly GiftPlace[]; at: readonly Frame[]; w: number; h: number; seen: readonly number[]; still: boolean; onOpen: (k: number) => void }) {
  /* The nearest flowers come back in from where they parted. */
  const part = useSharedValue(still ? 0 : 1);
  useEffect(() => {
    part.value = withTiming(0, { duration: still ? 0 : 1500, easing: Easing.out(Easing.cubic) });
  }, [part, still]);
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Lower than in the opening, so the windows have the sky. */}
      <Landscape w={w} h={h} part={part} tilt={tilt} low={h * 0.25}>
        <Petals w={w} h={h} still={still} />
      </Landscape>
      {places.map((p, k) => (
        <Window key={p.look} k={k} place={p} at={at[k]} seen={seen.includes(k)} still={still} onPress={() => onOpen(k)} />
      ))}
    </View>
  );
}
