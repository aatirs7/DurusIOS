import { useAuth } from "@clerk/clerk-expo";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Modal, View } from "react-native";

import { Button } from "@/components/Button";
import { GlassButton } from "@/components/Glass";
import { Text } from "@/components/Text";
import { db } from "@/data/client";
import { hadAccount } from "@/data/session";
import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { noteSignBackAnswered, shouldAskSignBack } from "@/lib/signBack";
import { count } from "@/lib/usage";
import { MARGIN, RADIUS, space } from "@/theme/layout";
import { withAlpha } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

/*
  Asks people who were signed out to sign back in (owner, 28 Dec; who and how
  often is in src/lib/signBack.ts). On a main tab only, and never in the same
  sitting as an announcement or the review ask (src/lib/fullScreen.ts).
  Clerk only says "signed out" after reaching its server, so being offline
  never brings this up.
*/
/* Past the opening animation (1.8 seconds), which a Modal would cover. */
const WAIT_MS = 2200;

/* A read that fails is "do not ask", never a crash at launch. */
function had(): boolean {
  try {
    return hadAccount(db);
  } catch {
    return false;
  }
}

export function SignBackAsk() {
  const { isLoaded, isSignedIn } = useAuth();
  const out = isLoaded && !isSignedIn;
  const theme = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  const [open, setOpen] = useState(false);
  const up = useRef(false);
  up.current = open;

  useEffect(() => {
    if (!out) {
      setOpen(false);
      return;
    }
    let id: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    const look = () => {
      clearTimeout(id);
      id = setTimeout(() => {
        if (over || up.current || !MAIN_TABS.includes(at.current)) return;
        void shouldAskSignBack(had()).then((due) => {
          if (!due || over || up.current || !MAIN_TABS.includes(at.current) || !claimFullScreen()) return;
          count("signback:shown");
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
      over = true;
      clearTimeout(id);
      sub.remove();
    };
  }, [out]);

  if (!open) return null;
  const close = () => {
    void noteSignBackAnswered();
    setOpen(false);
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: withAlpha(theme.colors.ink, 0.35), justifyContent: "center", paddingHorizontal: MARGIN }} accessibilityViewIsModal>
        <View style={{ borderRadius: RADIUS.card, backgroundColor: theme.colors.paper, padding: space(3), gap: space(2), alignItems: "center" }}>
          <Text variant="pageTitle" style={{ textAlign: "center" }}>
            Please sign back in
          </Text>
          <Text style={{ textAlign: "center" }}>We found a bug that signed some people out of Durus. It is fixed now, and your progress is still on this phone.</Text>
          <Text variant="label" color="inkSoft" style={{ textAlign: "center" }}>
            Sign in the same way you did before: Apple, Google or email.
          </Text>
          <View style={{ alignSelf: "stretch", gap: space(0.5) }}>
            <GlassButton
              primary
              label="Sign in"
              onPress={() => {
                count("signback:tapped");
                close();
                router.push("/sign-in");
              }}
            />
            <Button label="Not now" variant="text" onPress={close} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
