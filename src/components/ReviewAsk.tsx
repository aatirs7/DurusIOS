import { usePathname } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";

import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { REVIEW_URL, noteReviewAsk, shouldAskForReview } from "@/lib/rating";
import { count } from "@/lib/usage";
import { useExtras } from "@/state/extras";
import { MARGIN, space } from "@/theme/layout";

/*
  Asks for an App Store review (owner, 18 Dec; the rules are in
  src/lib/rating.ts). A small sheet a few seconds after the app opens, only
  on a main tab, never over the first run, signing in, reciting or a lesson.
*/

const WAIT_MS = 4000;
const ON = ["/home", "/today", "/read", "/map", "/barakah"];

export function ReviewAsk() {
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  /* Someone with a welcome of their own still to see is not asked over it. */
  const busy = useExtras((s) => s.gift?.role === "her" && s.welcomed !== true);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      if (busyRef.current || !ON.includes(at.current)) return;
      void shouldAskForReview().then((due) => {
        if (!due || busyRef.current || !ON.includes(at.current)) return;
        count("review:asked");
        setOpen(true);
      });
    }, WAIT_MS);
    return () => clearTimeout(id);
  }, []);

  const close = (wrote: boolean) => {
    setOpen(false);
    void noteReviewAsk(wrote);
    if (wrote) {
      count("review:opened");
      void Linking.openURL(REVIEW_URL).catch(() => undefined);
    }
  };

  return (
    <Sheet visible={open} onClose={() => close(false)} accessibilityLabel="Rate Durus">
      <View style={{ paddingHorizontal: MARGIN, paddingTop: space(1), gap: space(1.5) }}>
        <Text variant="pageTitle" style={{ textAlign: "center" }}>
          Has Durus helped you?
        </Text>
        <Text style={{ textAlign: "center" }}>Durus has no ads and no paywalls, so it grows only when people like you speak up.</Text>
        <Text color="inkSoft" style={{ textAlign: "center" }}>
          A 5 star rating and a short review help others find it, and it takes a minute.
        </Text>
        <View style={{ gap: space(0.5), paddingTop: space(1) }}>
          <Button label="Rate and review Durus" onPress={() => close(true)} />
          <Button label="Not now" variant="text" onPress={() => close(false)} />
        </View>
      </View>
    </Sheet>
  );
}
