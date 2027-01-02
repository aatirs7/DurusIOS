import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Image, KeyboardAvoidingView, Modal, Pressable, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { Arabic } from "@/components/Arabic";
import { FeedbackForm } from "@/components/FeedbackForm";
import { Text } from "@/components/Text";
import type { FeedbackKind } from "@/lib/feedback";
import { haptics } from "@/lib/haptics";
import { playRecitation, stopRecitation, useRecitation } from "@/lib/recitation";
import { canLocate } from "@/prayer/location";
import { atKaaba, linedUp, qiblaFrom } from "@/prayer/qibla";
import { QiblaDial } from "@/prayer/QiblaDial";
import { useQibla } from "@/prayer/useQibla";
import { PRAYER_NAMES } from "@/prayer/times";
import { canListen, standIn } from "@/quran/listen";
import { ayahAudioUrl } from "@/quran/remote";
import { spokenUrl, spokenVoice, spokenVoices } from "@/quran/spoken";
import { AYAHS, SURAHS } from "@/quran/tanzil";
import { usePrayer } from "@/state/prayer";
import { usePrefs } from "@/state/prefs";
import { HADITHS } from "@/widgets/hadith";
import { MARGIN, space } from "@/theme/layout";
import { WIDGET_LOOKS, WIDGET_PAINTS, WIDGET_SKIES, withAlpha, type Hex, type WidgetSky } from "@/theme/tokens";
import { FONTS } from "@/theme/typography";

import { Rise, useRun } from "./core";

/*
  What's new, full screen (owner, 1 Jan: "fullscreen, clean, nice, not like the
  helper guide things, more like the widget intro"). One thing to a page: a
  picture of it that moves, a headline, one sentence. Each page has a sky of
  its own, from dawn to night, and one fades into the next; nothing slides.
*/

const NIGHT = WIDGET_SKIES[5];
const WHITE: Hex = NIGHT.ink;
const QURAN = "AmiriQuran_400Regular";
/* The opening and the closing page: the first light over the hills. */
const DARK = WIDGET_SKIES[0];
const DAWN = WIDGET_SKIES[4];
const COVER: WidgetSky = { ...NIGHT, top: DARK.top, low: DAWN.top };
const ICON = require("../../../assets/brand/icon.png");

type Box = { w: number; h: number; sky: WidgetSky; onAsk?: (kind: FeedbackKind) => void };

/* ---------- The translation: the ayah, then its meaning, really heard (owner, 1 Jan) ---------- */
function Hear({ w, h, sky }: Box) {
  const tight = h < 420;
  const big = Math.min(tight ? 42 : 54, w * 0.148);
  const [on, setOn] = useState(true);
  const wanted = useRef(true);
  const rec = useRecitation();
  const ours = useRef(false);
  const playing = !!rec?.playing && rec.surah === 94 && rec.ayah === 5;
  const saying = playing && !!rec?.speaking;
  const reciter = usePrefs((st) => st.reciterId) ?? 7;
  const canHear = canListen();
  useEffect(() => {
    if (canHear) void spokenVoices();
    /* Nothing of it is heard on the next page. */
    return () => {
      if (ours.current) stopRecitation();
    };
  }, [canHear]);
  const play = () => {
    if (!canHear) return;
    ours.current = true;
    /* Its own choice, for this page alone: the reader's setting stays as it is. */
    playRecitation("ayah", 94, 5, 5, async () => (await ayahAudioUrl("94:5", reciter)) ?? standIn("94:5", reciter), {
      after: async () => {
        const v = wanted.current ? await spokenVoice("en") : null;
        return v && wanted.current ? spokenUrl(v, 94, 5) : null;
      },
    });
  };
  const stop = () => {
    ours.current = false;
    stopRecitation();
  };
  const arabicAt = useSharedValue(1);
  const englishAt = useSharedValue(1);
  useEffect(() => {
    arabicAt.value = withTiming(saying ? 0.45 : 1, { duration: 350 });
    englishAt.value = withTiming(!on ? 0 : playing && !saying ? 0.35 : 1, { duration: 350 });
  }, [on, playing, saying, arabicAt, englishAt]);
  const arabic = useAnimatedStyle(() => ({ opacity: arabicAt.value }));
  const english = useAnimatedStyle(() => ({ opacity: englishAt.value }));
  const pill = { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 50, paddingHorizontal: 20, borderRadius: 25 } as const;
  return (
    <View style={{ width: w, alignItems: "center", gap: space(tight ? 1.25 : 3) }}>
      <Animated.View style={[{ alignSelf: "stretch" }, arabic]}>
        <Arabic maxFontSizeMultiplier={1} style={{ fontFamily: QURAN, fontSize: big, lineHeight: big * 2.2, color: sky.ink }}>
          {AYAHS["94:5"]}
        </Arabic>
      </Animated.View>
      <View style={{ flexDirection: "row", gap: 7, height: tight ? 26 : 44, alignItems: "center" }}>
        {BARS.map((_, i) => (
          <Bar key={i} i={i} on={playing} tall={tight ? 26 : 44} wide={5} color={withAlpha(sky.ink, 0.55)} />
        ))}
      </View>
      <Animated.View style={english}>
        <Text maxFontSizeMultiplier={1.1} style={{ color: sky.ink, fontFamily: FONTS.uiMedium, fontSize: tight ? 21 : 25, lineHeight: tight ? 28 : 33, textAlign: "center" }}>
          {"For indeed, with hardship\n[will be] ease."}
        </Text>
        <Text variant="label" style={{ color: sky.soft, textAlign: "center", paddingTop: 6 }}>
          94:5, Saheeh International
        </Text>
      </Animated.View>
      <View style={{ flexDirection: "row", gap: space(1) }}>
        {canHear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={playing ? "Stop" : "Listen"}
            onPress={() => {
              haptics.select();
              if (playing) stop();
              else play();
            }}
            style={{ ...pill, backgroundColor: sky.ink }}
          >
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d={playing ? "M6 6h12v12H6z" : "M7 4.5v15l12-7.5z"} fill={WHITE} />
            </Svg>
            <Text maxFontSizeMultiplier={1.1} style={{ color: WHITE, fontFamily: FONTS.uiMedium }}>
              {playing ? "Stop" : "Listen"}
            </Text>
          </Pressable>
        ) : null}
        {/* The button itself, to try: each tap is heard, with the meaning or without. */}
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: on }}
          accessibilityLabel="Translation"
          onPress={() => {
            haptics.select();
            wanted.current = !on;
            setOn(!on);
            if (!playing) play();
            else if (on && saying) stop();
          }}
          style={{ ...pill, backgroundColor: withAlpha(sky.ink, on ? 0.22 : 0.07) }}
        >
          <Svg width={19} height={19} viewBox="0 0 24 24">
            <Path d={`M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z${on ? "M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4" : ""}`} stroke={on ? sky.ink : sky.soft} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
          <Text maxFontSizeMultiplier={1.1} style={{ color: on ? sky.ink : sky.soft, fontFamily: FONTS.uiMedium }}>
            {on ? "Translation on" : "Translation off"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/* ---------- A phone, its lower part past the edge of the picture ---------- */
function Phone({ w, h, top, low, children }: { w: number; h: number; top: Hex; low: Hex; children: ReactNode }) {
  const rim = w * 0.035;
  const r = w * 0.17;
  return (
    <View style={{ width: w, height: h, overflow: "hidden", borderTopLeftRadius: r, borderTopRightRadius: r, backgroundColor: WIDGET_PAINTS.charcoal.top, paddingTop: rim, paddingHorizontal: rim }}>
      <View style={{ flex: 1, overflow: "hidden", borderTopLeftRadius: r - rim, borderTopRightRadius: r - rim }}>
        <Svg width={w} height={h} style={{ position: "absolute" }}>
          <Defs>
            <LinearGradient id="newsWall" x1="0" y1="0" x2="0.3" y2="1">
              <Stop offset="0" stopColor={top} />
              <Stop offset="1" stopColor={low} />
            </LinearGradient>
          </Defs>
          <Rect width={w} height={h} fill="url(#newsWall)" />
        </Svg>
        <View style={{ position: "absolute", top: w * 0.03, alignSelf: "center", width: w * 0.28, height: w * 0.08, borderRadius: w * 0.04, backgroundColor: WIDGET_PAINTS.charcoal.top }} />
        <View style={{ alignItems: "center", paddingTop: w * 0.17 }}>{children}</View>
      </View>
    </View>
  );
}

function LockClock({ w, day, time }: { w: number; day: string; time: string }) {
  return (
    <>
      <Text allowFontScaling={false} style={{ color: withAlpha(WHITE, 0.85), fontFamily: FONTS.uiMedium, fontSize: w * 0.052, lineHeight: w * 0.07 }}>
        {day}
      </Text>
      <Text allowFontScaling={false} style={{ color: WHITE, fontFamily: FONTS.uiMedium, fontSize: w * 0.25, lineHeight: w * 0.28, letterSpacing: -w * 0.008 }}>
        {time}
      </Text>
    </>
  );
}

/* ---------- Listening with the phone locked ---------- */
const BARS = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.55, 0.8, 0.4, 0.7, 0.95, 0.5, 0.65, 0.3];
function Bar({ i, tall, on, wide, color = WIDGET_LOOKS.lapis.glow }: { i: number; tall: number; on: boolean; wide: number; color?: string }) {
  const still = useReducedMotion();
  const v = useSharedValue(0.35);
  useEffect(() => {
    if (!on || still) {
      v.value = withTiming(on ? BARS[i] : 0.14, { duration: 300 });
      return;
    }
    v.value = withDelay(i * 70, withRepeat(withTiming(BARS[i], { duration: 420 + (i % 4) * 90, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(v);
  }, [on, still, v, i]);
  const a = useAnimatedStyle(() => ({ transform: [{ scaleY: v.value }] }));
  return <Animated.View style={[{ width: wide, height: tall, borderRadius: wide / 2, backgroundColor: color }, a]} />;
}

function Locked({ w, h }: Box) {
  const [on, setOn] = useState(true);
  const pw = Math.min(w * 0.86, h * 0.8);
  const glyph = (d: string, size: number) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} fill={WHITE} />
    </Svg>
  );
  return (
    <Phone w={pw} h={h} top={WIDGET_PAINTS.ocean.top} low={WIDGET_PAINTS.plum.low}>
      <LockClock w={pw} day="Friday, January 1" time="9:41" />
      <View style={{ width: pw * 0.84, marginTop: pw * 0.1, borderRadius: pw * 0.085, padding: pw * 0.055, gap: pw * 0.045, backgroundColor: withAlpha(WHITE, 0.16), borderWidth: 1, borderColor: withAlpha(WHITE, 0.22) }}>
        <View style={{ alignItems: "center" }}>
          <Text allowFontScaling={false} style={{ color: WHITE, fontFamily: FONTS.uiMedium, fontSize: pw * 0.062, lineHeight: pw * 0.08, textAlign: "center" }}>
            {`${SURAHS[66].en} 67:5`}
          </Text>
          <Text allowFontScaling={false} style={{ color: withAlpha(WHITE, 0.75), fontSize: pw * 0.046, lineHeight: pw * 0.062, textAlign: "center" }}>
            Durus
          </Text>
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: pw * 0.018, height: pw * 0.13 }}>
          {BARS.map((_, i) => (
            <Bar key={i} i={i} on={on} tall={pw * 0.13} wide={pw * 0.016} />
          ))}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: pw * 0.13 }}>
          {glyph("M19 6v12L10 12zM6 6h2.4v12H6z", pw * 0.095)}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={on ? "Pause" : "Play"}
            hitSlop={14}
            onPress={() => {
              haptics.select();
              setOn(!on);
            }}
          >
            {glyph(on ? "M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" : "M7.5 4.5v15l12-7.5z", pw * 0.13)}
          </Pressable>
          {glyph("M5 6v12l9-6zM15.6 6H18v12h-2.4z", pw * 0.095)}
        </View>
      </View>
    </Phone>
  );
}

/* ---------- The adhan: it goes out over the town, and the phone says it ---------- */
function Call({ i, size, color }: { i: number; size: number; color: Hex }) {
  const still = useReducedMotion();
  const v = useSharedValue(still ? 0.25 + i * 0.22 : 0);
  useEffect(() => {
    if (still) return;
    v.value = withDelay(i * 1300, withRepeat(withTiming(1, { duration: 3900, easing: Easing.out(Easing.quad) }), -1, false));
    return () => cancelAnimation(v);
  }, [still, v, i]);
  const a = useAnimatedStyle(() => ({ opacity: 0.75 * (1 - v.value), transform: [{ scale: 0.08 + 0.92 * v.value }] }));
  return <Animated.View style={[{ position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color, backgroundColor: withAlpha(color, 0.07) }, a]} />;
}

function Adhan({ w, h, sky }: Box) {
  const full = w + MARGIN * 2;
  const town = full * 0.62;
  const ring = full * 1.15;
  /* The minaret's balcony, in the drawing's 400 by 250. */
  const mx = (292 / 400) * full;
  const my = h - town + (62 / 250) * town;
  const name = PRAYER_NAMES[3];
  const dark = WIDGET_PAINTS.plum.top;
  return (
    <View style={{ width: full, height: h }}>
      <View style={{ position: "absolute", left: mx - ring / 2, top: my - ring / 2, width: ring, height: ring, alignItems: "center", justifyContent: "center" }}>
        {[0, 1, 2].map((i) => (
          <Call key={i} i={i} size={ring} color={WHITE} />
        ))}
      </View>
      <Svg width={full + 4} height={town} viewBox="0 0 400 250" preserveAspectRatio="none" style={{ position: "absolute", bottom: -1, left: -2 }}>
        <Defs>
          <LinearGradient id="newsTown" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={dark} />
            <Stop offset="1" stopColor={NIGHT.top} />
          </LinearGradient>
          <RadialGradient id="newsLamp" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={NIGHT.glow} stopOpacity={0.95} />
            <Stop offset="1" stopColor={NIGHT.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {/* Houses far off. */}
        <Path d="M0 176h34v-16h30v22h26v-30h32v24h40v-14h36v20h60v-26h34v18h42v-22h30v16h36v82H0z" fill={withAlpha(dark, 0.4)} />
        {/* The mosque: a dome on its hall, and the minaret beside it. */}
        <Path d="M78 250v-62h22v-12h16c0-36 26-50 48-68 22 18 48 32 48 68h16v12h22v62z" fill="url(#newsTown)" />
        <Path d="M162.8 108V90h2.4v18z" fill={dark} />
        <Path d="M276 250V92h-5v-8h4V70h-5v-7h7c0-18 9-24 15-36 6 12 15 18 15 36h7v7h-5v14h4v8h-5v158z" fill="url(#newsTown)" />
        <Path d="M290.8 28V14h2.4v14z" fill={dark} />
        <Circle cx={292} cy={77} r={22} fill="url(#newsLamp)" />
        <Rect x={285} y={70} width={14} height={14} rx={6} fill={NIGHT.glow} />
        {[112, 138, 164, 190, 216].map((x) => (
          <Path key={x} d={`M${x - 6} 236v-20a6 7 0 0 1 12 0v20z`} fill={NIGHT.glow} opacity={0.85} />
        ))}
        {[130, 170].map((y) => (
          <Rect key={y} x={289.5} y={y} width={5} height={13} rx={2.5} fill={NIGHT.glow} opacity={0.8} />
        ))}
        <Path d="M0 232h70v-10h20v10h150v-8h24v8h60v-12h26v12h50v18H0z" fill={NIGHT.top} />
      </Svg>
      <Rise delay={700} from={0} dur={700} style={{ position: "absolute", top: h * 0.07, left: MARGIN, right: MARGIN }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 24, backgroundColor: withAlpha(WHITE, 0.82) }}>
          <Image source={ICON} accessibilityIgnoresInvertColors style={{ width: 42, height: 42, borderRadius: 10 }} />
          <View style={{ flex: 1 }}>
            <Text maxFontSizeMultiplier={1.1} style={{ color: sky.ink, fontFamily: FONTS.uiMedium, lineHeight: 21 }}>
              {name}
            </Text>
            <Text maxFontSizeMultiplier={1.1} style={{ color: sky.soft, fontSize: 15, lineHeight: 20 }}>
              {`It is time for ${name}.`}
            </Text>
          </View>
          <Text variant="label" maxFontSizeMultiplier={1.1} style={{ color: sky.soft, alignSelf: "flex-start" }}>
            now
          </Text>
        </View>
      </Rise>
    </View>
  );
}

/* ---------- The two widgets, as they are on the Home Screen ---------- */
function Face({ w, h, sky, id, children }: { w: number; h: number; sky: WidgetSky; id: string; children: ReactNode }) {
  return (
    <View style={{ width: w, height: h, borderRadius: w * 0.07, overflow: "hidden", alignItems: "center", justifyContent: "center", paddingHorizontal: 14, borderWidth: 1, borderColor: withAlpha(WHITE, 0.14) }}>
      <Svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="1" stopColor={sky.low} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}
const COLS = 12;
/* An example: the short surahs and a few longer ones. */
const KNOWN = (i: number) => i === 0 || i === 35 || i === 54 || i === 66 || i >= 77;
const HADITH = HADITHS.find((x) => x.source === "Muslim 2588") ?? HADITHS[0];
/* The Lock Screen with the daily hadith on it, and the two others under it. */
function Widgets({ w, h }: Box) {
  const ww = Math.min(w, (h - 18) / 1.12);
  const lockH = ww * 0.62;
  const side = (ww - 14) / 2;
  const gap = side * 0.018;
  const dot = (side * 0.8 - gap * (COLS - 1)) / COLS;
  const ayah = WIDGET_LOOKS.sunset;
  const map = WIDGET_LOOKS.lapis;
  return (
    <View style={{ gap: 14 }}>
      <Rise from={0} delay={100} dur={700}>
        <Face w={ww} h={lockH} sky={{ ...NIGHT, top: WIDGET_PAINTS.ocean.top, low: WIDGET_PAINTS.plum.low }} id="newsLock">
          <LockClock w={ww * 0.8} day="Friday, January 1" time="9:41" />
          <Rise from={0} delay={600} dur={700} style={{ alignItems: "center", paddingTop: ww * 0.03 }}>
            <Text allowFontScaling={false} style={{ color: WHITE, fontFamily: FONTS.uiMedium, fontSize: ww * 0.05, lineHeight: ww * 0.066, textAlign: "center" }}>
              {HADITH.text}
            </Text>
            <Text allowFontScaling={false} style={{ color: withAlpha(WHITE, 0.72), fontSize: ww * 0.04, lineHeight: ww * 0.058, textAlign: "center" }}>
              {HADITH.source}
            </Text>
          </Rise>
        </Face>
      </Rise>
      <View style={{ flexDirection: "row", gap: 14 }}>
        <Rise from={0} delay={350} dur={700}>
          <Face w={side} h={side} sky={ayah} id="newsAyah">
            <Arabic maxFontSizeMultiplier={1} style={{ fontFamily: QURAN, fontSize: side * 0.115, lineHeight: side * 0.27, color: ayah.ink, textAlign: "center" }}>
              {AYAHS["94:5"]}
            </Arabic>
            <Text allowFontScaling={false} style={{ color: ayah.ink, fontSize: side * 0.082, lineHeight: side * 0.112, textAlign: "center" }}>
              For indeed, with hardship [will be] ease.
            </Text>
            <Text allowFontScaling={false} style={{ color: ayah.ink, fontFamily: FONTS.uiMedium, fontSize: side * 0.07, lineHeight: side * 0.13, textAlign: "center" }}>
              Ash-Sharh 94:5
            </Text>
          </Face>
        </Rise>
        <Rise from={0} delay={550} dur={700}>
          <Face w={side} h={side} sky={map} id="newsMap">
            <View style={{ gap }}>
              {Array.from({ length: Math.ceil(114 / COLS) }, (_, r) => (
                <View key={r} style={{ flexDirection: "row", gap }}>
                  {Array.from({ length: Math.min(COLS, 114 - r * COLS) }, (_, c) => {
                    const i = r * COLS + c;
                    return (
                      <View key={c} style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: withAlpha(map.ink, 0.16) }}>
                        {KNOWN(i) ? (
                          <Rise from={0} delay={1000 + i * 9} dur={450}>
                            <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: map.glow }} />
                          </Rise>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
            <Text allowFontScaling={false} style={{ color: map.ink, fontFamily: FONTS.uiMedium, fontSize: side * 0.076, lineHeight: side * 0.15, textAlign: "center" }}>
              41 surahs by heart
            </Text>
          </Face>
        </Rise>
      </View>
    </View>
  );
}

/* ---------- The watch: reading, dhikr, the next prayer, one after the other ---------- */
/* One face of the watch: gone before the next comes, so two are never read through each other. */
function Turn({ j, at, children }: { j: number; at: SharedValue<number>; children: ReactNode }) {
  const a = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (0.5 - Math.abs(at.value - j)) / 0.1)) }));
  return <Animated.View style={[{ position: "absolute" }, a]}>{children}</Animated.View>;
}
function Watch({ w, h }: Box) {
  const cw = Math.min(w * 0.62, h * 0.52);
  const ch = cw * 1.2;
  const at = useRun(2, 6400, 1800, 0, "linear", true);
  const c = WIDGET_LOOKS.ink;
  const strap = WIDGET_PAINTS.slate.low;
  const shell = { width: cw * 0.84, height: ch * 0.82, alignItems: "center" as const, justifyContent: "center" as const };
  const small = { color: c.soft, fontSize: cw * 0.075, lineHeight: cw * 0.11, textAlign: "center" as const };
  return (
    <View style={{ width: w, height: h, alignItems: "center", justifyContent: "center" }}>
      <Svg width={cw} height={h} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="newsStrap" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={strap} stopOpacity={0} />
            <Stop offset="0.25" stopColor={strap} />
            <Stop offset="0.75" stopColor={strap} />
            <Stop offset="1" stopColor={strap} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x={cw * 0.12} width={cw * 0.76} height={h} fill="url(#newsStrap)" />
      </Svg>
      <View style={{ position: "absolute", left: w / 2 + cw / 2 - 2, top: h / 2 - ch * 0.24, width: cw * 0.055, height: ch * 0.17, borderRadius: 5, backgroundColor: WIDGET_PAINTS.slate.soft }} />
      <View style={{ width: cw, height: ch, borderRadius: cw * 0.29, padding: 3, backgroundColor: WIDGET_PAINTS.slate.soft }}>
        <View style={{ flex: 1, borderRadius: cw * 0.28, backgroundColor: c.top, alignItems: "center", justifyContent: "center" }}>
          <Turn j={0} at={at}>
            <View style={shell}>
              <Arabic maxFontSizeMultiplier={1} style={{ fontFamily: QURAN, fontSize: cw * 0.13, lineHeight: cw * 0.3, color: c.ink }}>
                {AYAHS["1:1"]}
              </Arabic>
              <Text allowFontScaling={false} style={[small, { marginTop: cw * 0.04 }]}>
                {SURAHS[0].en}
              </Text>
            </View>
          </Turn>
          <Turn j={1} at={at}>
            <View style={shell}>
              <Text allowFontScaling={false} style={{ color: c.ink, fontSize: cw * 0.42, lineHeight: cw * 0.5, textAlign: "center" }}>
                33
              </Text>
              <Text allowFontScaling={false} style={small}>
                Tap to count
              </Text>
            </View>
          </Turn>
          <Turn j={2} at={at}>
            <View style={shell}>
              <Text allowFontScaling={false} style={{ color: c.glow, fontFamily: FONTS.uiMedium, fontSize: cw * 0.13, lineHeight: cw * 0.17, textAlign: "center" }}>
                Maghrib
              </Text>
              <Text allowFontScaling={false} style={{ color: c.ink, fontSize: cw * 0.25, lineHeight: cw * 0.31, textAlign: "center" }}>
                42:10
              </Text>
              <Text allowFontScaling={false} style={small}>
                5:31 PM
              </Text>
            </View>
          </Turn>
        </View>
      </View>
    </View>
  );
}

/* ---------- The Qibla finder itself (owner, 1 Jan: the drawn one was slow beside the real one) ---------- */
type Dial = Pick<ReturnType<typeof useQibla>, "turnAt" | "northAt">;
function TheDial({ w, h, left, facing, turnAt, northAt }: { w: number; h: number; left: number | null; facing: boolean } & Dial) {
  return (
    <QiblaDial size={Math.min(w, h * 0.84, 340)} turnAt={turnAt} northAt={northAt} on facing={facing}>
      <Text variant="numeral" color={facing ? "verdigris" : "ink"} maxFontSizeMultiplier={1} style={{ fontSize: 54, lineHeight: 62, textAlign: "center" }}>
        {left === null ? " " : `${Math.abs(left)}°`}
      </Text>
      <Text color={facing ? "verdigris" : "inkSoft"} maxFontSizeMultiplier={1.1} style={{ textAlign: "center" }}>
        {left === null ? " " : facing ? "Lined up" : left > 0 ? "to your right" : "to your left"}
      </Text>
    </QiblaDial>
  );
}
/* Their own Qibla, turning as they do, when the phone knows where it is. */
function Qibla(b: Box) {
  const place = usePrayer((s) => s.place);
  const real = !!place && canLocate() && !atKaaba(place);
  const q = useQibla(real ? qiblaFrom(place) : null);
  /* No compass, or no location: the example instead. */
  if (!real || q.state === "none") return <QiblaExample {...b} />;
  return <TheDial w={b.w} h={b.h} left={q.state === "on" ? q.turn : null} facing={q.facing} turnAt={q.turnAt} northAt={q.northAt} />;
}
const FROM = 72;
const TURN_MS = 1500;
function QiblaExample({ w, h }: Box) {
  const still = useReducedMotion();
  const turnAt = useSharedValue(still ? 0 : FROM);
  const northAt = useSharedValue(still ? -49 : FROM - 49);
  const [left, setLeft] = useState(still ? 0 : FROM);
  useEffect(() => {
    if (still) return;
    const ease = Easing.inOut(Easing.quad);
    const began = Date.now() + 350;
    turnAt.value = withDelay(350, withTiming(0, { duration: TURN_MS, easing: ease }));
    northAt.value = withDelay(350, withTiming(-49, { duration: TURN_MS, easing: ease }));
    const id = setInterval(() => {
      const f = Math.min(1, Math.max(0, (Date.now() - began) / TURN_MS));
      const e = f < 0.5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2;
      setLeft(Math.round(FROM * (1 - e)));
      if (f >= 1) {
        clearInterval(id);
        haptics.hold();
      }
    }, 33);
    return () => clearInterval(id);
  }, [still, turnAt, northAt]);
  return <TheDial w={w} h={h} left={left} facing={linedUp(left, false)} turnAt={turnAt} northAt={northAt} />;
}

/* ---------- The last page: what did we miss (owner, 1 Jan) ---------- */
const ASKS: { label: string; d: string; kind: FeedbackKind }[] = [
  { label: "Suggest a feature", d: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z", kind: "idea" },
  { label: "Report a problem", d: "M12 8v5M12 16.2v.3M4.5 5h15a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H12l-4.5 3.5V18h-3A1.5 1.5 0 0 1 3 16.5v-10A1.5 1.5 0 0 1 4.5 5z", kind: "problem" },
];
const MISSED = "Did we miss anything?";
const MISSED_LINE = "Tell us what you want next, or what is not working for you.";
function Missed({ w, h, onAsk }: Box) {
  return (
    <View style={{ width: w, height: h * 0.74, alignItems: "center", justifyContent: "center", gap: space(1.5) }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={{ color: WHITE, fontFamily: FONTS.uiMedium, fontSize: 40, lineHeight: 46, letterSpacing: -1, textAlign: "center" }}>
        {MISSED}
      </Text>
      <Text maxFontSizeMultiplier={1.15} style={{ color: WHITE, fontSize: 17, lineHeight: 24, textAlign: "center", paddingBottom: space(1.5) }}>
        {MISSED_LINE}
      </Text>
      {ASKS.map((x) => (
        <Pressable
          key={x.label}
          accessibilityRole="button"
          accessibilityLabel={x.label}
          onPress={() => {
            haptics.select();
            onAsk?.(x.kind);
          }}
          style={({ pressed }) => ({ alignSelf: "stretch", minHeight: 62, borderRadius: 31, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: withAlpha(WHITE, pressed ? 0.3 : 0.16), borderWidth: 1, borderColor: withAlpha(WHITE, 0.3) })}
        >
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path d={x.d} stroke={DARK.glow} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
          <Text maxFontSizeMultiplier={1.15} style={{ color: WHITE, fontFamily: FONTS.uiMedium, fontSize: 17 }}>
            {x.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------- For those on the build before: nothing of it is theirs until they update ---------- */
function Update({ w, h }: Box) {
  const icon = Math.min(118, h * 0.24);
  return (
    <View style={{ width: w, height: h * 0.74, alignItems: "center", justifyContent: "center", gap: space(1.5) }}>
      <Image source={ICON} accessibilityIgnoresInvertColors style={{ width: icon, height: icon, borderRadius: icon * 0.225, marginBottom: space(1.5) }} />
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={{ color: WHITE, fontFamily: FONTS.uiMedium, fontSize: 40, lineHeight: 46, letterSpacing: -1, textAlign: "center" }}>
        {UPDATE_TO}
      </Text>
      <Text maxFontSizeMultiplier={1.15} style={{ color: WHITE, fontSize: 17, lineHeight: 24, textAlign: "center" }}>
        {UPDATE_LINE}
      </Text>
    </View>
  );
}
const UPDATE_TO = "Update to get it all";
const UPDATE_LINE = "Everything you saved stays right here.";

/* A line goes in here only when what it says is in the build. */
type Page = { title: string; line: string; sky: WidgetSky; Art: (b: Box) => ReactNode; /* To the picture's foot, with nothing under it. */ low?: boolean; /* Over the hills, its words in the picture. */ hills?: boolean };
export const NEWS: Page[] = [
  { title: "Hear the translation", line: "Each ayah in Arabic, then its meaning in English. Urdu is in Settings. More languages coming soon.", sky: WIDGET_SKIES[1], Art: Hear },
  { title: "Lock it, keep listening", line: "Pause or change ayah from the Lock Screen or your AirPods.", sky: WIDGET_SKIES[2], Art: Locked, low: true },
  { title: "The adhan at prayer times", line: "Turn it on in Settings, under Prayer times.", sky: WIDGET_SKIES[4], Art: Adhan, low: true },
  { title: "Three new widgets", line: "A daily hadith for your Lock Screen, an ayah, and the surahs you know by heart.", sky: NIGHT, Art: Widgets },
  { title: "On your Apple Watch", line: "Read the Quran, count your dhikr and see the next prayer.", sky: WIDGET_LOOKS.ink, Art: Watch },
  { title: "Find the Qibla", line: "Turn until the ring closes. It is on Barakah, beside the next prayer.", sky: WIDGET_LOOKS.lapis, Art: Qibla },
  { title: MISSED, line: MISSED_LINE, sky: COVER, Art: Missed, hills: true },
];
const WITH_UPDATE: Page[] = [...NEWS, { title: UPDATE_TO, line: UPDATE_LINE, sky: COVER, Art: Update, hills: true }];

/*
  The opening (owner, 1 Jan: "it just jumps into the first feature"): the last
  of the night, and the first light coming up behind the hills. Next is the
  dawn page, so the sky goes on from here. It comes up once and rests.
*/
const HILLS: { far: number; tone: Hex; d: (w: number, h: number) => string }[] = [
  { far: 70, tone: DAWN.low, d: (w, h) => `M0 ${h * 0.16}C${w * 0.2} ${h * 0.02} ${w * 0.38} ${h * 0.05} ${w * 0.56} ${h * 0.17}S${w * 0.86} ${h * 0.25} ${w} ${h * 0.12}V${h}H0Z` },
  { far: 120, tone: NIGHT.low, d: (w, h) => `M0 ${h * 0.36}C${w * 0.18} ${h * 0.36} ${w * 0.3} ${h * 0.24} ${w * 0.5} ${h * 0.31}S${w * 0.82} ${h * 0.2} ${w} ${h * 0.3}V${h}H0Z` },
  { far: 180, tone: NIGHT.top, d: (w, h) => `M0 ${h * 0.5}C${w * 0.22} ${h * 0.4} ${w * 0.46} ${h * 0.56} ${w * 0.66} ${h * 0.48}S${w * 0.9} ${h * 0.44} ${w} ${h * 0.49}V${h}H0Z` },
];

function Hill({ i, w, h, up }: { i: number; w: number; h: number; up: SharedValue<number> }) {
  const { far, tone, d } = HILLS[i];
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * far }] }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, bottom: 0 }, a]}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`newsHill${i}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tone} />
            <Stop offset="1" stopColor={i === 2 ? DARK.top : HILLS[i + 1].tone} />
          </LinearGradient>
        </Defs>
        <Path d={d(w, h)} fill={`url(#newsHill${i})`} />
      </Svg>
    </Animated.View>
  );
}

function Cover({ on, w, h }: { on: boolean; w: number; h: number }) {
  const up = useRun(1, 2600, 150, 0, "out");
  const shown = useSharedValue(1);
  useEffect(() => {
    shown.value = withTiming(on ? 1 : 0, { duration: 700, easing: Easing.inOut(Easing.quad) });
  }, [on, shown]);
  const a = useAnimatedStyle(() => ({ opacity: shown.value }));
  const light = useAnimatedStyle(() => ({ opacity: up.value, transform: [{ translateY: (1 - up.value) * 110 }, { scale: 0.7 + 0.3 * up.value }] }));
  const hills = h * 0.42;
  const r = w * 0.95;
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden" }, a]}>
      <Svg width={w} height={h} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id="newsCover" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={DARK.top} />
            <Stop offset="0.3" stopColor={NIGHT.top} />
            <Stop offset="0.5" stopColor={NIGHT.low} />
            <Stop offset="0.66" stopColor={DAWN.top} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#newsCover)" />
      </Svg>
      <Animated.View style={[{ position: "absolute", left: w / 2 - r, top: h - hills * 0.92 - r, width: r * 2, height: r * 2 }, light]}>
        <Svg width={r * 2} height={r * 2}>
          <Defs>
            <RadialGradient id="newsDawn" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={DARK.glow} stopOpacity={0.95} />
              <Stop offset="0.28" stopColor={WIDGET_SKIES[1].low} stopOpacity={0.55} />
              <Stop offset="0.6" stopColor={DAWN.top} stopOpacity={0.2} />
              <Stop offset="1" stopColor={DAWN.top} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r} fill="url(#newsDawn)" />
        </Svg>
      </Animated.View>
      {HILLS.map((_, i) => (
        <Hill key={i} i={i} w={w} h={hills} up={up} />
      ))}
    </Animated.View>
  );
}

function Opening({ w, h }: { w: number; h: number }) {
  const big = Math.min(92, w * 0.24, h * 0.2);
  return (
    <View style={{ width: w, height: h * 0.72, alignItems: "center", justifyContent: "center" }}>
      <Rise from={0} delay={500} dur={1300} style={{ alignSelf: "stretch" }}>
        <Arabic maxFontSizeMultiplier={1} style={{ fontSize: big, lineHeight: big * 1.9, color: DARK.glow, textAlign: "center" }}>
          دُرُوس
        </Arabic>
      </Rise>
      <Rise from={0} delay={1100} dur={1100} style={{ alignSelf: "stretch", gap: space(1.5) }}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={{ color: WHITE, fontFamily: FONTS.uiMedium, fontSize: 40, lineHeight: 46, letterSpacing: -1, textAlign: "center" }}>
          {"What\u2019s new\nin Durus"}
        </Text>
        <Text maxFontSizeMultiplier={1.15} style={{ color: WHITE, fontSize: 17, lineHeight: 24, textAlign: "center" }}>
          New ways to listen, read and pray.
        </Text>
      </Rise>
    </View>
  );
}

function Sky({ on, sky, id, w, h }: { on: boolean; sky: WidgetSky; id: string; w: number; h: number }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(on ? 1 : 0, { duration: 700, easing: Easing.inOut(Easing.quad) });
  }, [on, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width: w, height: h }, a]}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="1" stopColor={sky.low} />
          </LinearGradient>
          <RadialGradient id={`${id}g`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={WHITE} stopOpacity={0.24} />
            <Stop offset="1" stopColor={WHITE} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${id})`} />
        <Circle cx={w / 2} cy={h * 0.36} r={w * 0.85} fill={`url(#${id}g)`} />
      </Svg>
    </Animated.View>
  );
}

/* `update`: it ends at Update, with no Skip and no Done. `from` "end": at its last page, what came before already seen. */
export function NewsFilm({ onDone, update, from = "start" }: { onDone: () => void; update?: { onPress: () => void; onReached?: () => void }; from?: "start" | "end" }) {
  const pages = update ? WITH_UPDATE : NEWS;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /* -1 is the opening. */
  const [at, setAt] = useState(from === "end" ? pages.length - 1 : -1);
  const cover = at < 0;
  /* Writing to Durus, over the last page. */
  const [ask, setAsk] = useState<FeedbackKind | null>(null);
  const [artH, setArtH] = useState(0);
  const { title, line, sky, Art, low, hills }: Page = cover ? { ...pages[0], sky: COVER, hills: true } : pages[at];
  const last = at === pages.length - 1;
  const reached = update?.onReached;
  useEffect(() => {
    if (last) reached?.();
  }, [last, reached]);
  const light = cover || at >= 3;
  const pale = cover || at >= 2;
  const go = (to: number) => {
    haptics.select();
    if (to >= pages.length) (update?.onPress ?? onDone)();
    else setAt(Math.max(-1, to));
  };
  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={ask ? () => setAsk(null) : update ? () => {} : onDone} statusBarTranslucent>
      <StatusBar style={light ? "light" : "dark"} />
      <View style={{ flex: 1, backgroundColor: sky.top, overflow: "hidden" }} accessibilityViewIsModal>
        {pages.map((n, i) => (
          <Sky key={n.title} id={`newsSky${i}`} on={i === at} sky={n.sky} w={width} h={height} />
        ))}
        <Cover on={!!hills} w={width} h={height} />
        {ask ? (
          <KeyboardAvoidingView behavior="padding" style={{ flex: 1, paddingTop: insets.top, paddingHorizontal: MARGIN }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => setAsk(null)} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text maxFontSizeMultiplier={1.15} style={{ color: WHITE }}>
                Back
              </Text>
            </Pressable>
            <Rise key={ask} from={0} dur={450} style={{ flex: 1, paddingTop: height > 740 ? space(5) : space(0.5) }}>
              <FeedbackForm kind={ask} onDone={() => setAsk(null)} colors={{ ink: WHITE, soft: NIGHT.soft, field: withAlpha(WHITE, 0.14), rule: withAlpha(WHITE, 0.3), button: WHITE, buttonInk: NIGHT.top }} />
            </Rise>
          </KeyboardAvoidingView>
        ) : (
        <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + space(1) }}>
          <View style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: MARGIN }}>
            <Text maxFontSizeMultiplier={1.15} style={{ color: sky.ink, fontFamily: FONTS.uiMedium }}>
              {cover ? "" : "What\u2019s new"}
            </Text>
            {last || update ? null : (
              <Pressable accessibilityRole="button" accessibilityLabel="Skip" hitSlop={12} onPress={onDone} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text maxFontSizeMultiplier={1.15} style={{ color: sky.soft }}>
                  Skip
                </Text>
              </Pressable>
            )}
          </View>

          <View testID="news-art" style={{ flex: 1, marginTop: space(1.5) }} onLayout={(e) => setArtH(Math.round(e.nativeEvent.layout.height))}>
            {artH > 0 ? (
              <Rise key={at} from={0} dur={650} style={{ flex: 1, alignItems: "center", justifyContent: hills ? "flex-start" : low ? "flex-end" : "center" }}>
                {cover ? <Opening w={width - MARGIN * 2} h={artH} /> : <Art w={width - MARGIN * 2} h={artH} sky={sky} onAsk={setAsk} />}
              </Rise>
            ) : null}
          </View>

          {/* On its own ground when the picture runs down to it. */}
          <View style={{ backgroundColor: low ? (at === 2 ? NIGHT.top : sky.low) : undefined, marginBottom: low ? -(insets.bottom + space(1)) : 0, paddingBottom: low ? insets.bottom + space(1) : 0, paddingHorizontal: MARGIN, paddingTop: space(3) }}>
            {cover ? null : (<>
            {hills ? null : <Rise key={at} from={0} delay={150} dur={650} style={{ minHeight: 118, gap: space(1) }}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={{ color: at === 2 ? WHITE : sky.ink, fontFamily: FONTS.uiMedium, fontSize: 29, lineHeight: 35, letterSpacing: -0.5, textAlign: "center" }}>
                {title}
              </Text>
              <Text maxFontSizeMultiplier={1.15} style={{ color: at === 2 ? NIGHT.soft : sky.soft, fontSize: 17, lineHeight: 24, textAlign: "center" }}>
                {line}
              </Text>
            </Rise>}
            <View accessible accessibilityLabel={`${at + 1} of ${pages.length}`} style={{ flexDirection: "row", justifyContent: "center", gap: 7, paddingVertical: space(2) }}>
              {pages.map((n, i) => (
                <View key={n.title} style={{ width: i === at ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: withAlpha(pale ? WHITE : sky.ink, i === at ? 1 : 0.25) }} />
              ))}
            </View>
            </>)}
            <Pressable accessibilityRole="button" accessibilityLabel={last ? (update ? "Update" : "Done") : "Next"} onPress={() => go(at + 1)} style={{ minHeight: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: pale ? WHITE : sky.ink }}>
              <Text maxFontSizeMultiplier={1.15} style={{ color: pale ? NIGHT.top : WHITE, fontFamily: FONTS.uiMedium, fontSize: 17 }}>
                {last ? (update ? "Update" : "Done") : "Next"}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={cover} onPress={() => go(at - 1)} style={{ minHeight: 42, alignItems: "center", justifyContent: "center" }}>
              <Text variant="label" maxFontSizeMultiplier={1.15} style={{ color: cover ? "transparent" : at === 2 ? NIGHT.soft : sky.soft }}>
                Back
              </Text>
            </Pressable>
          </View>
        </View>
        )}
      </View>
    </Modal>
  );
}
