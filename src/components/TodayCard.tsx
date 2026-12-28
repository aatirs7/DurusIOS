import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Backdrop } from "@/components/Backdrop";
import { Glass, GlassButton } from "@/components/Glass";
import { HeardAyah } from "@/components/HeardAyah";
import { useQuranType } from "@/components/QuranSheets";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { getRecitation, pauseRecitation, resumeRecitation, stopRecitation, useRecitation } from "@/lib/recitation";
import { canListen, hearAyah } from "@/quran/listen";
import { useIndopak, wordsIn } from "@/quran/indopak";
import { translationName } from "@/quran/qf";
import { loadVerseTranslations, quranApiConfigured } from "@/quran/remote";
import { SURAHS } from "@/quran/tanzil";
import { ayahForDisplay, globalIndex } from "@/quran/text";
import { behindAyah } from "@/quran/whyAyah";
import { useTranslationId, useUrdu } from "@/quran/written";
import { usePrefs } from "@/state/prefs";
import { space } from "@/theme/layout";
import { heardLook } from "@/theme/heardLook";
import { useTheme } from "@/theme/useTheme";

/*
  Today's ayah, opened from Search (owner, 28 Dec): its own card, not the
  reader's. First the Arabic alone, large and still. Then, a swipe or a tap on,
  the translation and what is behind the ayah, with the way into the
  reader. The words and tools of the reader's card are in the reader.
*/

export type TodayAyah = { surah: number; ayah: number };

/* The longer the ayah, the smaller it is set, so most fit without scrolling. */
export const sizeFor = (length: number) => (length < 45 ? 46 : length < 70 ? 40 : length < 140 ? 34 : length < 260 ? 28 : 24);

export function TodayCard({ at, onClose, onRead }: { at: TodayAyah | null; onClose: () => void; onRead: (surah: number, ayah: number) => void }) {
  return at ? <Card key={`${at.surah}:${at.ayah}`} at={at} onClose={onClose} onRead={onRead} /> : null;
}

function Card({ at, onClose, onRead }: { at: TodayAyah; onClose: () => void; onRead: (surah: number, ayah: number) => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const translationId = useTranslationId();
  const key = `${at.surah}:${at.ayah}`;
  const g = globalIndex(at.surah, at.ayah);
  const { script } = useIndopak(at.surah, usePrefs((st) => st.reader)?.font === "indopak");
  const type = useQuranType(undefined, !!script);
  const arabic = script ? script.ayahs[at.ayah - 1] : ayahForDisplay(g);
  const behind = behindAyah(at.surah, at.ayah);

  /* undefined: on its way; null: not to be had now. */
  const [english, setEnglish] = useState<string | null | undefined>(quranApiConfigured() ? undefined : null);
  useEffect(() => {
    let alive = true;
    void loadVerseTranslations([key], translationId).then((c) => alive && setEnglish(c[key] || null));
    return () => {
      alive = false;
    };
  }, [key, translationId]);

  const urdu = useUrdu(english);

  const [page, setPage] = useState(0);
  const [inner, setInner] = useState(width - space(1.5) * 2 - space(1.25) * 2);
  const onLayout = (e: LayoutChangeEvent) => setInner(Math.round(e.nativeEvent.layout.width));
  /*
    The two pages side by side, moved by our own swipe (owner, 28 Dec: could
    swipe on but not back). They were a sideways scroller with one that scrolls
    up and down in each page, and on the second page the inner one kept the
    swipe. This swipe is heard beside the inner scrolling, from anywhere on
    the page.
  */
  const slid = useSharedValue(0);
  const turn = (n: number) => {
    setPage(n);
    slid.value = withTiming(-n * inner, { duration: still ? 0 : 260, easing: Easing.out(Easing.cubic) });
  };
  const go = (n: number) => {
    haptics.select();
    turn(n);
  };
  useEffect(() => {
    slid.value = -page * inner;
    /* Only when the card's width changes; turning moves it otherwise. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inner]);
  const strip = useAnimatedStyle(() => ({ transform: [{ translateX: slid.value }] }));
  const [verse, meaning] = useMemo(() => [Gesture.Native(), Gesture.Native()], []);
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .withTestId("today-swipe")
    .activeOffsetX([-12, 12])
    .failOffsetY([-16, 16])
    .simultaneousWithExternalGesture(verse, meaning)
    .onUpdate((e) => {
      /* Past either end it gives only a little. */
      const x = -page * inner + e.translationX;
      slid.value = x > 0 ? x / 4 : x < -inner ? -inner + (x + inner) / 4 : x;
    })
    .onEnd((e) => {
      const to = e.translationX < -inner / 5 || e.velocityX < -400 ? 1 : e.translationX > inner / 5 || e.velocityX > 400 ? 0 : page;
      if (to !== page) haptics.select();
      turn(to);
    });

  /* Listen (owner, 28 Dec): this one ayah, in the chosen voice, its words lit as they are said. It stops when the card closes. */
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  const rec = useRecitation();
  const onThis = !!rec && rec.mode === "ayah" && rec.surah === at.surah && rec.ayah === at.ayah;
  const sounding = onThis && rec.playing;
  const listen = () => {
    haptics.select();
    if (onThis) return rec.playing ? pauseRecitation() : resumeRecitation();
    hearAyah(at.surah, at.ayah, { translationId, reciterId, page: true });
  };
  useEffect(
    () => () => {
      const r = getRecitation();
      if (r?.mode === "ayah" && r.surah === at.surah && r.ayah === at.ayah) stopRecitation();
    },
    [at.surah, at.ayah],
  );
  const arabicStyle = { fontFamily: type.fontFamily, fontSize: sizeFor(arabic.length), lineHeight: Math.round(sizeFor(arabic.length) * 2.05), color: theme.colors.ink, textAlign: "center" as const, writingDirection: "rtl" as const };

  /* Scale only, as in the reader's card: glass does not draw under a fade. */
  const scale = useSharedValue(still ? 1 : 0.92);
  useEffect(() => {
    scale.value = withTiming(1, { duration: still ? 0 : 300, easing: Easing.out(Easing.cubic) });
  }, [scale, still]);
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const tall = Math.min(600, Math.round((height - insets.top - insets.bottom) * (height < 700 ? 0.86 : 0.74)));
  const slide = { flexGrow: 1, justifyContent: "center" as const, alignItems: "center" as const, paddingHorizontal: space(2.5), paddingVertical: space(2) };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* A window of its own, so it needs its own root for the swipe. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Backdrop onPress={onClose} dark={theme.dark}>
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: space(1.5), paddingTop: insets.top, paddingBottom: insets.bottom }}>
          {/* Taps inside the card must not close it. */}
          <Pressable onPress={() => {}} accessible={false}>
            <Animated.View style={zoom}>
              <Glass style={{ borderRadius: 34, padding: space(1.25), overflow: "hidden" }}>
                <View onLayout={onLayout} style={{ height: tall, borderRadius: 26, backgroundColor: theme.colors.paper, overflow: "hidden" }}>
                  <View style={{ height: 52, alignItems: "center", justifyContent: "center", marginTop: space(1) }}>
                    <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
                      Today&apos;s ayah
                    </Text>
                    {/* The way back to the verse, in sight (owner, 28 Dec: could not get back from the meaning). */}
                    {page > 0 ? (
                      <Pressable accessibilityRole="button" accessibilityLabel="Back to the ayah" onPress={() => go(0)} hitSlop={14} style={{ position: "absolute", left: space(2.25) }}>
                        <Svg width={20} height={20} viewBox="0 0 24 24">
                          <Path d="M15 5l-7 7 7 7" stroke={theme.colors.inkSoft} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        </Svg>
                      </Pressable>
                    ) : null}
                    <Pressable accessibilityRole="button" accessibilityLabel="Close today's ayah" onPress={onClose} hitSlop={12} style={{ position: "absolute", right: space(2.5) }}>
                      <Svg width={16} height={16} viewBox="0 0 24 24">
                        <Path d="M6 6l12 12M18 6L6 18" stroke={theme.colors.inkSoft} strokeWidth={1.8} strokeLinecap="round" fill="none" />
                      </Svg>
                    </Pressable>
                  </View>

                  <GestureDetector gesture={swipe}>
                  <Animated.View collapsable={false} style={[{ flex: 1, flexDirection: "row", width: inner * 2 }, strip]}>
                    <GestureDetector gesture={verse}>
                    <ScrollView style={{ width: inner, flexGrow: 0 }} accessibilityElementsHidden={page !== 0} importantForAccessibility={page === 0 ? "auto" : "no-hide-descendants"} contentContainerStyle={slide} showsVerticalScrollIndicator={false}>
                      <Pressable accessible={false} onPress={() => go(1)} style={{ alignSelf: "stretch", flexGrow: 1, justifyContent: "center" }}>
                        {onThis ? (
                          <HeardAyah surah={at.surah} ayah={at.ayah} words={wordsIn(arabic)} style={arabicStyle} lit={heardLook(theme.dark)} />
                        ) : (
                          <Text selectable={false} style={arabicStyle}>
                            {arabic}
                          </Text>
                        )}
                      </Pressable>
                    </ScrollView>
                    </GestureDetector>

                    <GestureDetector gesture={meaning}>
                    <ScrollView style={{ width: inner, flexGrow: 0 }} accessibilityElementsHidden={page !== 1} importantForAccessibility={page === 1 ? "auto" : "no-hide-descendants"} contentContainerStyle={[slide, { gap: space(3) }]} showsVerticalScrollIndicator={false}>
                      <View style={{ gap: space(1.25), alignItems: "center" }}>
                        <Text style={{ fontSize: english && english.length > 260 ? 17 : 20, lineHeight: english && english.length > 260 ? 26 : 31, ...urdu, textAlign: "center" }}>
                          {english ?? (english === undefined ? "Loading the translation." : "The translation shows once you are connected.")}
                        </Text>
                        {english ? (
                          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                            {translationName(translationId)}
                          </Text>
                        ) : null}
                      </View>
                      {behind ? (
                        <View style={{ alignSelf: "stretch", borderRadius: 20, backgroundColor: theme.colors.lapisWash, paddingVertical: space(2), paddingHorizontal: space(2), gap: space(0.75) }}>
                          <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
                            Behind this ayah
                          </Text>
                          <Text style={{ textAlign: "center" }}>{behind.text}</Text>
                          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                            {`From ${behind.from}`}
                          </Text>
                        </View>
                      ) : null}
                    </ScrollView>
                    </GestureDetector>
                  </Animated.View>
                  </GestureDetector>

                  <View style={{ alignItems: "center", gap: space(1.5), paddingTop: space(1), paddingBottom: space(2.25), paddingHorizontal: space(2.5) }}>
                    <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                      {`${SURAHS[at.surah - 1].en} ${key}`}
                    </Text>
                    <View accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: 2, now: page + 1 }} style={{ flexDirection: "row", gap: 6 }}>
                      {[0, 1].map((k) => (
                        <View key={k} style={{ width: k === page ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: k === page ? theme.colors.lapis : theme.colors.rule }} />
                      ))}
                    </View>
                    <View style={{ alignSelf: "stretch" }}>
                      {page === 0 ? (
                        <View style={{ flexDirection: "row", gap: space(1.25) }}>
                          {canListen() ? (
                            <View style={{ flex: 1 }}>
                              <GlassButton label={sounding ? "Pause" : "Listen"} onPress={listen} />
                            </View>
                          ) : null}
                          <View style={{ flex: 1.5 }}>
                            <GlassButton label="What it means" onPress={() => go(1)} />
                          </View>
                        </View>
                      ) : (
                        <GlassButton
                          label="Open in the reader"
                          onPress={() => {
                            onClose();
                            onRead(at.surah, at.ayah);
                          }}
                        />
                      )}
                    </View>
                  </View>
                </View>
              </Glass>
            </Animated.View>
          </Pressable>
        </View>
      </Backdrop>
      </GestureHandlerRootView>
    </Modal>
  );
}
