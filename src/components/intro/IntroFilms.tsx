import { Guard } from "@/scenes/Guard";
import { useTheme } from "@/theme/useTheme";

import { CarryFilm } from "./Carry";
import { useIntroFilm } from "./core";
import { HomeFilm } from "./Home";
import { StageFilm } from "./Stage";

/* Puts the chosen take of the widgets announcement on screen. Nothing for anyone until the owner opens one. */
export function IntroFilms() {
  const film = useIntroFilm((s) => s.film);
  const theme = useTheme();
  if (!film) return null;
  return (
    <Guard what={`widgets film ${film}`} color={theme.colors.ink}>
      {film === "stage" ? <StageFilm /> : film === "carry" ? <CarryFilm /> : <HomeFilm />}
    </Guard>
  );
}
