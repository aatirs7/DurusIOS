import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { count } from "@/lib/usage";
import { viewAbout, type AboutStep, type SurahAbout } from "@/quran/about";
import { loadAbout } from "@/quran/remote";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";

/*
  "About this surah" under its title (owner, 17 Dec): opens in place. One
  sentence large, where it falls in the order of revelation, then one thing
  at a time: the story, what is inside (tap a step to go to its ayahs), its
  name. Quran Foundation's words, with the tafsir they are adapted from named.
*/
const STORY = "The story";
const INSIDE = "What's inside";
const NAME = "Its name";
type Colors = { ink: string; soft: string; rule: string; accent: string };

export function AboutSurah({ surah, colors, wash, last, open, onToggle, onAyah }: { surah: number; colors: Colors; wash: string; last: number; open: boolean; onToggle: () => void; onAyah: (ayah: number) => void }) {
  const still = useReducedMotion();
  const [about, setAbout] = useState<SurahAbout | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState(STORY);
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
  const tabs = view ? [...(view.story.length ? [STORY] : []), ...(view.inside.length ? [INSIDE] : []), ...(view.name.length ? [NAME] : [])] : [];
  const tab = tabs.includes(picked) ? picked : tabs[0];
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
        <Animated.View entering={still ? undefined : FadeIn.duration(220)} style={{ alignSelf: "stretch", paddingTop: space(2.5), gap: space(2.5) }}>
          {view.order ? <Order at={view.order} colors={colors} /> : null}
          {view.lead ? (
            <View style={{ gap: space(1) }}>
              <Text selectable style={{ color: colors.ink, fontSize: 18, lineHeight: 27 }}>
                {view.lead}
              </Text>
              {view.rest ? <Long text={view.rest} colors={colors} tucked /> : null}
            </View>
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(0.5), marginHorizontal: -space(0.5) }}>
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
          </View>
          <Animated.View key={tab} entering={still ? undefined : FadeIn.duration(180)} style={{ gap: space(2) }}>
            {tab === INSIDE ? <Inside steps={view.inside} colors={colors} onAyah={onAyah} /> : (tab === STORY ? view.story : view.name).map((x, k) => (
              <View key={`${tab}${k}`} style={{ gap: 3 }}>
                {x.label ? (
                  <Text variant="label" style={{ color: colors.accent }}>
                    {x.label}
                  </Text>
                ) : null}
                <Long text={x.text} colors={colors} />
              </View>
            ))}
          </Animated.View>
          <Text variant="label" style={{ color: colors.soft, opacity: 0.7 }}>
            {`${about?.source ? `${about.source}. ` : ""}Provided by Quran Foundation.`}
          </Text>
          <View style={{ height: 1, backgroundColor: colors.rule }} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/* Where it falls among the 114 as they were revealed, in the chronology the source names. */
function Order({ at, colors }: { at: number; colors: Colors }) {
  const end = at % 100 >= 11 && at % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][at % 10] ?? "th");
  return (
    <View accessible accessibilityLabel={`${at}${end} of 114, counted by order of revelation`} style={{ gap: space(1) }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
        <Text style={{ color: colors.ink, fontFamily: FONTS.uiMedium, fontSize: 24, lineHeight: 30 }}>{`${at}${end}`}</Text>
        <Text variant="label" style={{ color: colors.soft }}>
          of 114, counted by order of revelation
        </Text>
      </View>
      <View style={{ height: 12, justifyContent: "center" }}>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: colors.rule }} />
        <View style={{ position: "absolute", height: 3, borderRadius: 2, backgroundColor: colors.accent, left: 0, width: `${(at / 114) * 100}%` }} />
        <View style={{ position: "absolute", left: `${((at - 1) / 113) * 100}%`, marginLeft: -(12 * (at - 1)) / 113, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent }} />
      </View>
    </View>
  );
}

/* A long passage shows its first lines (`tucked`: none of them); a tap opens the rest. */
const FEW_LETTERS = 230;
function Long({ text, colors, tucked }: { text: string; colors: Colors; tucked?: boolean }) {
  const [all, setAll] = useState(!tucked && text.length <= FEW_LETTERS);
  const body = { color: colors.ink, fontSize: 15, lineHeight: 24 };
  if (all) {
    return (
      <Text selectable style={body}>
        {text}
      </Text>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={() => setAll(true)} style={{ gap: 4 }}>
      {tucked ? null : (
        <Text numberOfLines={3} style={body}>
          {text}
        </Text>
      )}
      <Text variant="label" style={{ color: colors.accent }}>
        Read more
      </Text>
    </Pressable>
  );
}

/* The surah from beginning to end, as a path; a step opens the page at its ayahs. */
const SOME = 5;
function Inside({ steps, colors, onAyah }: { steps: AboutStep[]; colors: Colors; onAyah: (ayah: number) => void }) {
  const [all, setAll] = useState(steps.length <= SOME + 1);
  const shown = all ? steps : steps.slice(0, SOME);
  return (
    <View>
      {shown.map((x, k) => {
        /* A few places sit beside the step; a long list of them goes under it. */
        const short = x.ayahs !== null && x.ayahs.length <= 8;
        return (
        <Pressable
          key={k}
          accessibilityRole={x.from ? "button" : undefined}
          accessibilityHint={x.from ? `Opens ayah ${x.from}` : undefined}
          disabled={!x.from}
          onPress={() => {
            haptics.select();
            if (x.from) onAyah(x.from);
          }}
          style={({ pressed }) => ({ flexDirection: "row", gap: space(1.5), opacity: pressed ? 0.5 : 1 })}
        >
          <View style={{ width: 9, alignItems: "center" }}>
            <View style={{ position: "absolute", top: k === 0 ? 10 : 0, bottom: all && k === shown.length - 1 ? undefined : 0, height: all && k === shown.length - 1 ? 10 : undefined, width: 1.5, backgroundColor: colors.rule }} />
            <View style={{ marginTop: 7, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent }} />
          </View>
          <View style={{ flex: 1, paddingBottom: space(2) }}>
            {x.head || short ? (
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space(1) }}>
                <Text style={{ flex: 1, color: colors.ink, ...(x.head ? { fontFamily: FONTS.uiMedium } : null), fontSize: 15, lineHeight: 23 }}>{x.head ?? x.text}</Text>
                {short ? (
                  <Text variant="label" style={{ color: colors.accent, lineHeight: 23 }}>
                    {x.ayahs}
                  </Text>
                ) : null}
              </View>
            ) : null}
            {x.head || !short ? <Text style={{ color: x.head ? colors.soft : colors.ink, fontSize: 15, lineHeight: 23 }}>{x.text}</Text> : null}
            {x.ayahs && !short ? (
              <Text variant="label" style={{ color: colors.accent, paddingTop: 2 }}>
                {x.ayahs}
              </Text>
            ) : null}
          </View>
        </Pressable>
        );
      })}
      {all ? null : (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setAll(true)} style={{ paddingLeft: 9 + space(1.5) }}>
          <Text variant="label" style={{ color: colors.accent }}>{`Show all ${steps.length}`}</Text>
        </Pressable>
      )}
    </View>
  );
}
