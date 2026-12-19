import { usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";

import { FILMS, useIntroFilm, type Film } from "@/components/intro/core";
import { useWidgetsIntro } from "@/components/WidgetsIntro";
import { haptics } from "@/lib/haptics";
import { Guard } from "@/scenes/Guard";
import { duaFor, useExtras } from "@/state/extras";
import { useThemeChoice } from "@/state/theme";
import { space } from "@/theme/layout";
import { FONTS } from "@/theme/typography";
import { useTheme } from "@/theme/useTheme";

import { FridayDua } from "./FridayDua";
import { GiftWelcome } from "./Welcome";
import { localDay, useGiftShow } from "./show";

/* Not while she is still being shown round, or signing in. */
const NOT_ON = ["/onboarding", "/sign-in", "/welcome"];

/*
  Puts the gift on screen (owner, 18 Dec). For her: the welcome once, when
  the gift first reaches this phone and she is past the first run; and on a
  Friday, that week's dua, once. For the giver nothing comes up by itself:
  the links in Settings open each part to look at. For anyone else this is
  nothing at all.
*/
export function GiftHost() {
  const gift = useExtras((s) => s.gift ?? null);
  const welcomed = useExtras((s) => s.welcomed === true);
  const duaSeen = useExtras((s) => s.duaSeen ?? null);
  const hydrated = useExtras((s) => s._hydrated);
  const show = useGiftShow((s) => s.show);
  const open = useGiftShow((s) => s.open);
  const close = useGiftShow((s) => s.close);
  const pathname = usePathname();
  const theme = useTheme();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") setNow(new Date());
    });
    return () => sub.remove();
  }, []);

  const free = !NOT_ON.some((p) => pathname.startsWith(p));
  const today = localDay(now);
  useEffect(() => {
    if (!gift || gift.role !== "her" || !hydrated || !free || show) return;
    if (!welcomed) open("welcome");
    else if (now.getDay() === 5 && duaSeen !== today && duaFor(gift.duas, now)) open("dua");
  }, [gift, hydrated, free, show, welcomed, duaSeen, today, now, open]);

  if (!gift || !show) return null;
  const done = () => {
    if (show === "welcome") {
      if (gift.role === "her" && !welcomed) {
        useExtras.getState().markWelcomed();
        /* She begins in the Princess look. */
        if (!useThemeChoice.getState().privateLook && useExtras.getState().looks.includes("princess")) useThemeChoice.getState().setPrivateLook("princess");
      }
    } else if (gift.role === "her") {
      useExtras.getState().markDuaSeen(today);
    }
    close();
  };
  return (
    <Guard what={`gift ${show}`} color={theme.colors.ink}>
      {show === "welcome" ? <GiftWelcome gift={gift} onDone={done} /> : <FridayDua gift={gift} now={now} onDone={done} />}
    </Guard>
  );
}

/* Under the looks in Settings: the way back to the welcome and the dua, and whose it is. */
export function GiftLinks() {
  const gift = useExtras((s) => s.gift ?? null);
  const open = useGiftShow((s) => s.open);
  const theme = useTheme();
  if (!gift) return null;
  const giver = gift.role === "giver";
  const link = (label: string, what: "welcome" | "dua" | "widgets" | Film) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        haptics.select();
        if (what === "widgets") useWidgetsIntro.getState().show();
        else if (what === "welcome" || what === "dua") open(what);
        else useIntroFilm.getState().show(what);
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: FONTS.uiRegular, fontSize: 13, color: theme.colors.lapis, textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View testID="gift-links" style={{ alignItems: "center", gap: space(1) }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space(2.5), rowGap: space(0.75) }}>
        {link(giver ? `Preview ${gift.name}'s welcome` : "Your welcome", "welcome")}
        {gift.duas.length ? link(giver ? "Preview the Friday dua" : "This week's dua", "dua") : null}
        {/* The widgets announcement, before anyone else sees it (owner, 19 Dec). */}
        {giver ? link("Preview the widgets announcement", "widgets") : null}
      </View>
      {/* Three new takes on it, side by side (owner, 19 Dec). */}
      {giver ? (
        <View style={{ alignItems: "center", gap: space(0.75) }}>
          <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: FONTS.uiRegular, fontSize: 13, color: theme.colors.inkSoft, textAlign: "center" }}>
            New widgets announcements
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space(2.5), rowGap: space(0.75) }}>
            {FILMS.map((f, i) => (
              <View key={f.key}>{link(`${i + 1}. ${f.label}`, f.key)}</View>
            ))}
          </View>
        </View>
      ) : null}
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: FONTS.uiRegular, fontSize: 13, color: theme.colors.inkSoft, textAlign: "center" }}>{`Made for ${gift.name}`}</Text>
    </View>
  );
}
