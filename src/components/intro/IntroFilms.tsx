import { Guard } from "@/scenes/Guard";
import { useTheme } from "@/theme/useTheme";

import { useIntroFilm } from "./core";
import { HomeFilm } from "./Home";

/* Puts the widgets announcement on screen. Nothing for anyone until the owner opens it. */
export function IntroFilms() {
  const film = useIntroFilm((s) => s.film);
  const theme = useTheme();
  if (!film) return null;
  return (
    <Guard what={`widgets film ${film}`} color={theme.colors.ink}>
      <HomeFilm />
    </Guard>
  );
}
