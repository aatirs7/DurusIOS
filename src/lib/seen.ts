import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { nextBuild } from "./nextBuild";

/*
  Whether Durus has been on the screen since it started. The January build can
  be started by iOS behind the scenes, to refresh the widgets (refresh.ts);
  builds before it cannot, so there this is true from the start. A normal
  start can also say "background" for a moment, so it is looked at again
  until it changes.
*/
const shown = () => !nextBuild() || AppState.currentState !== "background";

export function useSeen(): boolean {
  const [seen, setSeen] = useState(shown);
  useEffect(() => {
    if (seen) return;
    const look = () => void (shown() && setSeen(true));
    const sub = AppState.addEventListener("change", look);
    const again = setInterval(look, 250);
    return () => {
      sub.remove();
      clearInterval(again);
    };
  }, [seen]);
  return seen;
}
