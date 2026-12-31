import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Modal, Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Breath } from "@/components/Breath";
import { GlassButton } from "@/components/Glass";
import { Text } from "@/components/Text";
import { haptics } from "@/lib/haptics";
import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { REVIEW_URL, noteReviewAsk, shouldAskForReview } from "@/lib/rating";
import { count } from "@/lib/usage";
import { useExtras } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";
import { makeStyles, useTheme } from "@/theme/useTheme";

/*
  Asks for an App Store review (owner, 18 Dec; the rules are in
  src/lib/rating.ts). A whole screen (owner, on seeing it as a bottom sheet:
  "more compelling, less avoidable ... a big full screen thing"), a few
  seconds after the app opens, only on a main tab, never over the first run,
  signing in, reciting or a lesson. "Maybe later" is always there in the
  end, but it arrives a moment after the rest. "I already rated" is there from
  the start and ends the ask for good (owner, 31 Dec: Apple never says who has).
*/

const WAIT_MS = 4000;
const LATER_MS = 3000;
const ON = MAIN_TABS;
const STAR = "M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z";

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.paper },
  body: { flex: 1, paddingHorizontal: MARGIN, justifyContent: "center", alignItems: "center", gap: space(2) },
  stars: { flexDirection: "row", gap: space(1), paddingBottom: space(1) },
  title: { textAlign: "center", fontSize: 30, lineHeight: 38 },
  foot: { paddingHorizontal: MARGIN, gap: space(0.5) },
  others: { flexDirection: "row" },
  later: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center" },
}));

/* One star, arriving in its turn. Opacity on a plain view: nothing glass is under it. */
function Star({ i, color }: { i: number; color: string }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(250 + i * 140, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
  }, [i, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 10 }] }));
  return (
    <Animated.View style={style}>
      <Svg width={40} height={40} viewBox="0 0 24 24">
        <Path d={STAR} fill={color} />
      </Svg>
    </Animated.View>
  );
}

export function ReviewAsk() {
  const s = useStyles();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  /* Someone with a welcome of their own still to see is not asked over it. */
  const busy = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [open, setOpen] = useState(false);
  const [later, setLater] = useState(false);

  /* On opening, and on coming back to Durus; never in the same sitting as the widgets announcement (src/lib/fullScreen.ts). */
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(id);
      id = setTimeout(() => {
        if (busyRef.current || !ON.includes(at.current)) return;
        void shouldAskForReview().then((due) => {
          if (!due || busyRef.current || !ON.includes(at.current) || !claimFullScreen()) return;
          count("review:asked");
          setOpen(true);
        });
      }, WAIT_MS);
    };
    look();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
      else clearTimeout(id);
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setLater(true), LATER_MS);
    return () => clearTimeout(id);
  }, [open]);

  const close = (how: "rate" | "rated" | "later") => {
    setOpen(false);
    void noteReviewAsk(how !== "later");
    if (how === "rated") count("review:already");
    if (how === "rate") {
      count("review:opened");
      void Linking.openURL(REVIEW_URL).catch(() => undefined);
    }
  };

  if (!open) return null;
  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={() => close("later")} statusBarTranslucent>
      <View style={[s.page, { paddingTop: insets.top, paddingBottom: insets.bottom + space(2) }]} accessibilityViewIsModal>
        <Breath calm frost />
        <View style={s.body}>
          <View style={s.stars} accessibilityLabel="Five stars">
            {[0, 1, 2, 3, 4].map((i) => (
              <Star key={i} i={i} color={theme.colors.saffron} />
            ))}
          </View>
          <Text variant="eyebrow" color="lapis" style={{ textAlign: "center" }}>
            One small favor
          </Text>
          <Text variant="pageTitle" style={s.title}>
            Durus is free. No ads. No paywalls.
          </Text>
          <Text style={{ textAlign: "center", fontSize: 18, lineHeight: 26 }}>So there is no budget to spread it either. Your review is the only way it reaches someone else who wants to learn the Quran.</Text>
          <Text color="inkSoft" style={{ textAlign: "center" }}>
            Five stars and a few words. It takes one minute.
          </Text>
        </View>
        <View style={s.foot}>
          <GlassButton primary label="Rate Durus 5 stars" onPress={() => close("rate")} />
          <View style={s.others}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                haptics.select();
                close("rated");
              }}
              style={s.later}
            >
              <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
                I already rated
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Maybe later"
              disabled={!later}
              onPress={() => {
                haptics.select();
                close("later");
              }}
              style={s.later}
            >
              <Text variant="label" color={later ? "inkSoft" : "paper"} style={{ textAlign: "center" }}>
                Maybe later
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
