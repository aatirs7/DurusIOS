import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { claimFullScreen, MAIN_TABS } from "@/lib/fullScreen";
import { noteWidgetsFilmSeen, shouldShowWidgetsFilm } from "@/lib/rating";
import { count } from "@/lib/usage";
import { Guard } from "@/scenes/Guard";
import { useExtras } from "@/state/extras";
import { useTheme } from "@/theme/useTheme";
import { widgetsAvailable } from "@/widgets/sync";

import { useIntroFilm } from "./core";
import { HomeFilm } from "./Home";

/* A moment after opening, before the review ask's four seconds, so the announcement has the first claim. */
const WAIT_MS = 2500;

/*
  The widgets announcement, live for everyone (owner, 19 Dec): once, on a
  main tab, from the second day Durus is opened (never on the first
  opening), never over a welcome still to be seen, and never in the same
  sitting as the review ask. The owner can still open it from Settings.
*/
export function IntroFilms() {
  const film = useIntroFilm((s) => s.film);
  const theme = useTheme();
  const pathname = usePathname();
  const at = useRef(pathname);
  at.current = pathname;
  const busy = useExtras((st) => st.gift?.role === "her" && st.welcomed !== true);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    if (!widgetsAvailable()) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const look = () => {
      clearTimeout(id);
      if (done) return;
      id = setTimeout(() => {
        if (busyRef.current || !MAIN_TABS.includes(at.current) || useIntroFilm.getState().film) return;
        void shouldShowWidgetsFilm().then((due) => {
          if (!due || done || busyRef.current || !MAIN_TABS.includes(at.current) || !claimFullScreen()) return;
          done = true;
          void noteWidgetsFilmSeen();
          count("widgetsFilm:shown");
          useIntroFilm.getState().show("home");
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

  if (!film) return null;
  return (
    <Guard what={`widgets film ${film}`} color={theme.colors.ink}>
      <HomeFilm />
    </Guard>
  );
}
