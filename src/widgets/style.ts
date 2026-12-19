import { WIDGET_ACCENTS, WIDGET_LOOKS, WIDGET_PAINTS, type WidgetSky } from "@/theme/tokens";

/*
  A widget designed in the app (owner, 19 Dec: "a build our own widget place
  ... colors, effects, stuff they can put"). Everything here reaches the
  widgets as plain props, and the layouts are sent to the widget extension
  at each launch, so all of it ships in an update and works on build 20.

  Kept in the prayer store as an optional field. Every part is optional and
  anything unknown falls back to the plain widget, so an older or newer
  update reading it can never be broken by it.
*/
export type WidgetStyle = {
  /* Own colours: keys of WIDGET_PAINTS and WIDGET_ACCENTS. Used when the look chosen is "custom". */
  paint?: string;
  accent?: string;
  /* How the background is laid: top to bottom, corner to corner, or one flat colour. */
  blend?: "fade" | "slant" | "solid";
  /* A large faint mark behind the text. */
  motif?: "none" | "crescent" | "stars" | "sun";
  hideDots?: boolean;
  hidePlace?: boolean;
  /* The prayers' names in Arabic. */
  arabic?: boolean;
  /* The Lock Screen card's first line: the Hijri date (as it was) or the city. Read from the shared design only. */
  lockTop?: "hijri" | "city";
};

export const CUSTOM = "custom";

export const BLENDS: { value: NonNullable<WidgetStyle["blend"]>; label: string }[] = [
  { value: "fade", label: "Fade" },
  { value: "slant", label: "Slant" },
  { value: "solid", label: "Solid" },
];

/* The SF Symbol each motif is drawn with on the widget. */
export const MOTIFS: { value: NonNullable<WidgetStyle["motif"]>; label: string; symbol: string }[] = [
  { value: "none", label: "None", symbol: "" },
  { value: "crescent", label: "Crescent", symbol: "moon.fill" },
  { value: "stars", label: "Stars", symbol: "sparkles" },
  { value: "sun", label: "Sun", symbol: "sun.max.fill" },
];

/* The colours of a widget painted by hand: the background's own text colours, and the accent that reads on it. */
export function customSky(style: WidgetStyle | null | undefined): WidgetSky {
  const paint = WIDGET_PAINTS[style?.paint ?? ""] ?? WIDGET_PAINTS.lapis;
  const accent = WIDGET_ACCENTS[style?.accent ?? ""] ?? WIDGET_ACCENTS.gold;
  const glow = accent ? (paint.light ? accent.light : accent.dark) : paint.ink;
  return { top: paint.top, low: paint.low, ink: paint.ink, soft: paint.soft, glow };
}

/* What the layouts are told about the effects. Plain values only. */
export type WidgetFx = { blend: string; motif: string; noDots: boolean; noPlace: boolean; ar: boolean; lockCity: boolean };

export function widgetFx(style: WidgetStyle | null | undefined): WidgetFx | null {
  if (!style) return null;
  const blend = BLENDS.some((b) => b.value === style.blend) ? (style.blend as string) : "fade";
  const motif = MOTIFS.find((m) => m.value === style.motif)?.symbol ?? "";
  /* Arabic names are a flag, not a swap of `names`: the Lock Screen lines, the Live Activity and VoiceOver keep the English ones. */
  const fx = { blend, motif, noDots: style.hideDots === true, noPlace: style.hidePlace === true, ar: style.arabic === true, lockCity: style.lockTop === "city" };
  return fx.blend === "fade" && !fx.motif && !fx.noDots && !fx.noPlace && !fx.ar && !fx.lockCity ? null : fx;
}

/* The colours a widget wears for a choice made in the app, or null for the sky of the hour. */
export function chosenSky(look: string | null | undefined, style: WidgetStyle | null | undefined): WidgetSky | null {
  if (look === CUSTOM) return customSky(style);
  return (look && WIDGET_LOOKS[look]) || null;
}

/*
  A design for each kind of widget (owner, 19 Dec: "can I only pick one
  color across all my widgets? Can't you change it per widget"). The App
  Store build cannot tell two widgets of the same kind apart (that needs
  Edit Widget, in the next build), but each kind and size can have its own:
  the small prayer times, the wide and large ones, the Prayer sky, and the
  daily hadith. A kind with no design of its own wears the shared one.
*/
export type Slot = "small" | "wide" | "sky" | "hadith";
export type Design = { look: string | null; style: WidgetStyle | null };
export type Designs = Partial<Record<Slot, Design>>;

export const SLOTS: { value: Slot; label: string; name: string }[] = [
  { value: "wide", label: "Wide", name: "Prayer times, wide and large" },
  { value: "small", label: "Small", name: "Prayer times, small" },
  { value: "sky", label: "Sky", name: "Prayer sky" },
  { value: "hadith", label: "Hadith", name: "Daily hadith" },
];

const knownLook = (k: unknown): string | null => (typeof k === "string" && (k === CUSTOM || WIDGET_LOOKS[k]) ? k : null);

/* The design a kind of widget wears: its own, or the shared one. */
export function designFor(slot: Slot, designs: Designs | null | undefined, look: string | null | undefined, style: WidgetStyle | null | undefined): Design {
  const own = designs ? designs[slot] : null;
  if (own && typeof own === "object") return { look: knownLook(own.look), style: own.style ?? null };
  return { look: knownLook(look), style: style ?? null };
}

/* A kind's own design as the layouts read it: its colours (none means the sky of the hour) and its effects. */
function ownDress(d: Design): { sky?: Record<string, string>; fx: Record<string, unknown> } {
  const sky = chosenSky(d.look, d.style);
  const fx = widgetFx(d.style) ?? {};
  return sky ? { sky: { top: sky.top, low: sky.low, ink: sky.ink, soft: sky.soft, glow: sky.glow }, fx } : { fx };
}

/* The designs of one widget, by the size the widget extension draws (its `widgetFamily`), or null when none has its own. */
export function byFamily(kind: "times" | "sky", designs: Designs | null | undefined): Record<string, unknown> | null {
  if (!designs) return null;
  const out: Record<string, unknown> = {};
  const put = (slot: Slot, families: string[]) => {
    const d = designs[slot];
    if (!d || typeof d !== "object") return;
    const dress = ownDress({ look: knownLook(d.look), style: d.style ?? null });
    for (const f of families) out[f] = dress;
  };
  if (kind === "times") {
    put("small", ["systemSmall"]);
    put("wide", ["systemMedium", "systemLarge"]);
  } else put("sky", ["systemSmall", "systemMedium"]);
  return Object.keys(out).length ? out : null;
}

/* What the daily hadith's Home Screen card wears: Paper unless a look is chosen in the app (it has no sky of the hour). */
export function hadithDress(look: string | null | undefined, style: WidgetStyle | null | undefined): Record<string, unknown> {
  const plain = (s: WidgetSky) => ({ top: s.top, low: s.low, ink: s.ink, soft: s.soft, glow: s.glow });
  const looks: Record<string, unknown> = {};
  for (const k of Object.keys(WIDGET_LOOKS)) looks[k] = plain(WIDGET_LOOKS[k]);
  const sky = chosenSky(look, style);
  if (sky && look === CUSTOM) looks[CUSTOM] = plain(sky);
  const fx = widgetFx(style);
  const out: Record<string, unknown> = { sky: plain(WIDGET_LOOKS.paper), looks };
  if (sky && look) out.pick = look;
  if (fx) out.fx = { blend: fx.blend, motif: fx.motif };
  return out;
}

/*
  What is added to every entry's props for the choices made in the app:
  `pick` names the look, `looks.custom` carries hand-picked colours, and
  `fx` the effects.
*/
export function styled<P extends { looks?: Record<string, unknown> }>(props: P, look: string | null | undefined, style: WidgetStyle | null | undefined): P {
  const sky = chosenSky(look, style);
  const fx = widgetFx(style);
  if (!sky && !fx) return props;
  const out: Record<string, unknown> = { ...props };
  if (sky && look) {
    out.pick = look;
    if (look === CUSTOM) out.looks = { ...(props.looks ?? {}), [CUSTOM]: { top: sky.top, low: sky.low, ink: sky.ink, soft: sky.soft, glow: sky.glow } };
  }
  if (fx) out.fx = fx;
  return out as P;
}
