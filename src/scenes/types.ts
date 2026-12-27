import type { ReactNode } from "react";

/*
  One private look's art (owner, 17 Dec). A scene is drawn by SceneGround
  over its sky (SCENE_SKY) and under the fine glass tiles, the way the Flower
  garden is. Its colours are its SCENE_ART block in theme/tokens and the
  theme's palette: no colour is written in a scene file.

  Scenery    what stands still: the castle, the arches, the boughs. It may
             breathe a little (a slow twinkle, a lantern's glow) unless
             `still`. Text sits over the whole screen, so the scenery keeps to
             the lower 45% and the top corners, soft enough to read over.
  Drift      what falls or floats: petals, snow, fireflies. Mounted only on
             the screen in front and never under Reduce Motion, so it can
             loop freely. Keep it to about a dozen small views.
  Celebrate  the full screen moment when a passage is memorized
             (components/PassMoment): about four seconds, then it rests.
             Under `still` it draws a finished, unmoving picture.
  Icon       the look's glyph, one colour, in a 24 by 24 box.

  Rules, as everywhere in Durus: eased timings only (no springs, no wiggle),
  worklets read shared values, numbers and Math only, and nothing glass sits
  under an animated opacity.
*/
export type Scene = {
  Scenery: (p: { w: number; h: number; still: boolean }) => ReactNode;
  Drift: (p: { w: number; h: number }) => ReactNode;
  Celebrate: (p: { w: number; h: number; still: boolean }) => ReactNode;
  Icon: (p: { color: string; size: number }) => ReactNode;
};
