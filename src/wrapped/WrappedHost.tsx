import { usePathname, useRouter } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { AppState, Modal } from "react-native";

import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { count } from "@/lib/usage";
import { useExtras } from "@/state/extras";

import { myFigures, ready } from "./collect";
import { figuresOf, inSeason, LAUNCH_DAY } from "./figures";
import { LookHost } from "./looks/LookHost";
import { useWrapped, useWrappedOpen, wrappedGate } from "./store";
import { Story } from "./Story";
import { Tiles } from "./Tiles";
import { TownStory } from "./Town";
import { Water } from "./Water";

/*
  Opens the wrapped by itself, once, on a main tab in January 2027, for people
  who began in 2026. Its wait is shorter than the announcements' (2.5 s and
  on), so on that day it has the screen and they come another time; never over
  a gift's welcome still to be seen.
*/
const WAIT_MS = 1800;

function useComesOnce() {
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  const busy = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(id);
      if (!wrappedGate.live) return;
      id = setTimeout(() => {
        const s = useWrapped.getState();
        if (!s._hydrated || s.seen || !inSeason(new Date()) || !ready()) return;
        if (busyRef.current || useWrappedOpen.getState().open || !MAIN_TABS.includes(at.current)) return;
        if (myFigures().first === null || !claimFullScreen()) return;
        useWrapped.setState({ seen: true });
        count("wrapped:shown");
        useWrappedOpen.setState({ open: true, style: undefined, light: false });
      }, WAIT_MS);
    };
    look();
    const sub = AppState.addEventListener("change", (state) => (state === "active" ? look() : clearTimeout(id)));
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, []);
}

const STORIES = { garden: Story, tiles: Tiles, town: TownStory, water: Water };
const lightYear = () => figuresOf({ readLog: {}, spent: {}, passedAt: {}, barakah: [], words: 0, share: 0, began: [LAUNCH_DAY] });
const close = () => useWrappedOpen.setState({ open: false });

export function WrappedHost() {
  useComesOnce();
  const router = useRouter();
  const open = useWrappedOpen((s) => s.open);
  const light = useWrappedOpen((s) => !!s.light);
  const Telling = STORIES[useWrappedOpen((s) => s.style) ?? "garden"];
  const f = useMemo(() => (open ? (light ? lightYear() : myFigures()) : null), [open, light]);
  if (!f) return <LookHost />;
  return (
    <Modal visible animationType="fade" onRequestClose={close} statusBarTranslucent>
        <Telling
          f={f}
          onDone={close}
          onRead={(surah, ayah) => {
            close();
            router.push(`/surah/${surah}?ayah=${ayah}`);
          }}
        />
    </Modal>
  );
}
