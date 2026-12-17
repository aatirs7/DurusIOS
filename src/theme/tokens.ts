/* eslint-disable no-restricted-syntax -- this IS the palette file; spec
   section 7.1 puts every hex value here and nowhere else. */
/*
  The only hex values in this project live in this file.

  Ported verbatim from the web app's app/globals.css :root and .dark blocks.
  Nothing downstream writes a raw colour; there is an eslint rule that fails the
  build if a hex literal appears anywhere else under src/, and a numeric test in
  __tests__/harshness.test.ts that asserts the palette's own rules.

  No pure white, no pure black. Ever.
*/

export type ColorToken =
  | "paper"
  | "surface"
  | "surfaceSunk"
  | "track"
  | "ink"
  | "inkSoft"
  | "inkFaint"
  | "rule"
  | "lapis"
  | "lapisWash"
  | "verdigris"
  | "clay"
  | "saffron";

export type Hex = `#${string}`;
export type Palette = Readonly<Record<ColorToken, Hex>>;

export type SchemeKey = "light" | "dark" | "flower";

/*
  `track` is the empty part of the big progress rings (Progress, Learn,
  Barakah). It began as surfaceSunk, which all but vanished on the Flower sky
  (owner, 14 Dec: keep the colour, just a little more visible). So it is the
  same hue one small step further from what is behind the ring: darker on
  Light's paper, lighter on Dark. On Flower the rings sit high on the sky,
  where it is darker than the old track (#b4badf to #cbc9e5), so there the
  step is lighter too.
*/

/*
  Light is the icon: lapis on paper. The text is a deep blue rather than a near
  black, so the whole screen reads as the same ink the mark is drawn in. Still
  no pure white; the ground stays a warm off white.
*/
const light: Palette = {
  paper: "#f6f4ef",
  surface: "#fcfbf8",
  surfaceSunk: "#eae7df",
  track: "#e2ded3",
  ink: "#1e356f",
  inkSoft: "#56679a",
  inkFaint: "#98a3c0",
  rule: "#d7d9e2",
  lapis: "#2a4a8b",
  lapisWash: "#e3e9f5",
  verdigris: "#34705f",
  clay: "#9c454d",
  saffron: "#9c6f1e",
};

const dark: Palette = {
  paper: "#131722",
  surface: "#1b2130",
  surfaceSunk: "#232a3b",
  track: "#29314a",
  ink: "#e9e7e1",
  inkSoft: "#a2a9b8",
  inkFaint: "#6b7385",
  rule: "#2e3648",
  lapis: "#7fa0dc",
  lapisWash: "#1f2a42",
  verdigris: "#6fb6a4",
  clay: "#d4868c",
  saffron: "#d6ac5e",
};

/*
  Flower (owner, 14 Dec): the onboarding garden carried into the app. A soft
  dawn sky behind everything (FLOWER_SKY, drawn by components/FlowerGround),
  so the solid ground is that sky's lavender, the ink a deep indigo that
  reads on every part of it, and the surfaces a warm cream like the garden's
  buttons. It is a light theme: glass, status bar and keyboards go light.
*/
const flower: Palette = {
  paper: "#dcdaee",
  surface: "#fbf7f2",
  surfaceSunk: "#d2cfe6",
  track: "#dddaef",
  ink: "#172457",
  inkSoft: "#454f82",
  inkFaint: "#7f86ad",
  rule: "#c4c1dc",
  lapis: "#2f4596",
  lapisWash: "#e2e3f4",
  verdigris: "#2c6a58",
  clay: "#994049",
  saffron: "#8c6216",
};

/* The Flower ground's sky, top to foot, and the flowers' own colours stay in the garden art (src/onboarding). */
export const FLOWER_SKY = { top: "#a9b3dc", mid: "#d2cee7", low: "#f3dccf" } as const;

/*
  Winter over the Flower theme (owner, 14 Dec: the same garden with snow on
  it, to try). A cooler, paler dawn (the same three stops, washed toward
  ice blue, a faint blush kept at the foot), the snow itself, and a cold
  blue shade for the underside of caps and the drift's crest. Switched on
  and off in components/Winter.
*/
export const WINTER = {
  sky: { top: "#b3c2e2", mid: "#dbe1f0", low: "#f1ebee" },
  snow: "#fdfdff",
  shade: "#d5deef",
  frost: "#ffffff",
} as const;

export type Theme = Readonly<{
  key: SchemeKey;
  dark: boolean;
  colors: Palette;
}>;

export const THEMES: Readonly<Record<SchemeKey, Theme>> = {
  light: { key: "light", dark: false, colors: light },
  dark: { key: "dark", dark: true, colors: dark },
  flower: { key: "flower", dark: false, colors: flower },
};

export const SCHEME_KEYS = ["light", "dark", "flower"] as const;

/*
  Reading tones for the Quran reader only. The app's own light and dark stay
  as they are; these tint just the page you read on. Still no pure white or
  pure black.
*/
export type ReaderTone = "app" | "paper" | "sepia" | "night";
export type ToneColors = Readonly<{ page: Hex; ink: Hex; soft: Hex; rule: Hex; accent: Hex; dark: boolean }>;
export const READER_TONES: Readonly<Record<Exclude<ReaderTone, "app">, ToneColors>> = {
  paper: { page: "#f6f4ef", ink: "#1e356f", soft: "#56679a", rule: "#d7d9e2", accent: "#2a4a8b", dark: false },
  sepia: { page: "#f2e8d5", ink: "#4a3520", soft: "#7a6248", rule: "#dccdb2", accent: "#2a4a8b", dark: false },
  night: { page: "#0f1218", ink: "#d9d4c7", soft: "#8f97a6", rule: "#262c38", accent: "#7fa0dc", dark: true },
};

/*
  Tajweed colours in the mushaf: the printed Tajweed Quran's own (owner, 17
  Dec), read off the colour key its publisher, Dar Al-Maarifah, shows. Grey
  for what is not pronounced, yellow to dark red as the lengthening grows,
  green for ghunnah, light blue for qalqalah. On a dark page the same hues, a
  little lighter where the print's would sink. Its dark blue, for heavy
  letters, is not here: Quran Foundation's text does not mark them. Keys:
  server/mushaf.ts.
*/
export const TAJWEED: Readonly<Record<"light" | "dark", Readonly<Record<"s" | "n" | "p" | "o" | "l" | "g" | "q", Hex>>>> = {
  light: { s: "#a5a3a4", n: "#ffb608", p: "#f47d05", o: "#ee007d", l: "#b50062", g: "#019b3e", q: "#04a5de" },
  dark: { s: "#7f7d7e", n: "#ffb608", p: "#f47d05", o: "#ff5cae", l: "#d81b80", g: "#1fbd5c", q: "#04a5de" },
};

/* The word being recited, on a light page and on a dark one (src/theme/heardLook.ts). */
export const HEARD: Readonly<Record<"light" | "dark", Hex>> = { light: "#0a7cf0", dark: "#7fa0dc" };

/*
  A palette colour at reduced strength, for marks that should read as a faint
  tint of a token (the known-word underline in Read). Takes a token's hex, so
  no new colour enters the app.
*/
export function withAlpha(hex: Hex, alpha: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/*
  The prayer widgets' skies (owner, 14 Dec): the widget wears the sky of the
  hour it is in, the way the onboarding garden walks the day. Index by the
  prayer whose time has begun: night (before Fajr), Fajr, Dhuhr, Asr,
  Maghrib, Isha. `ink` and `soft` are the text on that sky; `glow` marks the
  next prayer.
*/
export type WidgetSky = Readonly<{ top: Hex; low: Hex; ink: Hex; soft: Hex; glow: Hex }>;
export const WIDGET_SKIES: readonly WidgetSky[] = [
  { top: "#1b1f45", low: "#33326b", ink: "#f4f2fb", soft: "#b9b6dc", glow: "#f1d27a" },
  { top: "#97a3d2", low: "#f1d2c2", ink: "#16203a", soft: "#3f4a68", glow: "#9c454d" },
  { top: "#7fa9e4", low: "#dce8f2", ink: "#16202e", soft: "#4c5868", glow: "#2a4a8b" },
  { top: "#f0d08e", low: "#c9d2b4", ink: "#1f2116", soft: "#4e513f", glow: "#8c6216" },
  { top: "#e7a9a6", low: "#7c76b4", ink: "#221a2a", soft: "#4f4459", glow: "#f6f4ef" },
  { top: "#2b2d63", low: "#4b4888", ink: "#f7f5fc", soft: "#d9d6ee", glow: "#f1d27a" },
];

/*
  The widgets' colour choices (owner, 15 Dec: hold the widget, Edit Widget,
  pick the colours). The keys match the Colours list in the widget extension
  (the DurusLook list that patches/expo-widgets adds to the extension), so a new key needs a build; changing a colour
  here ships in an update. "sky" is not listed: it is the sky of the hour.
*/
export const WIDGET_LOOKS: Readonly<Record<string, WidgetSky>> = {
  dawn: WIDGET_SKIES[1],
  midday: WIDGET_SKIES[2],
  golden: WIDGET_SKIES[3],
  sunset: WIDGET_SKIES[4],
  night: WIDGET_SKIES[5],
  paper: { top: "#f8f6f1", low: "#ece7dc", ink: "#1e356f", soft: "#56679a", glow: "#2a4a8b" },
  ink: { top: "#14161c", low: "#23262f", ink: "#f2efe8", soft: "#a09c93", glow: "#e3bd62" },
  lapis: { top: "#24407d", low: "#36589e", ink: "#f6f4ef", soft: "#c9d4ec", glow: "#f1d27a" },
  rose: { top: "#f3dcdc", low: "#e2bfc4", ink: "#3a1e26", soft: "#7a5560", glow: "#9c454d" },
  sage: { top: "#dfe8dc", low: "#bfd0c2", ink: "#17302a", soft: "#4d6a5f", glow: "#34705f" },
};
