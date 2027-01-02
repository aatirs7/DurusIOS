import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { create } from "zustand";

import { NewsFilm } from "@/components/intro/News";
import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { daysUsed, noteWhatsNewSeen, shouldShowWhatsNew } from "@/lib/rating";
import { openStore, updateDue } from "@/lib/storeUpdate";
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

/* `update`: on the App Store build before, ending at Update instead of Done; "must" has no other way out. */
type Shown = { open: boolean; update?: "must" | "look"; from?: "start" | "end" };
export const useWhatsNew = create<Shown>(() => ({ open: false }));

/*
  Everyone on the build before: what is new, then Update, and no way past it
  (owner, 1 Jan: "no skip or use without updating"). src/lib/storeUpdate.ts
  says when. Seen once, it opens at Update from then on, and does not come
  again in the new build.
*/
const TOLD = "durus:updateTold";
const ASK_AGAIN_MS = 10 * 60_000;
function useMustUpdate() {
  const tab = MAIN_TABS.includes(usePathname());
  const busy = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  const ready = tab && !busy;
  const asked = useRef(0);
  useEffect(() => {
    if (!ready || newBuild()) return;
    let live = true;
    const look = async () => {
      if (useWhatsNew.getState().open || Date.now() - asked.current < ASK_AGAIN_MS) return;
      asked.current = Date.now();
      if (!(await updateDue()) || !live) {
        if (!live) asked.current = 0;
        return;
      }
      const told = (await AsyncStorage.getItem(TOLD).catch(() => null)) === "1" || (await daysUsed()) < 2;
      if (!live || useWhatsNew.getState().open || !claimFullScreen()) {
        asked.current = 0;
        return;
      }
      count("update:shown");
      useWhatsNew.setState({ open: true, update: "must", from: told ? "end" : "start" });
    };
    void look();
    const sub = AppState.addEventListener("change", (state) => void (state === "active" && look()));
    return () => {
      live = false;
      sub.remove();
    };
  }, [ready]);
}
const told = () => {
  void AsyncStorage.setItem(TOLD, "1").catch(() => {});
  void noteWhatsNewSeen();
};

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
          useWhatsNew.setState({ open: true, update: undefined, from: "start" });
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
const LOOKED = "durus:whatsNewLook4";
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
        useWhatsNew.setState({ open: true, update: "look", from: "start" });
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
  useMustUpdate();
  const { open, update, from } = useWhatsNew();
  const close = () => useWhatsNew.setState({ open: false });
  const { colors } = useTheme();
  if (!open) return null;
  return (
    <Guard what="what's new" color={colors.ink}>
      <NewsFilm
        onDone={close}
        from={from}
        update={
          update && {
            /* The owner's look leaves nothing marked, and lets them back in. */
            onReached: update === "must" ? told : undefined,
            onPress: () => {
              openStore();
              if (update === "look") close();
            },
          }
        }
      />
    </Guard>
  );
}
