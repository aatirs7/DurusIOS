import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { create } from "zustand";

import { NewsFilm } from "@/components/intro/News";
import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { noteWhatsNewSeen, shouldShowWhatsNew } from "@/lib/rating";
import { count } from "@/lib/usage";
import { newBuild } from "@/lib/wordAudio";
import { Guard } from "@/scenes/Guard";
import { useExtras } from "@/state/extras";
import { useTheme } from "@/theme/useTheme";

/*
  What's new, once, with the build after 20 (owner, 28 Dec): the translation
  read aloud and how to turn it on and off, then the rest, a page each
  (intro/News.tsx). Not for somebody new to Durus, to whom all of it is. It
  comes before the other full screens.
*/
const WAIT_MS = 2000;

export const useWhatsNew = create<{ open: boolean }>(() => ({ open: false }));

function useComesOnce() {
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  const busy = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    if (!newBuild()) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const clear = () => !done && !busyRef.current && MAIN_TABS.includes(at.current) && !useWhatsNew.getState().open;
    const look = () => {
      clearTimeout(id);
      if (done) return;
      id = setTimeout(() => {
        if (!clear()) return;
        void shouldShowWhatsNew().then((due) => {
          if (!due || !clear() || !claimFullScreen()) return;
          done = true;
          void noteWhatsNewSeen();
          count("whatsNew:shown");
          useWhatsNew.setState({ open: true });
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
}

/*
  The owner looks first, on the build phones have now (owner, 1 Jan: "put it on
  my device"): once by itself, then from Settings, Help and about. It leaves the
  real one unseen. Goes when the new build is out.
*/
const LOOKED = "durus:whatsNewLook2";
function useOwnerLook() {
  const tab = MAIN_TABS.includes(usePathname());
  const owner = useExtras((st) => st.gift?.role === "giver");
  useEffect(() => {
    if (!owner || !tab || newBuild()) return;
    let live = true;
    const id = setTimeout(() => {
      void AsyncStorage.getItem(LOOKED).then((seen) => {
        if (!live || seen || !claimFullScreen()) return;
        void AsyncStorage.setItem(LOOKED, "1");
        useWhatsNew.setState({ open: true });
      }).catch(() => {});
    }, WAIT_MS);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [owner, tab]);
}

export function WhatsNew() {
  useComesOnce();
  useOwnerLook();
  const open = useWhatsNew((s) => s.open);
  const { colors } = useTheme();
  if (!open) return null;
  return (
    <Guard what="what's new" color={colors.ink}>
      <NewsFilm onDone={() => useWhatsNew.setState({ open: false })} />
    </Guard>
  );
}
