import { useRouter, usePathname, type Href } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Platform } from "react-native";

import { useSession } from "@/state/session";

/*
  A link that opens Durus again after Back closed it, on Android only.

  There the JavaScript lives on after the window closes, and the router then
  brings back the page that was in front and ignores the link (expo-router's
  router-store; every time on the emulator, 28 Dec 2026). So from the second
  window on, the link that opened it is followed here. The first window's
  link is the router's own to follow, as are links that come while it is
  open. iPhone has one window for as long as Durus runs: nothing here for it.
*/
let windows = 0;

export function LinkAgain() {
  return Platform.OS === "android" ? <Follow /> : null;
}

function Follow() {
  const router = useRouter();
  const path = usePathname() ?? "/";
  const onboarded = useSession((st) => st.onboardedAt) !== null;
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => {
    windows += 1;
    if (windows === 1) return;
    let here = true;
    Linking.getInitialURL()
      .then((url) => {
        const page = url?.startsWith("durus://") ? url.slice("durus://".length).replace(/^\/+/, "") : "";
        if (here && page) setTo(`/${page}`);
      })
      .catch(() => undefined);
    return () => {
      here = false;
    };
  }, []);
  useEffect(() => {
    if (!to || !onboarded || path === "/" || path.startsWith("/onboarding") || path.startsWith("/welcome")) return;
    setTo(null);
    if (path !== to) router.push(to as Href);
  }, [to, path, onboarded, router]);
  return null;
}
