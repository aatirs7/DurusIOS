import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Glass } from "@/components/Glass";
import { SendAyah } from "@/gift/SendAyah";
import { ShareSheet } from "@/components/ShareSheet";
import { TranslationLine } from "@/components/QuranLayers";
import { Text } from "@/components/Text";
import { heardLook } from "@/theme/heardLook";
import { haptics } from "@/lib/haptics";
import { getRecitation, pauseRecitation, resumeRecitation, stopRecitation, useRecitation, useRecitedWord } from "@/lib/recitation";
import { canPlayWordAudio, playAudio, playClip } from "@/lib/wordAudio";
import { localAudio, localSurah, localWord } from "@/quran/offlineAudio";
import { SpeedButton } from "@/components/SpeedButton";
import { hearAyah as playAyah } from "@/quran/listen";
import { isCut } from "@/quran/reciters";
import { usePrefs, type CardLayer } from "@/state/prefs";
import { wordAudioFor, type QfAyah, type QfWord } from "@/quran/qf";
import { RADIUS, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";
import { Backdrop } from "@/components/Backdrop";

/*
  Long press an ayah and it lifts off the page into a Liquid Glass zoom: the
  ayah large, every word over its reading and meaning, the translation, and the
  ayah's actions. Tap a word to zoom in on that word and hear it; the speaker
  in the corner recites the whole ayah (on builds with the audio module).
  The speaker is a play and pause switch on the app's one recitation
  (src/lib/recitation.ts): if the surah is already playing this ayah, it
  pauses and resumes that. Closing the zoom stops what the zoom started, and
  leaves a surah that was already playing alone.

  The glass is the frame and the controls. The Quran text and its layers sit on
  a solid paper panel inside it, so they stay legible whatever is behind.

  The zoom grows in by scale, never by fading: glass does not draw under an
  animated opacity. The dim behind is a plain view, so it may fade.

  The Arabic of the ayah is the Tanzil text the reader shows, verbatim. Words,
  meanings, readings and the translation are Quran Foundation's, as delivered.
*/

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  /* The ayah shown, for Share. */
  at: { surah: number; ayah: number };
  arabic: string;
  quran: { fontFamily: string };
  layer: QfAyah | null;
  layerState: "ready" | "loading" | "unavailable" | "error";
  translationName: string | null;
  memorized: boolean;
  understood: boolean;
  bookmarked: boolean;
  onMemorized: () => void;
  onUnderstood: () => void;
  onBookmark: () => void;
  /* Practise this passage by reciting; only on a build that can listen. */
  onRecite?: () => void;
  /* Listen to the surah from this ayah to its end (the reader's Listen). */
  onListenFrom?: () => void;
  /* Repeat this ayah until stopped (owner, 17 Dec). It goes on after the zoom closes; the reader's small player stops it. */
  onLoop?: () => void;
  looping?: boolean;
  /* Opens as the Arabic alone, large, every time; its names are switched on for that one look (owner, 17 Dec: on the mushaf it is a zoom). */
  plain?: boolean;
  /* Goes on to the reader, for a card opened away from it (today's ayah on Search; owner, 28 Dec). */
  onRead?: () => void;
};

const useStyles = makeStyles((t) => ({
  frame: { borderRadius: 30, padding: space(1.25), overflow: "hidden" },
  panel: { borderRadius: 22, backgroundColor: t.colors.paper, padding: space(2.25), gap: space(2) },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  words: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", gap: space(1.25), rowGap: space(1.5) },
  word: { alignItems: "center", borderRadius: 14, paddingHorizontal: space(0.75), paddingVertical: space(0.5), maxWidth: 150 },
  wordOn: { backgroundColor: t.colors.lapisWash },
  focus: { alignItems: "center", gap: space(0.5), borderRadius: 18, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.rule, paddingVertical: space(2), paddingHorizontal: space(2) },
  /* The three names wrap where they are wider than the card (a narrow phone, larger text). */
  shows: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space(2.5), rowGap: space(1), marginTop: -space(0.5) },
  section: { gap: space(0.75), alignItems: "center" },
  bar: { flexDirection: "row", alignSelf: "center", borderRadius: RADIUS.pill, padding: 4, gap: 2, overflow: "hidden", marginTop: space(1.25) },
  tool: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: space(1), paddingHorizontal: space(1.5), borderRadius: RADIUS.pill },
}));

/* The card's layers: the reading and the meaning under each word, and the translation below. */
const CARD_LAYERS: [CardLayer, string][] = [
  ["transliteration", "Transliteration"],
  ["meanings", "Word by word"],
  ["translation", "Translation"],
];

/* A play triangle with a speaker's sound waves. */
const PLAY = "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11";
/* Understood: a light bulb (owner, 17 Dec: an eye said nothing about it). */
export const BULB = "M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z";
/* Two bars: pause. */
const PAUSE = "M9 6.5v11M15 6.5v11";

function Icon({ d, color, size = 18 }: { d: string; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function stopOwnSound() {
  const mode = getRecitation()?.mode;
  if (mode !== "surah" && mode !== "loop") stopRecitation();
}

export function AyahZoom(p: Props) {
  const s = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  /*
    The bar under the card holds two words and three icons, about 362 points
    with Recite; the card's inside is the screen less 44. That fits a 430
    wide phone only: on 393 the Share icon was pushed against the edge, and
    on 375 it was cut off. So narrower phones get less padding in each
    button (40 points back), and the two words may shrink a little before
    anything is cut (larger text, or a narrower phone still).
  */
  const snug = width < 410 ? { paddingHorizontal: space(1) } : null;
  const still = useReducedMotion();
  const [focus, setFocus] = useState<QfWord | null>(null);
  /* Share opens its sheet inside this modal: a second modal beside it may not present. */
  const [sharing, setSharing] = useState(false);
  /* Sound needs the build with the audio module; older builds stay silent. */
  const canHear = canPlayWordAudio();
  const reciterId = usePrefs((st) => st.reciterId) ?? 7;
  /* Downloaded for offline listening: the verse file on the phone, or the surah's recording. */
  const local = p.layer ? localAudio(reciterId, p.layer.key, p.layer.audio?.url) : null;
  const [surah, ayahNo] = (p.layer?.key ?? "0:0").split(":").map(Number);
  const cut = isCut(reciterId) && !!p.layer;
  const rec = useRecitation();
  /* The app's recitation is on this very ayah (just this ayah, or the surah passing through it). */
  const onThis = !!rec && rec.surah === surah && rec.ayah === ayahNo;
  const sounding = onThis && rec.playing;
  const saying = useRecitedWord(surah, ayahNo);
  const translationId = usePrefs((st) => st.translationId) ?? 20;
  const lit = heardLook(theme.dark);
  const downloaded = surah ? localSurah(reciterId, surah) : null;
  const inSurah = downloaded?.seek ? downloaded : null;
  /* What the card shows around the ayah; the choice is kept. */
  const hidden = usePrefs((st) => st.cardHidden) ?? [];
  const toggleKept = usePrefs((st) => st.toggleCard);
  const [asked, setAsked] = useState<CardLayer[]>([]);
  const shows = (layer: CardLayer) => (p.plain ? asked.includes(layer) : !hidden.includes(layer));
  const toggleCard = (layer: CardLayer) => (p.plain ? setAsked((x) => (x.includes(layer) ? x.filter((y) => y !== layer) : [...x, layer])) : toggleKept(layer));
  const alone = !!p.plain && asked.length === 0;
  const hearAyah = () => {
    if (!p.layer) return;
    if (onThis) return rec.playing ? pauseRecitation() : resumeRecitation();
    playAyah(surah, ayahNo, { translationId, reciterId, audio: p.layer.audio ?? null });
  };
  /* A word: cut from the downloaded recording when there is one (works
     offline), else Quran Foundation's word recording, streamed. */
  const hearWord = (w: QfWord) => {
    const seg = p.layer?.audio?.segments.find((x) => x[1] === w.position);
    const cut = localWord(reciterId, surah, ayahNo, w.position);
    if (cut) playClip(cut.uri, cut.from, cut.to);
    else if (local && seg) playClip(local, seg[2], seg[3]);
    else if (p.layer) playAudio(wordAudioFor(p.layer.key, w.position));
  };

  /* Closing (or unmounting, which is how the reader closes it) stops the
     ayah or word the zoom played; a surah playing on keeps going. */
  useEffect(() => stopOwnSound, []);

  /* Scale only: a zoom, never a fade, so the glass is always drawn. */
  const scale = useSharedValue(still ? 1 : 0.88);
  useEffect(() => {
    if (!p.visible) {
      setFocus(null);
      setSharing(false);
      setAsked((x) => (x.length > 0 ? [] : x));
      stopOwnSound();
      scale.value = still ? 1 : 0.88;
      return;
    }
    scale.value = withTiming(1, { duration: still ? 0 : 260, easing: Easing.out(Easing.cubic) });
  }, [p.visible, still, scale]);
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const big = { fontFamily: p.quran.fontFamily, color: theme.colors.ink, writingDirection: "rtl" as const, textAlign: "center" as const };

  return (
    <Modal visible={p.visible} transparent animationType="fade" onRequestClose={p.onClose} statusBarTranslucent>
      <Backdrop onPress={p.onClose} dark={theme.dark}>
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: space(1.5), paddingTop: insets.top + space(2), paddingBottom: insets.bottom + space(2) }}>
          {/* Taps inside the card must not close it. */}
          <Pressable onPress={() => {}} accessible={false}>
            <Animated.View style={zoom}>
              <Glass style={s.frame}>
                <View style={s.panel}>
                  <View style={s.head}>
                    <Text variant="eyebrow" color="inkSoft">
                      {p.title}
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: space(2.5) }}>
                      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={p.onClose} hitSlop={10}>
                        <Icon d="M6 6l12 12M18 6L6 18" color={theme.colors.inkSoft} size={16} />
                      </Pressable>
                    </View>
                  </View>

                  {/* Tap a name to show or hide it (owner, 17 Dec). */}
                  {p.layer && !focus ? (
                    <View style={s.shows}>
                      {CARD_LAYERS.map(([layer, name]) => (
                        <Pressable
                          key={layer}
                          accessibilityRole="switch"
                          accessibilityLabel={name}
                          accessibilityState={{ checked: shows(layer) }}
                          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                          onPress={() => {
                            haptics.select();
                            toggleCard(layer);
                          }}
                        >
                          <Text variant="label" color={shows(layer) ? "lapis" : "inkFaint"}>
                            {name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}

                  <ScrollView style={{ maxHeight: height * 0.62 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
                    {focus ? (
                      <Pressable accessibilityRole="button" accessibilityLabel="Back to the ayah" onPress={() => setFocus(null)} style={s.focus}>
                        <Text selectable={false} style={[big, { fontSize: 64, lineHeight: 120 }]}>
                          {focus.text}
                        </Text>
                        {focus.translit ? (
                          <Text color="inkSoft" style={{ fontStyle: "italic", fontSize: 18 }}>
                            {focus.translit}
                          </Text>
                        ) : null}
                        {focus.meaning ? <Text style={{ fontSize: 18, textAlign: "center" }}>{focus.meaning}</Text> : null}
                        {canHear && (focus.audio || local || inSurah || cut) ? (
                          <Pressable accessibilityRole="button" accessibilityLabel="Listen" onPress={() => hearWord(focus)} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingTop: space(1) }}>
                            <Icon d={PLAY} color={theme.colors.lapis} size={16} />
                            <Text variant="label" color="lapis">
                              Listen again
                            </Text>
                          </Pressable>
                        ) : null}
                        <Text variant="label" color="inkFaint" style={{ paddingTop: space(0.5) }}>
                          Tap to go back to the ayah
                        </Text>
                      </Pressable>
                    ) : p.layer ? (
                      /* Each word over its meaning and reading; tap one to zoom in. */
                      <View style={s.words}>
                        {p.layer.words.map((w) => (
                          <Pressable key={w.position} accessibilityRole="button" accessibilityLabel={w.meaning ?? `Word ${w.position}`} onPress={() => {
                              setFocus(w);
                              /* Tapping a word says it, unless the surah is playing on (it would cut it off). */
                              if (canHear && !(getRecitation()?.mode !== "ayah" && getRecitation()?.playing)) hearWord(w);
                            }} style={s.word}>
                            <Text selectable={false} style={[big, alone ? { fontSize: 44, lineHeight: 84 } : { fontSize: 34, lineHeight: 64 }, saying === w.position && lit]}>
                              {w.text}
                            </Text>
                            {shows("transliteration") && w.translit ? (
                              <Text variant="label" color="inkSoft" style={{ fontStyle: "italic", textAlign: "center" }}>
                                {w.translit}
                              </Text>
                            ) : null}
                            {shows("meanings") && w.meaning ? (
                              <Text variant="label" style={{ textAlign: "center" }}>
                                {w.meaning}
                              </Text>
                            ) : null}
                          </Pressable>
                        ))}
                      </View>
                    ) : (
                      <Text selectable={false} style={[big, p.plain ? { fontSize: 44, lineHeight: 90 } : { fontSize: 36, lineHeight: 76 }]}>
                        {p.arabic}
                      </Text>
                    )}

                    {p.layer?.translation && shows("translation") ? (
                      <View style={s.section}>
                        <Text variant="eyebrow" color="inkSoft">
                          {p.translationName ?? "Translation"}
                        </Text>
                        {/* No footnote marks on the card; the words being recited are lit here too. */}
                        <TranslationLine
                          ayah={{ ...p.layer, translation: p.layer.translation.filter((x) => "text" in x) }}
                          colors={{ ink: theme.colors.ink, soft: theme.colors.inkSoft, rule: theme.colors.rule, accent: theme.colors.lapis }}
                          onFootnote={() => {}}
                          centred
                          heard={onThis ? { translationId, lit } : null}
                        />
                      </View>
                    ) : null}

                    {/* Listening, here in the card: this ayah alone, its speed, and on repeat. The card stays open. */}
                    {canHear && p.layer && !focus ? (
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(3) }}>
                        <SpeedButton soft={theme.colors.inkSoft} on={theme.colors.lapis} style={{ minWidth: 44, height: 36, justifyContent: "center" }} />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={sounding ? "Pause the ayah" : onThis ? "Carry on playing the ayah" : "Play the ayah"}
                          accessibilityState={{ selected: sounding }}
                          onPress={hearAyah}
                          hitSlop={10}
                          style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.lapisWash }}
                        >
                          <Icon d={sounding ? PAUSE : "M8 5.5v13l10.5-6.5z"} color={theme.colors.lapis} size={20} />
                        </Pressable>
                        {p.onLoop ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={p.looping ? "Stop repeating the ayah" : "Repeat the ayah"}
                            accessibilityState={{ selected: !!p.looping }}
                            onPress={p.onLoop}
                            hitSlop={10}
                            style={{ width: 44, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: p.looping ? theme.colors.lapisWash : "transparent" }}
                          >
                            <Icon d="M17 2.5l3.5 3.5L17 9.5M3.5 11.5V10a4 4 0 0 1 4-4h13M7 21.5L3.5 18 7 14.5M20.5 12.5V14a4 4 0 0 1-4 4h-13" color={theme.colors.lapis} size={17} />
                          </Pressable>
                        ) : (
                          <View style={{ width: 44 }} />
                        )}
                      </View>
                    ) : null}

                    {focus ? null : <SendAyah surah={p.at.surah} ayah={p.at.ayah} />}

                    {p.layerState === "loading" && !p.plain ? (
                      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                        Loading the words, transliteration and translation.
                      </Text>
                    ) : null}
                    {p.layerState === "unavailable" ? (
                      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                        Word by word, transliteration and translation are not available right now.
                      </Text>
                    ) : null}
                    {p.layerState === "error" ? (
                      <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                        You are offline. This shows once you are connected.
                      </Text>
                    ) : null}
                  </ScrollView>
                  {p.onRead && !focus ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Open in the reader" onPress={p.onRead} hitSlop={8} style={{ alignSelf: "center" }}>
                      <Text variant="label" color="lapis" style={{ textAlign: "center" }}>
                        Open in the reader
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <Glass interactive style={s.bar}>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: p.memorized }} onPress={p.onMemorized} style={[s.tool, snug, { flexShrink: 1 }, p.memorized && { backgroundColor: theme.colors.saffron }]}>
                    <Icon d="M5 12.5l4.5 4.5L19 7.5" color={p.memorized ? theme.colors.paper : theme.colors.saffron} />
                    <Text variant="label" color={p.memorized ? "paper" : "ink"} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flexShrink: 1 }}>
                      Memorized
                    </Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: p.understood }} onPress={p.onUnderstood} style={[s.tool, snug, { flexShrink: 1 }, p.understood && { backgroundColor: theme.colors.verdigris }]}>
                    <Icon
                      d={BULB}
                      color={p.understood ? theme.colors.paper : theme.colors.verdigris}
                    />
                    <Text variant="label" color={p.understood ? "paper" : "ink"} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flexShrink: 1 }}>
                      Understood
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={p.bookmarked ? "Remove bookmark" : "Bookmark"}
                    onPress={p.onBookmark}
                    style={[s.tool, snug, p.bookmarked && { backgroundColor: theme.colors.lapis }]}
                  >
                    <Icon d="M6.5 3.5h11v17l-5.5-4-5.5 4z" color={p.bookmarked ? theme.colors.paper : theme.colors.lapis} />
                  </Pressable>
                  {p.onRecite ? (
                    <Pressable accessibilityRole="button" accessibilityLabel="Recite from here" onPress={p.onRecite} style={[s.tool, snug]}>
                      <Icon d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5" color={theme.colors.lapis} />
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" accessibilityLabel="Share" onPress={() => setSharing(true)} style={[s.tool, snug]}>
                    <Icon d="M12 15V3.5M7.5 8L12 3.5 16.5 8M5 12.5v6a2 2 0 002 2h10a2 2 0 002-2v-6" color={theme.colors.lapis} />
                  </Pressable>
                </Glass>
              </Glass>
            </Animated.View>
          </Pressable>
        </View>
      </Backdrop>
      <ShareSheet
        visible={sharing && p.visible}
        onClose={() => setSharing(false)}
        surah={p.at.surah}
        from={p.at.ayah}
        translations={p.layer ? [p.layer.translation] : null}
      />
    </Modal>
  );
}
