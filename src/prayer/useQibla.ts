import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";

import { haptics } from "@/lib/haptics";

import { canLocate } from "./location";
import { linedUp, shortWay } from "./qibla";

/* Long enough for a compass to speak; a simulator or an iPad without one never does. */
const SILENT_MS = 3500;

export type Compass = {
  /* wait: nothing heard yet. none: no compass here. */
  state: "wait" | "on" | "none";
  /* Whole degrees still to turn, above zero to the right. */
  turn: number;
  facing: boolean;
  /* The phone says its compass is unsure. */
  unsure: boolean;
  /* Only magnetic north was known, which can be several degrees off. */
  rough: boolean;
};

const START: Compass = { state: "wait", turn: 0, facing: false, unsure: false, rough: false };

/*
  The compass against the Qibla's bearing. `turn` and `north` are for drawing:
  eased, and never jumping the long way round when they cross zero.
  Listens only while the page is open and the app is in front.
*/
export function useQibla(bearing: number | null): Compass & { turnAt: SharedValue<number>; northAt: SharedValue<number> } {
  const [c, setC] = useState<Compass>(START);
  const turnAt = useSharedValue(0);
  const northAt = useSharedValue(0);
  useEffect(() => {
    if (bearing === null || !canLocate()) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Location = require("expo-location") as typeof import("expo-location");
    let alive = true;
    let round = 0;
    let sub: { remove: () => void } | null = null;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    let turnTo = 0;
    let northTo = 0;
    let first = true;
    let facing = false;
    const none = () => alive && setC({ ...START, state: "none" });
    const stop = () => {
      round++;
      clearTimeout(quiet);
      sub?.remove();
      sub = null;
    };
    const start = () => {
      stop();
      const mine = round;
      let heard = false;
      quiet = setTimeout(() => !heard && none(), SILENT_MS);
      Location.watchHeadingAsync((h) => {
        if (!alive || mine !== round) return;
        heard = true;
        const rough = h.trueHeading < 0;
        const heading = rough ? h.magHeading : h.trueHeading;
        const turn = shortWay(bearing - heading);
        /* From where the drawing already is, by the shorter way. */
        turnTo += shortWay(turn - turnTo);
        northTo += shortWay(-heading - northTo);
        if (first) {
          turnAt.value = turnTo;
          northAt.value = northTo;
          first = false;
        } else {
          turnAt.value = withTiming(turnTo, { duration: 160 });
          northAt.value = withTiming(northTo, { duration: 160 });
        }
        const was = facing;
        facing = linedUp(turn, was);
        if (facing && !was) haptics.hold();
        const next: Compass = { state: "on", turn: Math.round(turn), facing, unsure: h.accuracy <= 1, rough };
        setC((p) => (p.state === "on" && p.turn === next.turn && p.facing === facing && p.unsure === next.unsure && p.rough === rough ? p : next));
      }, none)
        .then((s) => {
          if (alive && mine === round) sub = s;
          else s.remove();
        })
        .catch(none);
    };
    if (AppState.currentState !== "background") start();
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") start();
      else if (s === "background") stop();
    });
    return () => {
      alive = false;
      stop();
      app.remove();
    };
  }, [bearing, turnAt, northAt]);
  return { ...c, turnAt, northAt };
}
