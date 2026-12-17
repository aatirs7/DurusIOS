import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { AboutDeck, INSIDE, NAME, STORY, aboutCards, type AboutCard } from "@/components/AboutDeck";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { count } from "@/lib/usage";
import { viewAbout, type SurahAbout } from "@/quran/about";
import { loadAbout } from "@/quran/remote";
import { space } from "@/theme/layout";
import { SURAHS } from "@/quran/tanzil";

/*
  "About this surah" under its title (owner, 17 Dec): opens in place. One
  sentence, then three sets of cards to swipe through (AboutDeck.tsx). Quran
  Foundation's words, with the tafsir they are adapted from named.
*/
type Colors = { page: string; ink: string; soft: string; rule: string; accent: string; dark: boolean };

export function AboutSurah({ surah, colors, wash, last, open, onToggle, onAyah }: { surah: number; colors: Colors; wash: string; last: number; open: boolean; onToggle: () => void; onAyah: (ayah: number) => void }) {
  const still = useReducedMotion();
  const [about, setAbout] = useState<SurahAbout | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    let on = true;
    setFailed(false);
    loadAbout(surah).then(
      (a) => on && setAbout(a),
      () => on && setFailed(true),
    );
    return () => {
      on = false;
    };
  }, [open, surah]);
  const view = useMemo(() => (about?.surah === surah ? viewAbout(about, last) : null), [about, surah, last]);
  const tabs = view ? [...(view.name.length ? [NAME] : []), ...(view.story.length ? [STORY] : []), ...(view.inside.length ? [INSIDE] : [])] : [];
  const cards = useMemo<Record<string, AboutCard[]>>(() => (view ? aboutCards(view, SURAHS[surah - 1]) : {}), [view, surah]);
  /* Its name, then the story, then what is inside (owner, 17 Dec). */
  const tab = picked && tabs.includes(picked) ? picked : tabs[0];
  return (
    <View style={{ alignSelf: "stretch", alignItems: "center", paddingTop: space(1.25) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="About this surah"
        accessibilityState={{ expanded: open }}
        hitSlop={6}
        onPress={() => {
          haptics.select();
          if (!open) count("reader:about");
          onToggle();
        }}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: wash, borderRadius: 999, paddingVertical: 7, paddingHorizontal: space(1.75) }}
      >
        <Text variant="label" style={{ color: colors.accent }}>
          About this surah
        </Text>
        <Svg width={13} height={13} viewBox="0 0 24 24" style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Path d="M5 9l7 7 7-7" stroke={colors.accent} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
      </Pressable>
      {open && failed && !view ? (
        <Text variant="label" style={{ color: colors.soft, paddingTop: space(1.5) }}>
          This needs a connection the first time.
        </Text>
      ) : null}
      {open && view ? (
        /* The cards are glass, which is never faded: only what is above them fades in. */
        <View style={{ alignSelf: "stretch", paddingTop: space(2.5), gap: space(2.5) }}>
          {view.lead ? (
            <Animated.View entering={still ? undefined : FadeIn.duration(220)}>
              <Text selectable style={{ color: colors.ink, fontSize: 18, lineHeight: 27, textAlign: "center" }}>
                {view.lead}
              </Text>
            </Animated.View>
          ) : null}
          <Animated.View entering={still ? undefined : FadeIn.duration(220)} style={{ flexDirection: "row", justifyContent: "center", gap: space(0.5) }}>
            {tabs.map((t) => (
              <Pressable
                key={t}
                accessibilityRole="tab"
                accessibilityState={{ selected: t === tab }}
                hitSlop={{ top: 6, bottom: 6 }}
                onPress={() => {
                  haptics.select();
                  setPicked(t);
                }}
                style={{ borderRadius: 999, paddingVertical: 7, paddingHorizontal: space(1.5), backgroundColor: t === tab ? wash : undefined }}
              >
                <Text variant="label" style={{ color: t === tab ? colors.accent : colors.soft }}>
                  {t}
                </Text>
              </Pressable>
            ))}
          </Animated.View>
          <AboutDeck key={tab} cards={cards[tab] ?? []} last={last} colors={colors} onAyah={onAyah} />
          <Text variant="label" style={{ color: colors.soft, opacity: 0.7, textAlign: "center" }}>
            {`${about?.source ? `${about.source}. ` : ""}Provided by Quran Foundation.`}
          </Text>
          <View style={{ height: 1, backgroundColor: colors.rule }} />
        </View>
      ) : null}
    </View>
  );
}
