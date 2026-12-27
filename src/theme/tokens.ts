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
export const PRIVATE_KEYS = ["princess", "moonlit", "andalus", "rose", "cherry", "winter", "mughal", "dubai", "desert", "jade", "tulips", "jasmine", "lanterns", "chicago"] as const;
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

/* Bhopal lake (its key stays `mughal`): golden hour over the Upper Lake. Honey paper, a deep lake teal for the ink, the mosque's rose for the accent. */
const mughal: Palette = {
  paper: "#f8e9d6",
  surface: "#fdf8f0",
  surfaceSunk: "#eed7bd",
  track: "#f9eedf",
  ink: "#0f333d",
  inkSoft: "#345057",
  inkFaint: "#84949a",
  rule: "#e6cfb4",
  lapis: "#982b4a",
  lapisWash: "#f8e2dd",
  verdigris: "#1c5a54",
  clay: "#98392b",
  saffron: "#805211",
};

/* Dubai creek: golden hour over the creek. Warm apricot paper, a deep dusk plum for the ink, the creek's teal for the accent. */
const dubai: Palette = {
  paper: "#f6e5d6",
  surface: "#fdf8f2",
  surfaceSunk: "#eed8c7",
  track: "#f8ebe0",
  ink: "#2a2246",
  inkSoft: "#5c5276",
  inkFaint: "#9a8ea8",
  rule: "#e5cfc0",
  lapis: "#1d5f6e",
  lapisWash: "#e0eef0",
  verdigris: "#2b6a5d",
  clay: "#a2463c",
  saffron: "#8f641c",
};

/* Desert night: indigo and violet night, moonlit ink, the tent lamp's amber for accents. */
const desert: Palette = {
  paper: "#13143a",
  surface: "#1d1f4a",
  surfaceSunk: "#252858",
  track: "#2d3064",
  ink: "#efedf8",
  inkSoft: "#b6b4d8",
  inkFaint: "#7c7ca6",
  rule: "#30336a",
  lapis: "#f2c27a",
  lapisWash: "#2b2b5c",
  verdigris: "#83c6b4",
  clay: "#e4959e",
  saffron: "#f2c27a",
};

/* Jade mountains: celadon paper, deep ink green, a jade accent and a touch of vermilion. */
const jade: Palette = {
  paper: "#e6eee8",
  surface: "#f8fbf7",
  surfaceSunk: "#d7e3dc",
  track: "#ecf2ed",
  ink: "#16302c",
  inkSoft: "#46625c",
  inkFaint: "#869b95",
  rule: "#c9d9d0",
  lapis: "#2b7560",
  lapisWash: "#dfede6",
  verdigris: "#2f6b78",
  clay: "#a9443a",
  saffron: "#86672a",
};

/* Ottoman tulips: Iznik cobalt ink on a cream tile ground, tomato red and turquoise for the accents. */
const tulips: Palette = {
  paper: "#f3ece0",
  surface: "#fbf8f1",
  surfaceSunk: "#e7dece",
  track: "#ece3d2",
  ink: "#142d63",
  inkSoft: "#46598c",
  inkFaint: "#8a96b6",
  rule: "#dcd1bd",
  lapis: "#1d4f9e",
  lapisWash: "#e2eaf5",
  verdigris: "#17706f",
  clay: "#b23a2e",
  saffron: "#8f6a1f",
};

/* Damascus jasmine: honey light on cream stone, basalt brown ink, a copper accent and jasmine leaf green. */
const jasmine: Palette = {
  paper: "#f4e7cf",
  surface: "#fdf8ee",
  surfaceSunk: "#eadabd",
  track: "#f6ecd9",
  ink: "#2f2219",
  inkSoft: "#665243",
  inkFaint: "#a18b75",
  rule: "#e1cdab",
  lapis: "#9a5226",
  lapisWash: "#f6e6d3",
  verdigris: "#3b6a43",
  clay: "#a5432c",
  saffron: "#91661a",
};

/* Lantern night: a souk at night, deep indigo with brass and lamplight. */
const lanterns: Palette = {
  paper: "#111632",
  surface: "#1b2040",
  surfaceSunk: "#232a4e",
  track: "#2b3258",
  ink: "#f4ede0",
  inkSoft: "#c6bba6",
  inkFaint: "#8a8495",
  rule: "#2e345c",
  lapis: "#ebb65c",
  lapisWash: "#2b2b4c",
  verdigris: "#6cc6a4",
  clay: "#ec8a96",
  saffron: "#ebb65c",
};

/* Chicago lakefront: blue hour over the lake. Steel blue paper, cool pale ink, the last peach of the sunset for the accent. */
const chicago: Palette = {
  paper: "#10213f",
  surface: "#1a2e54",
  surfaceSunk: "#213761",
  track: "#294170",
  ink: "#eff3fb",
  inkSoft: "#b7c4e0",
  inkFaint: "#8193b8",
  rule: "#2c4170",
  lapis: "#f5ad92",
  lapisWash: "#2d3761",
  verdigris: "#7fcbc2",
  clay: "#f08f9d",
  saffron: "#f0cb8c",
};

/* The glow round an ayah the other one chose (owner, 25 Dec): blue for the giver's choices, pink for hers. No words say so. */
export const CHOSEN_GLOW = { giver: "#4f8df0", her: "#f07fb0" } as const satisfies Record<string, Hex>;

export type SceneSky = Readonly<{ top: Hex; mid: Hex; low: Hex }>;
/* The welcome's own sky (src/gift/Opening): one horizon at night and again at sunrise. */
export const GIFT_SKY = {
  night: { top: "#04061a", mid: "#0b1038", low: "#2a2260", glow: "#8a4f8f", ember: "#f0a27c", far: "#1d1c52", mid2: "#141642", near: "#0a0c2a", water: "#0d1138", shine: "#5a4d94" },
  dawn: { top: "#e6a6d0", mid: "#fbc6d3", low: "#ffe2bd", glow: "#ffcf9a", ember: "#fff3e2", far: "#dda6c4", mid2: "#b0749f", near: "#7c4a80", water: "#f3b3bd", shine: "#fff0e0" },
  light: { star: "#fdf8ea", warm: "#ffe2a6", cool: "#bcd3ff", blush: "#ffc6d8", gold: "#e9c47c", goldDeep: "#b98a45", goldPale: "#fff0c9" },
  ink: { night: "#fbf5e6", soft: "#cfc9ea", dawn: "#33244f", dawnSoft: "#5c4568" },
} as const;

/* The garden her welcome begins in (gift/art/garden): pink air, and a meadow of every color. */
export const GIFT_GARDEN = {
  skyTop: "#eeb0d3", skyMid: "#f9cadb", skyLow: "#ffe3d6", light: "#fff6e4", cloud: "#fbd3e2", ink: "#5e1440", inkSoft: "#7c2c57",
  far: "#e6bfdc", farNear: "#d9aace", haze: "#fbdce0", groundFar: "#d9d3b4", ground: "#a5c08f", groundDeep: "#4f8a5f", pathNear: "#f3cfc4", shadow: "#3d1f45",
  berry: "#c23a72", pinkDeep: "#e4669a", pink: "#f796bb", pinkPale: "#ffd0e0", white: "#fffdfd", whiteShade: "#f1dfea", cream: "#fff6e2",
  coralDeep: "#ea6a5e", coral: "#ff9a86", coralPale: "#ffd2c4", lilacDeep: "#9a72cf", lilac: "#c3a2ea", lilacPale: "#e9dbfb", butter: "#ffdc7c", butterPale: "#fff0b8", skyDeep: "#6d9fe0", sky: "#a3c8f5", skyPale: "#dcebff",
  gold: "#ffc441", goldDeep: "#e2982c", leafDeep: "#4f9a6b", leaf: "#7fc08a", leafPale: "#b6dfae", stem: "#8bb07c",
} as const;

/* The door her welcome opens with (gift/art/door): a rose wall, plum lacquer, gold inlay, and lamplight behind the lattice. */
export const GIFT_DOOR = {
  wall: "#f2a5c0", wallDeep: "#cf6f98", tileDeep: "#0a0d30", teal: "#2fa39c", tealPale: "#8fdccf", rose: "#e58fae", rosePale: "#ffd3df", jade: "#2c6f62",
  wood: "#6b2450", woodMid: "#491a45", woodDeep: "#260f32", velvet: "#170a26", velvetLit: "#3a1744",
  gold: "#e6bd6e", goldPale: "#fff0c4", goldDeep: "#9c6a33", lamp: "#ffcf7a", lampDeep: "#e0803c", ink: "#1b1038", paper: "#fff3d8", ember: "#ff9d4a",
} as const;

export const SCENE_SKY: Readonly<Record<PrivateKey, SceneSky>> = {
  princess: { top: "#c9a9d6", mid: "#f0cfdd", low: "#fbe3cf" },
  moonlit: { top: "#0c1130", mid: "#1c2452", low: "#3a3a70" },
  andalus: { top: "#9cc4e4", mid: "#e3e6e0", low: "#f3dcb4" },
  rose: { top: "#e9b99a", mid: "#f6d6c4", low: "#f8e6cf" },
  cherry: { top: "#b9d3ee", mid: "#f1dde8", low: "#fbe6ea" },
  winter: { top: "#a9bfe0", mid: "#d9e3f1", low: "#f2f1f5" },
  mughal: { top: "#9fcfd6", mid: "#fce0bf", low: "#f8c795" },
  dubai: { top: "#b4a6d2", mid: "#f1cfc6", low: "#f7d4a6" },
  desert: { top: "#070923", mid: "#191a4a", low: "#3a2f66" },
  jade: { top: "#b4cfcb", mid: "#eef2eb", low: "#e9f0e7" },
  tulips: { top: "#8fbde3", mid: "#e1eaee", low: "#f5e7cf" },
  jasmine: { top: "#eccf9c", mid: "#f7e8cb", low: "#f6e4c4" },
  lanterns: { top: "#070b24", mid: "#141640", low: "#38244e" },
  chicago: { top: "#0a1a3d", mid: "#27437f", low: "#10213f" },
};

/* The scenery's own colours, one block a scene. Named by what they paint. */
export const SCENE_ART = {
  princess: { far: "#d9b7d8", hill: "#c79bc4", near: "#b481b3", wall: "#fbeef0", shade: "#e7c9d6", roof: "#a9607f", roofDeep: "#7f456a", gold: "#e8c36a", goldDeep: "#c2913a", window: "#f9dc8c", cloud: "#fff6f4", petal: "#f3a9bf", petalDeep: "#dd7f9f", sparkle: "#fff1c2", haze: "#f7dccf", tree: "#9a6a9e", front: "#a06fa3", gem: "#b0567f" },
  moonlit: { moon: "#f7ecc4", halo: "#f0cf7e", star: "#fbf6e2", far: "#222a5c", hill: "#161d47", near: "#0c1230", leaf: "#1b2a4e", lantern: "#f6b65a", glow: "#ffd98a", cord: "#59608c", firefly: "#e6f3a0", farLit: "#2c346a", hillLit: "#242c5e", mist: "#8f96cc", frame: "#3a3354" },
  andalus: { stone: "#f2e3c6", shade: "#d9c29a", arch: "#e9d5b0", tileBlue: "#1f5a9c", tileDeep: "#12305a", tileWhite: "#fbf7ee", tileGold: "#d9a441", water: "#8ec7d8", spray: "#eaf6f8", leaf: "#3f7a5a", orange: "#e58a2e", deep: "#b3946a", roof: "#c98f6b", leafDeep: "#2d5c47", leafLight: "#6f9f6c", cypress: "#5d8272", hill: "#b4c6d6", trunk: "#8b6b4c", blossom: "#fdf4e8", blush: "#f3c79c", glow: "#fff3d6", dado: "#86a3ba" },
  rose: { wall: "#e7c7ae", wallShade: "#d3ab90", leaf: "#4f7a4c", leafDeep: "#355c3a", stem: "#49683f", rose: "#c83a5c", roseDeep: "#9c2444", roseLight: "#f09aa8", bud: "#e0607a", gold: "#f4d48a", petal: "#f2a3b0", leafLight: "#86a765", blush: "#f7cfc9", cream: "#fcecd9", wallLight: "#f4dfc8", trellis: "#9a7660" },
  cherry: { bough: "#5a3a3a", twig: "#74504c", blossom: "#fbd3e0", blossomDeep: "#f09ebc", heart: "#d9608c", leaf: "#8fb58a", hill: "#d5dcc8", far: "#d6cfe8", petal: "#fbc6d8", sun: "#fff3e2", near: "#c3d4b4", mist: "#fdf0ef", glint: "#fff4f6", shade: "#a9b79c" },
  winter: { far: "#b3c5e2", hill: "#e6edf7", near: "#f7f9fd", wall: "#ecf1f9", shade: "#b2c3de", roof: "#7f9dcb", ice: "#b7d3ee", window: "#f2d691", pine: "#6c8a9c", snow: "#fdfdff", sparkle: "#fbfdff", roofDeep: "#5f7fb3", silver: "#c9d5e8", glow: "#fff0c0", pineDeep: "#57778b", pineFar: "#a3b7ca", drift: "#cbd8ec" },
  mughal: { sun: "#ffe9b4", sunLow: "#f98f5c", sunGlow: "#ffcf86", cloud: "#fdf0dc", cloudRose: "#f5b9a4", duskRose: "#f6c3b6", hillFar: "#b9c9a6", hillFarFoot: "#e6cfa4", hill: "#8bab83", hillFoot: "#c3c394", treeFar: "#6f9874", tree: "#4a7d62", treeDeep: "#2f6352", treeLit: "#9dbb7a", house: "#f6dfc4", houseRose: "#e9b29c", houseShade: "#cfa48c", houseTop: "#c9785f", pink: "#ee9f97", pinkLit: "#f9bfae", pinkShade: "#d67d80", pinkDeep: "#ad5566", pinkLine: "#c26a72", arch: "#8a3d53", archDeep: "#5d2643", archGlow: "#ffb765", marble: "#fdf6ec", marbleWarm: "#fbe3cb", marbleShade: "#e8c4bf", marbleDeep: "#b98a97", gold: "#dc9a3a", step: "#f3cdb4", stepLit: "#fce3cc", stepShade: "#cf9385", lamp: "#ffdf8e", lampCore: "#fff5d2", lampGlow: "#ffad4d", lakeTop: "#f7c08a", lakeRose: "#e3a990", lake: "#6fb0a6", lakeMid: "#3b8c8c", lakeDeep: "#1f6672", lakeFoot: "#164f5d", ripple: "#bfe0d2", glint: "#fff1cb", sunPath: "#ffd98c", hull: "#7a3f2c", hullDeep: "#4c2524", hullLit: "#c47a48", stripe: "#f2b84b", canopy: "#c9384b", canopyLit: "#ee6d5f", canopyTrim: "#ffe0a0", cushion: "#f3dcc2", bird: "#fdf5e8", birdShade: "#b9a9ac", birdFar: "#3f6670", bark: "#6d4a42", barkLit: "#a0705a", leaf: "#4f8f5a", leafDeep: "#2f6f50", leafLit: "#8cb964", flame: "#ef4a30", flameDeep: "#c92c33", flameLit: "#ff7f4a", flamePale: "#ffe3a6", pad: "#4f9a78", padDeep: "#2c7263", padLit: "#93c68c", lotus: "#f7a6b8", lotusDeep: "#df6f93", lotusLit: "#fde0df" },
  dubai: { sun: "#fff2d4", sunGlow: "#ffd08a", cloud: "#f9d3cb", cloudLit: "#fde6c2", moon: "#fdf3dc", haze: "#f5d0bc", far: "#cdbbd3", tower: "#a796bd", towerDeep: "#8c7ca6", rim: "#f6c98e", needle: "#b2a2c8", bank: "#9a89ae", window: "#ffe2a2", waterTop: "#e8c6bd", waterMid: "#b5a6c2", water: "#72a2a8", waterDeep: "#3f7882", ripple: "#f9e2cf", glint: "#fff1cc", gold: "#f4c46c", stone: "#e6c493", stoneLight: "#f2d9ae", stoneShade: "#c9a073", stoneDeep: "#9c764f", wood: "#7a5236", woodDark: "#553624", woodLight: "#a5734b", canopy: "#c9614b", canopyLight: "#e08a6a", palm: "#5c7650", palmDeep: "#435c3c", lamp: "#ffd98c", quay: "#cfa877", quayDeep: "#ad875d", mote: "#ffe7b4", spark: "#fff4d6" },
  desert: { moon: "#f7efd2", moonEdge: "#d9d6ee", halo: "#c9cdf2", star: "#f3f2ff", milk: "#c3c0ee", rift: "#0a0b26", haze: "#5e4c8e", far: "#3d3768", farLit: "#6a5f84", farShade: "#2c2a5e", mid: "#35305f", midLit: "#857490", midShade: "#1f1e50", near: "#2f2856", nearLit: "#a08b98", nearShade: "#191a46", front: "#221d44", frontLit: "#8f7987", frontShade: "#10113a", crest: "#eadce0", ripple: "#b39fa8", tent: "#141129", stripe: "#7a6488", rope: "#5c5880", lamp: "#f2a74a", lampCore: "#ffe0a0", glint: "#e9edff", meteor: "#eef0ff" },
  jade: { sun: "#fbeedd", sunBlush: "#f1b9a2", mist: "#f3f6f1", peakFar: "#c3d3d4", peakMid: "#9db6b9", peakNear: "#6f9690", peakDeep: "#4c766c", ink: "#3f5c5a", ground: "#cddcc9", groundMid: "#9dbda1", groundDeep: "#6f9a7c", water: "#dbeae4", waterDeep: "#b2cfc6", ripple: "#f7faf5", roof: "#3f8a6c", roofLight: "#78b394", roofDeep: "#285f4d", wall: "#f1ece1", wallShade: "#d6cdbb", pillar: "#b4473a", eave: "#4a4f4c", stone: "#cbc4b4", gold: "#d2aa5a", tree: "#4f7f68", treeDeep: "#33594b", treeLight: "#82ad8e", trunk: "#5e5548", bamboo: "#6f9a6a", bambooDeep: "#4a7650", branch: "#4a3d42", twig: "#6d5a5d", blossom: "#f7cdd6", blossomDeep: "#e59aac", heart: "#c25570", stamen: "#d8a34f", petal: "#f6c3cf", raft: "#a48a62", raftDeep: "#73603f", glow: "#fff3dc", ray: "#fdf1da" },
  tulips: { tile: "#f7f2e7", cobalt: "#1f4b9a", turquoise: "#2b9e9b", turquoiseLight: "#8fcfc6", coral: "#d6463a", sun: "#fff4dc", cloud: "#f7f5ef", hazeFar: "#c3cfe2", haze: "#a9b8d2", hazeDeep: "#95a7c6", hazeLit: "#cdd8e8", water: "#86afd0", waterDeep: "#5f8fbc", waterLight: "#c9dceb", glint: "#f8faf2", marble: "#efe6d4", marbleShade: "#d3c6ad", leaf: "#4d7e48", leafDeep: "#33603a", leafLight: "#7fa664", bed: "#3e5f36", red: "#d23b2f", redDeep: "#a52a2a", crimson: "#a81c3c", crimsonDeep: "#7c1430", cream: "#f6ead0", creamShade: "#e2cca2", glow: "#fff1cf" },
  jasmine: { cream: "#f1e0bf", creamLit: "#f9ecd0", basalt: "#6b5d52", basaltLit: "#8a7a6b", shade: "#c7a47a", dusk: "#9a7a5c", deep: "#3b2a20", hall: "#7b5136", copper: "#b0683a", copperDeep: "#7f4626", leaf: "#3f6b3d", leafDeep: "#28472c", leafLight: "#73985a", stem: "#5d6a3c", blossom: "#fcf7ec", blush: "#efd8c4", heart: "#e5c06a", lemon: "#ebc643", lemonDeep: "#c8992a", water: "#86b8b2", waterDeep: "#4f8784", glint: "#fff6dc", sun: "#fff1cc", amber: "#f0b660", paving: "#ead3aa", pavingDark: "#a08a74", trunk: "#6d4f37", haze: "#f5dfb6" },
  lanterns: { star: "#f3ead0", cityFar: "#241e48", city: "#131433", window: "#f2b45c", haze: "#d98a4a", stone: "#352a44", stoneLow: "#4a3640", stoneLit: "#a87a52", stoneDark: "#211a30", cornice: "#5c4852", inner: "#3a2230", innerLit: "#d0843c", innerDeep: "#211320", street: "#1c1728", cord: "#8a7254", brass: "#dcaa58", brassDeep: "#7d5528", glassDark: "#1a1224", ruby: "#c42a46", emerald: "#1f9a6c", sapphire: "#3463cc", amber: "#e8962a", rubyLit: "#ff5a70", emeraldLit: "#54e0a2", sapphireLit: "#78a4ff", amberLit: "#ffc04a", core: "#fff1c8", glow: "#ffd486", mote: "#ffd27a" },
  chicago: { fireGold: "#ffd98a", fireRose: "#ff9fb4", fireSky: "#9fd0ff", fireViolet: "#cdb2ff", fireMint: "#a6f0d8", skyBlue: "#27437f", skyViolet: "#424a8c", skyMauve: "#5a4d8c", skyRose: "#a35f8a", skyCoral: "#e88a72", skyAmber: "#f6b981", cloud: "#4c5a98", cloudLit: "#8d86b8", farTop: "#554c85", farFoot: "#8a5f8b", midTop: "#262b58", midFoot: "#3a3767", near: "#232852", nearLit: "#33335f", black: "#0b1027", tubeDim: "#171d40", tube: "#10152f", tubeLit: "#222850", steel: "#4d5788", rim: "#d98f9b", antenna: "#e6e9f7", white: "#eceaf6", pale: "#8489b4", paleShade: "#666b9b", paleFoot: "#4f4d7e", glass: "#2a3264", glassTop: "#33427a", balcony: "#8b93bf", stone: "#3a3558", stoneLit: "#8b7280", gold: "#f5bf6e", giltDeep: "#c08a5c", haze: "#a7698f", trees: "#171b3b", window: "#ffdf9f", windowCool: "#d9e4ff", beacon: "#ff5a5c", lakeRose: "#b06f90", lakeMauve: "#5f5590", lakeBlue: "#2f4684", lake: "#1a3163", lakeDeep: "#10213f", lakeShadow: "#0f1a3c", swell: "#6f8bc4", pier: "#1a1f44", pierLit: "#39406f", wheelSpoke: "#c9cfec", wheelRose: "#ff9fae", wheelTeal: "#8fe0dc", sail: "#dfe3f5", sailShade: "#9aa3cd", rock: "#1b2748", rockLit: "#3d4a77", rockEdge: "#8f9cc8", grass: "#1c3546", grassDeep: "#13253a", grassLit: "#3f6169", seed: "#a47c86", cone: "#9d6f9c", mote: "#ffe6bb" },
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
  mughal: { key: "mughal", dark: false, colors: mughal, ground: "scene" },
  dubai: { key: "dubai", dark: false, colors: dubai, ground: "scene" },
  desert: { key: "desert", dark: true, colors: desert, ground: "scene" },
  jade: { key: "jade", dark: false, colors: jade, ground: "scene" },
  tulips: { key: "tulips", dark: false, colors: tulips, ground: "scene" },
  jasmine: { key: "jasmine", dark: false, colors: jasmine, ground: "scene" },
  lanterns: { key: "lanterns", dark: true, colors: lanterns, ground: "scene" },
  chicago: { key: "chicago", dark: true, colors: chicago, ground: "scene" },
};

export const PRIVATE_NAMES: Readonly<Record<PrivateKey, string>> = {
  princess: "Princess",
  moonlit: "Moonlit garden",
  andalus: "Andalusian courtyard",
  rose: "Rose garden",
  cherry: "Cherry blossom",
  winter: "Winter palace",
  mughal: "Bhopal lake",
  dubai: "Dubai creek",
  desert: "Desert night",
  jade: "Jade mountains",
  tulips: "Ottoman tulips",
  jasmine: "Damascus jasmine",
  lanterns: "Lantern night",
  chicago: "Chicago lakefront",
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
