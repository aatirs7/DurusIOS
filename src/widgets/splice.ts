import { WIDGET_SKIES } from "@/theme/tokens";

/*
  The widget layouts are strings run inside the widget extension, with no
  way to reach tokens.ts. Their fallback card (drawn when an entry has no
  props, or a layout throws) still needs colours, so the layouts carry the
  marks below and the colours are put in here, just before the string is
  handed to the extension (sync.ts). No colour is written in a layout.
*/
const FALLBACK = WIDGET_SKIES[5];

export const FALLBACK_MARKS = ["@sky.top@", "@sky.low@", "@sky.ink@", "@sky.soft@", "@sky.glow@"] as const;

export function withFallbackColours(layout: string): string {
  /* Only the built string carries the marks; anything else goes through untouched. */
  if (typeof layout !== "string") return layout;
  return layout
    .split("@sky.top@")
    .join(FALLBACK.top)
    .split("@sky.low@")
    .join(FALLBACK.low)
    .split("@sky.ink@")
    .join(FALLBACK.ink)
    .split("@sky.soft@")
    .join(FALLBACK.soft)
    .split("@sky.glow@")
    .join(FALLBACK.glow);
}
