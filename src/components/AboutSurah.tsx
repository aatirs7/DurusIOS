import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { count } from "@/lib/usage";
import type { SurahAbout } from "@/quran/about";
import { loadAbout } from "@/quran/remote";
import { space } from "@/theme/layout";

/*
  "About this surah" under its title (owner, 17 Dec): opens in place with
  when and why it was revealed and what it is about; its names and an outline
  are one tap further. Quran Foundation's words, with the tafsir they are
  adapted from named.
*/
type Colors = { ink: string; soft: string; rule: string; accent: string };

export function AboutSurah({ surah, colors, wash, open, onToggle }: { surah: number; colors: Colors; wash: string; open: boolean; onToggle: () => void }) {
  const still = useReducedMotion();
  const [about, setAbout] = useState<SurahAbout | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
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
  const is = (t: string) => (x: { title: string }) => new RegExp(t, "i").test(x.title);
  const shown = about?.surah === surah ? about : null;
  const first = shown ? [...shown.sections.filter(is("context")), ...shown.sections.filter(is("theme"))] : [];
  const rest = shown ? shown.sections.filter((x) => !first.includes(x)) : [];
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
      {open && failed && !shown ? (
        <Text variant="label" style={{ color: colors.soft, paddingTop: space(1.5) }}>
          This needs a connection the first time.
        </Text>
      ) : null}
      {open && shown ? (
        <Animated.View entering={still ? undefined : FadeIn.duration(220)} style={{ alignSelf: "stretch", paddingTop: space(2), gap: space(2.25) }}>
          {first.map((x) => (
            <Part key={x.title} title={is("context")(x) ? "When and why it was revealed" : "What it is about"} items={x.items} colors={colors} />
          ))}
          {more ? rest.map((x) => <Part key={x.title} title={is("name")(x) ? "Its name" : "Outline"} items={x.items} colors={colors} list={!is("name")(x)} />) : null}
          <View style={{ gap: space(1), alignItems: "flex-start" }}>
            {rest.length > 0 ? (
              <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setMore((v) => !v)}>
                <Text variant="label" style={{ color: colors.accent }}>
                  {more ? "Show less" : "Its name and an outline"}
                </Text>
              </Pressable>
            ) : null}
            <Text variant="label" style={{ color: colors.soft }}>
              {`${shown.source ? `${shown.source}. ` : ""}Provided by Quran Foundation.`}
            </Text>
          </View>
          <View style={{ height: 1, backgroundColor: colors.rule }} />
        </Animated.View>
      ) : null}
    </View>
  );
}

function Part({ title, items, colors, list }: { title: string; items: SurahAbout["sections"][number]["items"]; colors: Colors; list?: boolean }) {
  return (
    <View style={{ gap: space(1) }}>
      <Text style={{ color: colors.ink, fontSize: 17, lineHeight: 24 }}>{title}</Text>
      {items.map((i, k) => (
        <Text key={k} selectable style={{ color: colors.ink, fontSize: 15, lineHeight: 24, paddingLeft: list ? space(1.5) : 0 }}>
          {i.label && i.label !== "Context" ? <Text style={{ color: colors.soft, fontSize: 15, lineHeight: 24 }}>{`${i.label}  `}</Text> : null}
          {i.text}
        </Text>
      ))}
    </View>
  );
}
