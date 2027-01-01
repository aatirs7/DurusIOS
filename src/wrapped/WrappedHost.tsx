import { usePathname, useRouter } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { AppState, Modal } from "react-native";

import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { count } from "@/lib/usage";
import { useExtras } from "@/state/extras";

import { myFigures, ready } from "./collect";
import { inSeason } from "./figures";
import { Doors } from "./five/Doors";
import { Guess } from "./five/Guess";
import { KindOfReader } from "./five/Kind";
import { Road } from "./five/Road";
import { lightMine, myMine, sampleMine } from "./mine";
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
        useWrappedOpen.setState({ open: true, style: undefined, whose: "mine" });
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

const OLDER = { garden: Story, tiles: Tiles, town: TownStory, water: Water };
const NEWER = { guess: Guess, road: Road, kind: KindOfReader, doors: Doors };
const WHOSE = { mine: myMine, light: lightMine, full: sampleMine };
const close = () => useWrappedOpen.setState({ open: false });

export function WrappedHost() {
  useComesOnce();
  const router = useRouter();
  const open = useWrappedOpen((s) => s.open);
  const whose = useWrappedOpen((s) => s.whose ?? "mine");
  const style = useWrappedOpen((s) => s.style) ?? "garden";
  const m = useMemo(() => (open ? WHOSE[whose]() : null), [open, whose]);
  if (!m) return null;
  const onRead = (surah: number, ayah: number) => {
    close();
    router.push(`/surah/${surah}?ayah=${ayah}`);
  };
  const Older = style in OLDER ? OLDER[style as keyof typeof OLDER] : null;
  const Newer = style in NEWER ? NEWER[style as keyof typeof NEWER] : null;
  return (
    <Modal visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      {Older ? <Older f={m.f} onDone={close} onRead={onRead} /> : Newer ? <Newer m={m} onDone={close} onRead={onRead} /> : null}
    </Modal>
  );
}
