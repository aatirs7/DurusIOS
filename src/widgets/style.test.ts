import { WIDGET_ACCENTS, WIDGET_LOOKS, WIDGET_PAINTS } from "@/theme/tokens";

import { byFamily, CUSTOM, chosenSky, customSky, designFor, hadithDress, styled, widgetFx } from "./style";

/* The widget designed in the app (owner, 19 Dec). */

const base = { names: ["Fajr", "Dhuhr"], arabic: ["a", "b"], looks: { lapis: WIDGET_LOOKS.lapis }, nextAt: 5 };

/* How far apart two colours are in brightness, 0 to 255. */
const bright = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
};

describe("a widget painted by hand", () => {
  it("has text and an accent that stand out on every background", () => {
    for (const p of Object.keys(WIDGET_PAINTS)) {
      for (const a of Object.keys(WIDGET_ACCENTS)) {
        const sky = customSky({ paint: p, accent: a });
        expect(Math.abs(bright(sky.ink) - bright(sky.top))).toBeGreaterThan(110);
        expect(Math.abs(bright(sky.ink) - bright(sky.low))).toBeGreaterThan(100);
        expect(Math.abs(bright(sky.glow) - bright(sky.top))).toBeGreaterThan(70);
        expect(Math.abs(bright(sky.glow) - bright(sky.low))).toBeGreaterThan(55);
      }
    }
  });

  it("falls back to lapis and gold for anything it does not know", () => {
    expect(customSky(null)).toEqual(customSky({ paint: "lapis", accent: "gold" }));
    expect(customSky({ paint: "gone", accent: "gone" })).toEqual(customSky({ paint: "lapis", accent: "gold" }));
  });
});

describe("what the widgets are sent", () => {
  it("is left exactly as it was when nothing is chosen", () => {
    expect(styled(base, null, null)).toBe(base);
    expect(styled(base, null, {})).toBe(base);
    expect(styled(base, "gone", null)).toBe(base);
  });

  it("names a ready made look, and carries hand picked colours as the custom look", () => {
    expect(styled(base, "lapis", null)).toEqual({ ...base, pick: "lapis" });
    const own = styled(base, CUSTOM, { paint: "sand", accent: "rose" }) as typeof base & { pick: string; looks: Record<string, unknown> };
    expect(own.pick).toBe(CUSTOM);
    expect(own.looks.custom).toEqual(customSky({ paint: "sand", accent: "rose" }));
    expect(own.looks.lapis).toBe(WIDGET_LOOKS.lapis);
  });

  it("carries the effects, and Arabic names as a flag that leaves the names alone", () => {
    const out = styled(base, null, { blend: "slant", motif: "stars", hideDots: true, arabic: true }) as typeof base & { fx: unknown };
    expect(out.fx).toMatchObject({ blend: "slant", motif: "sparkles", noDots: true, noPlace: false, ar: true });
    /* The Lock Screen lines, the Live Activity and VoiceOver read `names`. */
    expect(out.names).toEqual(["Fajr", "Dhuhr"]);
    expect(styled(base, null, { arabic: true })).toMatchObject({ fx: { ar: true } });
    expect(widgetFx({ blend: "fade", motif: "none" })).toBeNull();
    /* Anything unknown is the plain widget, not a broken one. */
    expect(widgetFx({ blend: "swirl" as never, motif: "comet" as never })).toBeNull();
  });

  it("dresses the daily hadith in Paper unless a look is chosen", () => {
    expect(chosenSky(null, null)).toBeNull();
    const plain = hadithDress(null, null) as { sky: unknown; pick?: string; looks: Record<string, unknown> };
    expect(plain.sky).toEqual({ ...WIDGET_LOOKS.paper });
    expect(plain.pick).toBeUndefined();
    const own = hadithDress(CUSTOM, { paint: "wine", motif: "crescent" }) as { pick?: string; looks: Record<string, unknown>; fx: unknown };
    expect(own.pick).toBe(CUSTOM);
    expect(own.looks.custom).toEqual(customSky({ paint: "wine" }));
    expect(own.fx).toMatchObject({ blend: "fade", motif: "moon.fill" });
  });
});

describe("a design for each kind of widget", () => {
  it("wears its own, or the shared one when it has none", () => {
    const designs = { small: { look: "rose", style: { blend: "solid" as const } } };
    expect(designFor("small", designs, "lapis", null)).toEqual({ look: "rose", style: { blend: "solid" } });
    expect(designFor("wide", designs, "lapis", { motif: "sun" })).toEqual({ look: "lapis", style: { motif: "sun" } });
    expect(designFor("sky", null, "gone", null)).toEqual({ look: null, style: null });
  });

  it("is sent by the size the widget is drawn at", () => {
    expect(byFamily("times", null)).toBeNull();
    expect(byFamily("times", { sky: { look: "rose", style: null } })).toBeNull();
    const by = byFamily("times", { small: { look: "rose", style: null }, wide: { look: null, style: { motif: "stars" } } }) as Record<string, { sky?: unknown; fx: Record<string, unknown> }>;
    expect(Object.keys(by).sort()).toEqual(["systemLarge", "systemMedium", "systemSmall"]);
    expect(by.systemSmall.sky).toEqual({ ...WIDGET_LOOKS.rose });
    /* No colours of its own means the sky of the hour, not the shared look. */
    expect(by.systemMedium.sky).toBeUndefined();
    expect(by.systemMedium.fx).toMatchObject({ motif: "sparkles" });
    expect(Object.keys(byFamily("sky", { sky: { look: "ink", style: null } }) ?? {}).sort()).toEqual(["systemMedium", "systemSmall"]);
  });

  it("puts the city on the Lock Screen card when asked, in the shared design", () => {
    expect(widgetFx({ lockTop: "city" })).toMatchObject({ lockTop: "city" });
    expect(widgetFx({ lockTop: "hijri" })).toBeNull();
    expect(widgetFx({ lockCircle: "count", lockInline: "city", lockArabic: true })).toMatchObject({ lockCircle: "count", lockInline: "city", lockAr: true });
    expect(widgetFx({ lockCircle: "time", lockInline: "time" })).toBeNull();
  });
  it("centers the small widget unless the left edge is chosen", () => {
    expect(widgetFx({ left: false })).toBeNull();
    expect(widgetFx({ left: true })).toMatchObject({ left: true });
  });
});
