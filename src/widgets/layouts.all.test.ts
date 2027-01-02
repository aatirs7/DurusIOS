import { readFileSync } from "node:fs";
import { join } from "node:path";

import { placeholder, timeline } from "@/prayer/timeline";
import { asrFor, methodFor, type Place } from "@/prayer/times";
import { WIDGET_SKIES } from "@/theme/tokens";

import { hadithTimeline } from "./hadith";
import { dailyAyahLayout, dailyHadithLayout, memorizationMapLayout, prayerSkyLayout, prayerTimesLayout } from "./layouts";
import { ayahTimeline, mapTimeline } from "./quran";
import { FALLBACK_MARKS, withFallbackColours } from "./splice";
import { CUSTOM, hadithDress, styled, type WidgetStyle } from "./style";

/*
  Every widget layout, as the string the widget extension is handed, run for
  every family with no props (iOS asking for a placeholder), with the "no
  place yet" props, and with real timelines. A layout must never throw (a
  throw draws nothing: a black square on the phone) and must only use views
  and modifiers that build 20's widget extension has drawn on a phone.

  This cannot see what SwiftUI does with the tree. The one thing known to
  blank a widget there, fixedSize on a timer Text, is simply not offered
  here, so a layout that reaches for it fails.
*/

type Node = { type: string; props: Record<string, unknown> };
type Mod = { $mod: string; args: unknown[] };
type Layout = (p: unknown, env: Record<string, unknown>) => Node;

/* Seen drawn by build 20 on the owner's phone (14 to 17 Dec). */
const VIEWS = ["VStack", "HStack", "ZStack", "Text", "Image", "Spacer", "Rectangle", "Circle", "Button"];
const MODIFIERS = ["font", "foregroundStyle", "padding", "frame", "opacity", "monospacedDigit", "lineLimit", "multilineTextAlignment", "buttonStyle", "accessibilityLabel", "widgetURL"];
const FAMILIES = ["systemSmall", "systemMedium", "systemLarge", "accessoryCircular", "accessoryRectangular", "accessoryInline"];

function runtime(source: string): Layout {
  const jsx = (type: unknown, config: Record<string, unknown>): Node => {
    if (typeof type === "function") return type(config);
    return { type: type as string, props: config };
  };
  const scope: Record<string, unknown> = { _jsx: jsx, _jsxs: jsx, _Fragment: "react.fragment" };
  for (const v of VIEWS) scope[v] = v;
  scope.Button = ({ onPress, ...rest }: Record<string, unknown>) => ({ type: "Button", props: { ...rest, onButtonPress: onPress } });
  for (const m of MODIFIERS) scope[m] = (...args: unknown[]): Mod => ({ $mod: m, args });
  const names = Object.keys(scope);
  return new Function(...names, `return (${source});`)(...names.map((n) => scope[n])) as Layout;
}

function walk(node: unknown, visit: (n: Node) => void): void {
  if (Array.isArray(node)) return node.forEach((c) => walk(c, visit));
  if (!node || typeof node !== "object" || !("type" in node)) return;
  visit(node as Node);
  walk((node as Node).props.children, visit);
}
const texts = (tree: Node): string[] => {
  const out: string[] = [];
  walk(tree, (n) => {
    if (n.type === "Text" && typeof n.props.children === "string") out.push(n.props.children);
  });
  return out;
};
const mods = (n: Node) => (n.props.modifiers as Mod[] | undefined) ?? [];

const SOURCES = {
  times: prayerTimesLayout as unknown as string,
  sky: prayerSkyLayout as unknown as string,
  hadith: dailyHadithLayout as unknown as string,
  ayah: dailyAyahLayout as unknown as string,
  map: memorizationMapLayout as unknown as string,
};
const NAMES = Object.keys(SOURCES) as (keyof typeof SOURCES)[];

const toronto: Place = { name: "Toronto", country: "CA", lat: 43.65, lng: -79.38 };
const makkah: Place = { name: "Makkah", country: "SA", lat: 21.42, lng: 39.83 };
/* Through one day: night, before and after sunrise, each prayer's hour, late evening. */
const NOWS = [1, 5, 7, 9, 12, 14, 16, 18, 20, 23].map((h) => new Date(2026, 11, 17, h, 30).getTime());
const MARKS = [
  [0, 0, 0, 0, 0],
  [1, 0.5, 0, 1, 0.5],
  [1, 1, 1, 1, 1],
];

const DESIGNS: [string | null, WidgetStyle | null][] = [
  ["lapis", null],
  [CUSTOM, { paint: "sand", accent: "rose", blend: "slant", motif: "stars", hideDots: true, hidePlace: true, arabic: true }],
  [CUSTOM, { paint: "plum", accent: "plain", blend: "solid", motif: "crescent" }],
  [null, { motif: "sun", blend: "fade", hideDots: true }],
  [null, { lockTop: "both", lockArabic: true, lockNoCount: true, lockCircle: "count", lockInline: "hijri", hideList: true, hijri: true, font: "serif", big: true, motif: "hour", strong: true }],
  [CUSTOM, { paint: "ocean", lockTop: "none", lockCircle: "symbol", lockInline: "city", hideNext: true, hideIcon: true, hideCount: true, hideSub: true, hideTitle: true, hideSource: true, hideEnglish: true }],
];

let ayahs: { date: Date; props: object }[] = [];
beforeAll(async () => {
  ayahs = await ayahTimeline(NOWS[0]);
});
const MAPS = [0, 0.05, 0.5, 1].map((v) => ({ cells: Array.from({ length: 114 }, (_, i) => (i % 3 ? v : 0)), surahs: v === 1 ? 76 : 0, ayahs: Math.round(v * 4000) }));

function realProps(name: keyof typeof SOURCES): { at: number; props: unknown }[] {
  if (name === "ayah") return [...ayahs, ...ayahs.map((e) => ({ ...e, props: { ...e.props, en: "Short, and it fits.", by: "A translation" } }))].flatMap((e, i) => [{ at: e.date.getTime(), props: { ...e.props, ...hadithDress(...DESIGNS[i % DESIGNS.length]) } }]);
  if (name === "map") return DESIGNS.flatMap(([look, style]) => [...MAPS, ...mapTimeline(NOWS[0]).map((e) => e.props)].map((p) => ({ at: NOWS[0], props: { ...p, ...hadithDress(look, style) } })));
  if (name === "hadith") {
    const bare = hadithTimeline(NOWS[0]).map((e) => ({ at: e.date.getTime(), props: e.props as unknown }));
    /* And as the app sends it: dressed in each design made in the widget studio. */
    return [...bare, ...DESIGNS.flatMap(([look, style]) => bare.slice(0, 6).map((e) => ({ at: e.at, props: { ...(e.props as object), ...hadithDress(look, style) } })))];
  }
  const out: { at: number; props: unknown }[] = [];
  for (const place of [toronto, makkah]) {
    for (const now of NOWS) {
      for (const e of timeline(place, methodFor(place.country), asrFor(place.country), now).slice(0, 12)) {
        if (name === "sky") out.push({ at: e.date.getTime(), props: e.props });
        /* Each design made in the widget studio, on a few entries of every hour. */
        if (out.length % 5 === 0) for (const [look, style] of DESIGNS) out.push({ at: e.date.getTime(), props: { ...styled(e.props, look, style), day: "2026-12-17", marks: MARKS[1], taps: [0, 0, 0, 0, 0] } });
        else for (const marks of MARKS) out.push({ at: e.date.getTime(), props: { ...e.props, day: "2026-12-17", marks, taps: [0, 0, 0, 0, 0] } });
      }
    }
  }
  return out;
}

/* What crosses to Swift: plain data only, as JSON would carry it. */
const plain = (v: unknown) => JSON.parse(JSON.stringify(v));

describe.each(NAMES)("%s layout, as the string the widget extension runs", (name) => {
  const source = withFallbackColours(SOURCES[name]);
  const layout = runtime(source);
  const check = (tree: Node) => {
    expect(tree && typeof tree === "object" && typeof tree.type === "string").toBe(true);
    walk(tree, (n) => {
      expect(VIEWS).toContain(n.type);
      for (const m of mods(n)) expect(MODIFIERS).toContain(m.$mod);
    });
  };

  it("is a string with no backslash, no colour written in it, and nothing left to fill in", () => {
    expect(typeof SOURCES[name]).toBe("string");
    expect(SOURCES[name]).not.toContain("\\");
    expect(SOURCES[name]).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(SOURCES[name]).not.toContain("fixedSize");
    for (const mark of FALLBACK_MARKS) expect(source).not.toContain(mark);
  });

  it.each(FAMILIES)("%s: draws a card, not nothing, when there are no props at all", (family) => {
    for (const p of [{}, undefined, null]) {
      const tree = layout(p, { widgetFamily: family, date: new Date(NOWS[0]) });
      check(tree);
      expect(texts(tree).join(" ")).toContain("Open Durus");
    }
  });

  it.each(FAMILIES)("%s: draws real entries without falling back", (family) => {
    const entries = realProps(name);
    expect(entries.length).toBeGreaterThan(20);
    for (const e of entries) {
      const tree = layout(plain(e.props), { widgetFamily: family, date: new Date(e.at) });
      check(tree);
      expect(texts(tree).join(" ")).not.toContain("Open Durus");
    }
  });

  if (name === "times" || name === "sky") {
    it.each(FAMILIES)("%s: asks for a place when none is set", (family) => {
      const tree = layout(plain(placeholder(NOWS[0])), { widgetFamily: family, date: new Date(NOWS[0]) });
      check(tree);
      expect(texts(tree).join(" ")).toMatch(/prayer times/);
    });

    it.each(FAMILIES)("%s: a fault inside the layout still draws the card", (family) => {
      const [first] = realProps(name);
      /* No names, no times: the drawing code throws part way through. */
      const broken = { ...(plain(first.props) as Record<string, unknown>), names: undefined, times: undefined, arabic: undefined, place: undefined };
      const tree = layout(broken, { widgetFamily: family, date: new Date(first.at) });
      check(tree);
      expect(texts(tree).join(" ")).toContain("Open Durus");
    });
  }
});

describe("layouts.tsx itself", () => {
  it("has no backslash: the build drops them from a widget function, so one must never be written", () => {
    expect(readFileSync(join(__dirname, "layouts.tsx"), "utf8")).not.toContain("\\");
  });
});

describe("the fallback card", () => {
  it("wears the night sky from tokens.ts on the home screen, and plain text on the Lock Screen", () => {
    const layout = runtime(withFallbackColours(SOURCES.times));
    const home = JSON.stringify(layout({}, { widgetFamily: "systemSmall" }));
    expect(home).toContain(WIDGET_SKIES[5].top);
    expect(home).toContain(WIDGET_SKIES[5].ink);
    for (const family of ["accessoryCircular", "accessoryRectangular", "accessoryInline"]) {
      let shapes = 0;
      walk(layout({}, { widgetFamily: family }), (n) => {
        if (n.type === "Rectangle") shapes++;
      });
      expect(shapes).toBe(0);
    }
  });
});

describe("prayer times, home screen sizes", () => {
  const layout = runtime(withFallbackColours(SOURCES.times));
  const entries = realProps("times");

  it.each(["systemSmall", "systemMedium", "systemLarge"])("%s: the countdown is held by a frame of a real width, on a gradient", (family) => {
    /* As the widget is out of the box: a design from the studio may take the countdown off. */
    for (const e of entries.filter((x) => !(x.props as { fx?: unknown }).fx)) {
      const tree = layout(plain(e.props), { widgetFamily: family, date: new Date(e.at) });
      const timers: Node[] = [];
      let gradients = 0;
      walk(tree, (n) => {
        if (n.type === "Text" && n.props.timerInterval) timers.push(n);
        if (n.type === "Rectangle" && JSON.stringify(mods(n)).includes("linearGradient")) gradients++;
      });
      expect(gradients).toBe(1);
      expect(timers.length).toBe(1);
      const frame = mods(timers[0]).find((m) => m.$mod === "frame")?.args[0] as { width?: number };
      expect([44, 54, 70, 80]).toContain(frame.width);
      const range = timers[0].props.timerInterval as { lower: Date; upper: Date };
      expect(range.lower.getTime()).toBeLessThanOrEqual(range.upper.getTime());
    }
  });

  it("the frame is as wide as the countdown at the start of the entry", () => {
    const [first] = entries;
    const p = plain(first.props) as { nextAt: number; current: number; marks: number[] };
    const widthAt = (msBefore: number) => {
      let w = 0;
      /* All marked, so the countdown runs to the next prayer. */
      walk(layout({ ...p, current: -1 }, { widgetFamily: "systemSmall", date: new Date(p.nextAt - msBefore) }), (n) => {
        if (n.type === "Text" && n.props.timerInterval) w = (mods(n).find((m) => m.$mod === "frame")?.args[0] as { width: number }).width;
      });
      return w;
    };
    expect(widthAt(11 * 3600_000)).toBe(80);
    expect(widthAt(2 * 3600_000)).toBe(70);
    expect(widthAt(30 * 60_000)).toBe(54);
    expect(widthAt(5 * 60_000)).toBe(44);
  });
});

describe("the round Lock Screen widget", () => {
  it("shows the time without AM or PM, digits whole", () => {
    const layout = runtime(withFallbackColours(SOURCES.times));
    for (const e of realProps("times").filter((x) => !(x.props as { fx?: unknown }).fx)) {
      const t = texts(layout(plain(e.props), { widgetFamily: "accessoryCircular", date: new Date(e.at) }));
      expect(t.length).toBe(2);
      expect(t[1]).toMatch(/^[0-9]{1,2}:[0-9]{2}$/);
    }
  });
});

describe("the daily hadith on the Lock Screen", () => {
  const layout = runtime(SOURCES.hadith);

  it("shows the saying, then its source, and opens the app", () => {
    const tree = layout({ text: "Do not become angry.", source: "Bukhari 6116" }, { widgetFamily: "accessoryRectangular" });
    expect(tree.type).toBe("VStack");
    expect(tree.props.alignment).toBe("leading");
    expect(texts(tree)).toEqual(["Do not become angry.", "Bukhari 6116"]);
    expect(JSON.stringify(mods(tree))).toContain("durus://");
  });

  it("sets a long saying smaller than a short one, and never more than four lines", () => {
    const sizeOf = (text: string) => {
      const first = (layout({ text, source: "Muslim 1" }, { widgetFamily: "accessoryRectangular" }).props.children as Node[])[0];
      expect(mods(first).find((m) => m.$mod === "lineLimit")?.args[0]).toBe(4);
      return (mods(first).find((m) => m.$mod === "font")?.args[0] as { size: number }).size;
    };
    expect(sizeOf("x".repeat(20))).toBeGreaterThan(sizeOf("x".repeat(94)));
    for (const e of hadithTimeline(NOWS[0])) expect(sizeOf(e.props.text)).toBeGreaterThanOrEqual(11);
  });

  it("with nothing stored yet, asks for the app to be opened", () => {
    expect(texts(layout({}, { widgetFamily: "accessoryRectangular" }))).toEqual(["Open Durus for today's hadith"]);
  });
});

describe("the ayah of the day", () => {
  const layout = runtime(withFallbackColours(SOURCES.ayah));
  it.each(["systemSmall", "systemMedium", "systemLarge"])("%s: the Arabic is whole or not there, and the ayah is always named", (family) => {
    let whole = 0;
    for (const e of ayahs) {
      const p = e.props as { ar: string; name: string };
      const all = texts(layout(plain(p), { widgetFamily: family }));
      expect(all.some((t) => t.includes(p.name))).toBe(true);
      if (all.includes(p.ar)) whole++;
      else expect(all.join("")).not.toMatch(/[\u0600-\u06FF]/);
    }
    expect(whole).toBeGreaterThan(family === "systemSmall" ? 3 : 10);
    expect(ayahs).toHaveLength(30);
  });
});

it("the map draws a light for each surah", () => {
  const layout = runtime(withFallbackColours(SOURCES.map));
  for (const family of ["systemSmall", "systemMedium", "systemLarge"]) {
    let lights = 0;
    walk(layout(plain(MAPS[2]), { widgetFamily: family }), (n) => void (n.type === "Circle" && lights++));
    expect(lights).toBe(114);
  }
});
