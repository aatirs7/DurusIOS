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

/* The private looks (owner, 17 Dec): made for one person, unlocked per account by the server (src/state/extras.ts). */
export const PRIVATE_KEYS = ["princess", "moonlit", "andalus", "rose", "cherry", "winter"] as const;
export type PrivateKey = (typeof PRIVATE_KEYS)[number];

export type SchemeKey = "light" | "dark" | "flower" | PrivateKey;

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

/*
  The private looks. Each is a sky with scenery under the same fine glass
  tiles as Flower (src/scenes), a palette that reads on it, and the scenery's
  own colours (SCENE_ART, one block a scene).
*/
const princess: Palette = {
  paper: "#f3dfe6",
  surface: "#fdf8f4",
  surfaceSunk: "#ead0da",
  track: "#f6e6ec",
  ink: "#4a1f3d",
  inkSoft: "#7a4d6a",
  inkFaint: "#ab869c",
  rule: "#e2c3cf",
  lapis: "#8c3a6c",
  lapisWash: "#f6e3ec",
  verdigris: "#2f6b5c",
  clay: "#a13a55",
  saffron: "#946a1c",
};

const moonlit: Palette = {
  paper: "#141a38",
  surface: "#1e2548",
  surfaceSunk: "#262e55",
  track: "#2e3763",
  ink: "#eeeaf6",
  inkSoft: "#b0afd0",
  inkFaint: "#74769c",
  rule: "#303961",
  lapis: "#f0cf7e",
  lapisWash: "#2a2f55",
  verdigris: "#7cc3ad",
  clay: "#e0919b",
  saffron: "#f0cf7e",
};

const andalus: Palette = {
  paper: "#f1e6d2",
  surface: "#fcf8ef",
  surfaceSunk: "#e6d8be",
  track: "#f4ebdb",
  ink: "#12305a",
  inkSoft: "#47608a",
  inkFaint: "#8496b3",
  rule: "#dccdb1",
  lapis: "#1f5a9c",
  lapisWash: "#e3ecf5",
  verdigris: "#1f6f66",
  clay: "#a8492f",
  saffron: "#99691a",
};

const rose: Palette = {
  paper: "#f4dfd3",
  surface: "#fdf7f1",
  surfaceSunk: "#ebd0c3",
  track: "#f7e7dd",
  ink: "#4a1c26",
  inkSoft: "#7c4a52",
  inkFaint: "#ad8389",
  rule: "#e3c5b9",
  lapis: "#9c2f4a",
  lapisWash: "#f7e2e3",
  verdigris: "#3a6a45",
  clay: "#a13a3a",
  saffron: "#96661a",
};

const cherry: Palette = {
  paper: "#f6e4ea",
  surface: "#fefaf9",
  surfaceSunk: "#eed5dd",
  track: "#f9eaee",
  ink: "#3d2238",
  inkSoft: "#6f5269",
  inkFaint: "#a38c9e",
  rule: "#e6cbd5",
  lapis: "#b0477a",
  lapisWash: "#f9e6ee",
  verdigris: "#3c6f5c",
  clay: "#a33f58",
  saffron: "#8f6a22",
};

const winter: Palette = {
  paper: "#dfe7f2",
  surface: "#f9fbfd",
  surfaceSunk: "#d2dceb",
  track: "#e6edf6",
  ink: "#16294d",
  inkSoft: "#4a5e85",
  inkFaint: "#8697b5",
  rule: "#c8d4e6",
  lapis: "#2c5a9a",
  lapisWash: "#e2ebf6",
  verdigris: "#2c6c6a",
  clay: "#96455a",
  saffron: "#7d6a3a",
};

export type SceneSky = Readonly<{ top: Hex; mid: Hex; low: Hex }>;
export const SCENE_SKY: Readonly<Record<PrivateKey, SceneSky>> = {
  princess: { top: "#c9a9d6", mid: "#f0cfdd", low: "#fbe3cf" },
  moonlit: { top: "#0c1130", mid: "#1c2452", low: "#3a3a70" },
  andalus: { top: "#9cc4e4", mid: "#e3e6e0", low: "#f3dcb4" },
  rose: { top: "#e9b99a", mid: "#f6d6c4", low: "#f8e6cf" },
  cherry: { top: "#b9d3ee", mid: "#f1dde8", low: "#fbe6ea" },
  winter: { top: "#a9bfe0", mid: "#d9e3f1", low: "#f2f1f5" },
};

/* The scenery's own colours, one block a scene. Named by what they paint. */
export const SCENE_ART = {
  princess: { far: "#d9b7d8", hill: "#c79bc4", near: "#b481b3", wall: "#fbeef0", shade: "#e7c9d6", roof: "#a9607f", roofDeep: "#7f456a", gold: "#e8c36a", goldDeep: "#c2913a", window: "#f9dc8c", cloud: "#fff6f4", petal: "#f3a9bf", petalDeep: "#dd7f9f", sparkle: "#fff1c2", haze: "#f7dccf", tree: "#9a6a9e", front: "#a06fa3", gem: "#b0567f" },
  moonlit: { moon: "#f7ecc4", halo: "#f0cf7e", star: "#fbf6e2", far: "#222a5c", hill: "#161d47", near: "#0c1230", leaf: "#1b2a4e", lantern: "#f6b65a", glow: "#ffd98a", cord: "#59608c", firefly: "#e6f3a0", farLit: "#2c346a", hillLit: "#242c5e", mist: "#8f96cc", frame: "#3a3354" },
  andalus: { stone: "#f2e3c6", shade: "#d9c29a", arch: "#e9d5b0", tileBlue: "#1f5a9c", tileDeep: "#12305a", tileWhite: "#fbf7ee", tileGold: "#d9a441", water: "#8ec7d8", spray: "#eaf6f8", leaf: "#3f7a5a", orange: "#e58a2e", deep: "#b3946a", roof: "#c98f6b", leafDeep: "#2d5c47", leafLight: "#6f9f6c", cypress: "#5d8272", hill: "#b4c6d6", trunk: "#8b6b4c", blossom: "#fdf4e8", blush: "#f3c79c", glow: "#fff3d6", dado: "#86a3ba" },
  rose: { wall: "#e7c7ae", wallShade: "#d3ab90", leaf: "#4f7a4c", leafDeep: "#355c3a", stem: "#49683f", rose: "#c83a5c", roseDeep: "#9c2444", roseLight: "#f09aa8", bud: "#e0607a", gold: "#f4d48a", petal: "#f2a3b0", leafLight: "#86a765", blush: "#f7cfc9", cream: "#fcecd9", wallLight: "#f4dfc8", trellis: "#9a7660" },
  cherry: { bough: "#5a3a3a", twig: "#74504c", blossom: "#fbd3e0", blossomDeep: "#f09ebc", heart: "#d9608c", leaf: "#8fb58a", hill: "#d5dcc8", far: "#d6cfe8", petal: "#fbc6d8", sun: "#fff3e2", near: "#c3d4b4", mist: "#fdf0ef", glint: "#fff4f6", shade: "#a9b79c" },
  winter: { far: "#b3c5e2", hill: "#e6edf7", near: "#f7f9fd", wall: "#ecf1f9", shade: "#b2c3de", roof: "#7f9dcb", ice: "#b7d3ee", window: "#f2d691", pine: "#6c8a9c", snow: "#fdfdff", sparkle: "#fbfdff", roofDeep: "#5f7fb3", silver: "#c9d5e8", glow: "#fff0c0", pineDeep: "#57778b", pineFar: "#a3b7ca", drift: "#cbd8ec" },
} as const satisfies Record<PrivateKey, Record<string, Hex>>;

/* `ground`: what is drawn behind a breathing screen. "plain" washes, the Flower garden, or a private look's scene. */
export type Theme = Readonly<{
  key: SchemeKey;
  dark: boolean;
  colors: Palette;
  ground: "plain" | "flower" | "scene";
}>;

export const THEMES: Readonly<Record<SchemeKey, Theme>> = {
  light: { key: "light", dark: false, colors: light, ground: "plain" },
  dark: { key: "dark", dark: true, colors: dark, ground: "plain" },
  flower: { key: "flower", dark: false, colors: flower, ground: "flower" },
  princess: { key: "princess", dark: false, colors: princess, ground: "scene" },
  moonlit: { key: "moonlit", dark: true, colors: moonlit, ground: "scene" },
  andalus: { key: "andalus", dark: false, colors: andalus, ground: "scene" },
  rose: { key: "rose", dark: false, colors: rose, ground: "scene" },
  cherry: { key: "cherry", dark: false, colors: cherry, ground: "scene" },
  winter: { key: "winter", dark: false, colors: winter, ground: "scene" },
};

export const PRIVATE_NAMES: Readonly<Record<PrivateKey, string>> = {
  princess: "Princess",
  moonlit: "Moonlit garden",
  andalus: "Andalusian courtyard",
  rose: "Rose garden",
  cherry: "Cherry blossom",
  winter: "Winter palace",
};

export function isPrivateKey(k: unknown): k is PrivateKey {
  return typeof k === "string" && (PRIVATE_KEYS as readonly string[]).includes(k);
}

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

/*
  For a widget painted by hand in the app (owner, 19 Dec; src/widgets/style.ts):
  a background with the text colours that read on it, and an accent that has
  one tone for dark backgrounds and one for light ones. The colours travel
  in the props, so adding one here ships in an update.
*/
export type WidgetPaint = Readonly<{ label: string; top: Hex; low: Hex; ink: Hex; soft: Hex; light: boolean }>;
export const WIDGET_PAINTS: Readonly<Record<string, WidgetPaint>> = {
  midnight: { label: "Midnight", top: "#141a3c", low: "#2a2f66", ink: "#f4f2fb", soft: "#b9b6dc", light: false },
  lapis: { label: "Lapis", top: "#1e356f", low: "#36589e", ink: "#f6f4ef", soft: "#c9d4ec", light: false },
  teal: { label: "Teal", top: "#0f3d43", low: "#1f6a70", ink: "#f1f7f5", soft: "#b5d3cf", light: false },
  forest: { label: "Forest", top: "#173528", low: "#2f5e47", ink: "#f2f6ef", soft: "#b9cfc0", light: false },
  plum: { label: "Plum", top: "#33173f", low: "#5b2f6b", ink: "#f8f1fa", soft: "#d3bcdc", light: false },
  wine: { label: "Wine", top: "#45141f", low: "#7a2c3a", ink: "#fbf1f1", soft: "#e0bcc2", light: false },
  charcoal: { label: "Charcoal", top: "#14161c", low: "#2b2e38", ink: "#f2efe8", soft: "#a09c93", light: false },
  sand: { label: "Sand", top: "#efe3c8", low: "#dccba6", ink: "#2a2414", soft: "#6a5f45", light: true },
  cream: { label: "Cream", top: "#f8f6f1", low: "#ece7dc", ink: "#1e2a44", soft: "#5d6880", light: true },
  blush: { label: "Blush", top: "#f6dfe0", low: "#e9c3c8", ink: "#3a1e26", soft: "#7a5560", light: true },
  mint: { label: "Mint", top: "#dff0e6", low: "#bfdccb", ink: "#17302a", soft: "#4d6a5f", light: true },
  sky: { label: "Sky", top: "#dbe9f8", low: "#b7d0ee", ink: "#16263e", soft: "#4c5f7c", light: true },
  ocean: { label: "Ocean", top: "#0d2f4f", low: "#1f5d8a", ink: "#f1f6fb", soft: "#b4cde3", light: false },
  olive: { label: "Olive", top: "#2c3015", low: "#565c2a", ink: "#f6f5ea", soft: "#cdcfae", light: false },
  slate: { label: "Slate", top: "#27303a", low: "#465463", ink: "#f2f5f8", soft: "#b9c5d1", light: false },
  cocoa: { label: "Cocoa", top: "#33211a", low: "#5e4034", ink: "#f9f2ec", soft: "#d8c2b4", light: false },
  lavender: { label: "Lavender", top: "#e9e2f6", low: "#cfc2ea", ink: "#261d3a", soft: "#5b5075", light: true },
  peach: { label: "Peach", top: "#fbe6d6", low: "#f2c9ae", ink: "#3a2216", soft: "#7a5a48", light: true },
};
/* null: the accent is the text colour itself. */
export const WIDGET_ACCENTS: Readonly<Record<string, Readonly<{ label: string; dark: Hex; light: Hex }> | null>> = {
  gold: { label: "Gold", dark: "#f1d27a", light: "#8c6216" },
  rose: { label: "Rose", dark: "#f3b6bd", light: "#9c454d" },
  blue: { label: "Blue", dark: "#a9c8f5", light: "#2a4a8b" },
  green: { label: "Green", dark: "#a8e0c4", light: "#34705f" },
  plain: null,
};
