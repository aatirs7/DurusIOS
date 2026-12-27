import { prayerTimesLayout, type PrayerProps } from "./layouts";

/*
  The prayer widget's tappable dots, run the way the widget extension runs
  them (expo-widgets 55, bundle/index.ts): the layout is a string, evaluated
  with the SwiftUI components and modifiers as globals; a tap renders the
  layout again and calls the onPress of the Button whose target matches,
  and what it returns is merged into the entry's props.

  Only the names given below exist here, so a layout that reaches for
  anything the widget runtime does not have fails this test instead of
  blanking the widget on a phone.
*/

type Node = { type: string; key: string | null; props: Record<string, unknown> };
type Mod = { $mod: string; args: unknown[] };

const VIEWS = ["VStack", "HStack", "ZStack", "Text", "Image", "Spacer", "Rectangle", "Circle", "ProgressView"];
const MODIFIERS = [
  "font",
  "foregroundStyle",
  "padding",
  "frame",
  "opacity",
  "monospacedDigit",
  "lineLimit",
  "tint",
  "multilineTextAlignment",
  "buttonStyle",
  "accessibilityLabel",
  "widgetURL",
];

function runtime() {
  const jsx = (type: unknown, config: Record<string, unknown>, key?: string): Node => {
    if (typeof type === "function") return type(config);
    return { type: type as string, key: key ?? null, props: config };
  };
  const scope: Record<string, unknown> = { _jsx: jsx, _jsxs: jsx, _Fragment: "react.fragment" };
  for (const v of VIEWS) scope[v] = v;
  /* @expo/ui's Button hands onPress to the native view as onButtonPress. */
  scope.Button = ({ onPress, ...rest }: Record<string, unknown>) => ({ type: "Button", key: null, props: { ...rest, onButtonPress: onPress } });
  for (const m of MODIFIERS) scope[m] = (...args: unknown[]): Mod => ({ $mod: m, args });
  const names = Object.keys(scope);
  /* The layout is a string, as in the widget extension. */
  const make = new Function(...names, `return (${prayerTimesLayout as unknown as string});`);
  return make(...names.map((n) => scope[n])) as (p: PrayerProps, env: { widgetFamily: string }) => Node;
}

function walk(node: unknown, visit: (n: Node) => void): void {
  if (Array.isArray(node)) return node.forEach((c) => walk(c, visit));
  if (!node || typeof node !== "object" || !("type" in node)) return;
  visit(node as Node);
  walk((node as Node).props.children, visit);
}

function buttons(tree: Node): Node[] {
  const out: Node[] = [];
  walk(tree, (n) => {
    if (n.type === "Button") out.push(n);
  });
  return out;
}

const mods = (n: Node) => (n.props.modifiers as Mod[] | undefined) ?? [];
const frameOf = (n: Node) => mods(n).find((m) => m.$mod === "frame")?.args[0] as { width?: number; height?: number } | undefined;

const sky = { top: "sky-top", low: "sky-low", ink: "sky-ink", soft: "sky-soft", glow: "sky-glow" };
const base: PrayerProps = {
  place: "Toronto",
  names: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"],
  arabic: ["a", "b", "c", "d", "e"],
  times: [1, 2, 3, 4, 5].map((h) => Date.UTC(2026, 11, 14, h)),
  current: 1,
  next: 2,
  nextAt: Date.UTC(2026, 11, 14, 3),
  prevAt: Date.UTC(2026, 11, 14, 2),
  sky,
  hijri: "5 Rajab 1448",
  day: "2026-12-14",
  marks: [0, 0, 0, 0, 0],
  taps: [0, 0, 0, 0, 0],
};

/* One tap, as AppIntent.swift does it: render, find the target, merge the result. */
function tap(layout: ReturnType<typeof runtime>, p: PrayerProps, family: string, target: string): PrayerProps {
  const hit = buttons(layout(p, { widgetFamily: family })).find((b) => b.props.target === target);
  if (!hit) throw new Error(`no button ${target}`);
  const changed = (hit.props.onButtonPress as () => Partial<PrayerProps>)();
  return { ...p, ...changed };
}

describe("prayer widget dots", () => {
  const layout = runtime();

  it.each(["systemMedium", "systemLarge"])("%s: five buttons, each a 28 by 44 cell with no gaps", (family) => {
    const tree = layout(base, { widgetFamily: family });
    const all = buttons(tree);
    expect(all.map((b) => b.props.target)).toEqual(["prayer_0", "prayer_1", "prayer_2", "prayer_3", "prayer_4"]);
    for (const b of all) {
      const cell = b.props.children as Node;
      expect(frameOf(cell)).toEqual({ width: 28, height: 44 });
      /* The cell is filled, so every point of it takes the tap. */
      expect((cell.props.children as Node[])[0].type).toBe("Rectangle");
    }
    let row: Node | undefined;
    walk(tree, (n) => {
      if (n.type === "HStack" && Array.isArray(n.props.children) && (n.props.children as Node[])[0]?.type === "Button") row = n;
    });
    expect(row?.props.spacing).toBe(0);
    expect(frameOf(row as Node)?.height).toBe(family === "systemLarge" ? 44 : 24);
  });

  it("one tap half (late), two full (on time), three clear, like Barakah", () => {
    let p = base;
    const seen: number[] = [];
    for (let k = 0; k < 3; k++) {
      p = tap(layout, p, "systemMedium", "prayer_3");
      seen.push(p.marks?.[3] as number);
      expect(p.taps?.[3]).toBeGreaterThan(0);
    }
    expect(seen).toEqual([0.5, 1, 0]);
    expect(p.marks).toEqual([0, 0, 0, 0, 0]);
  });

  it("Fajr cycles the same way, and a tap leaves the other prayers alone", () => {
    let p: PrayerProps = { ...base, marks: [0, 1, 0.5, 0, 0] };
    p = tap(layout, p, "systemLarge", "prayer_0");
    expect(p.marks).toEqual([0.5, 1, 0.5, 0, 0]);
    p = tap(layout, p, "systemLarge", "prayer_0");
    expect(p.marks).toEqual([1, 1, 0.5, 0, 0]);
  });

  it("draws late as a half filled ring and on time as a full dot with a tick", () => {
    const p: PrayerProps = { ...base, marks: [0.5, 1, 0, 0, 0] };
    const [late, done, empty] = buttons(layout(p, { widgetFamily: "systemMedium" })).map((b) => (b.props.children as Node).props.children as (Node | null)[]);
    expect(late.some((n) => n?.type === "Image" && n.props.systemName === "circle.tophalf.filled")).toBe(true);
    expect(done.some((n) => n?.type === "Image" && n.props.systemName === "checkmark")).toBe(true);
    expect(empty.filter(Boolean).map((n) => n?.type)).toEqual(["Rectangle", "Circle"]);
  });

  it("small widget keeps the plain dots, no buttons", () => {
    expect(buttons(layout(base, { widgetFamily: "systemSmall" }))).toEqual([]);
  });
});

describe("the prayer in focus", () => {
  const layout = runtime();
  const texts = (tree: Node): string[] => {
    const out: string[] = [];
    walk(tree, (n) => {
      if (n.type === "Text" && typeof n.props.children === "string") out.push(n.props.children);
    });
    return out;
  };
  /* Asr has begun (current 2), Maghrib is next (3). */
  const asrTime: PrayerProps = { ...base, current: 2, next: 3, nextAt: Date.UTC(2026, 11, 14, 4), prevAt: Date.UTC(2026, 11, 14, 3) };

  it("shows the prayer that has begun until it is marked, with the time it ends in", () => {
    const t = texts(layout(asrTime, { widgetFamily: "systemMedium" }));
    expect(t).toContain("Asr");
    expect(t).toContain("ends in");
  });

  it("moves on to the next prayer once it is marked, even from a tap on the widget", () => {
    const marked = tap(layout, asrTime, "systemMedium", "prayer_2");
    const t = texts(layout(marked, { widgetFamily: "systemMedium" }));
    expect(t).not.toContain("ends in");
    expect(t).toContain("in");
    expect(t[t.indexOf("Asr") + 1]).not.toBe(undefined);
    const big = texts(layout(marked, { widgetFamily: "systemMedium" })).filter((x) => x === "Maghrib");
    expect(big.length).toBeGreaterThanOrEqual(2);
  });

  /* The Lock Screen goes by the clock alone (owner, 25 Dec): the next thing to come, whether or not the last prayer is marked. */
  it("shows the next prayer and how long until it on the Lock Screen, marked or not", () => {
    const tree = layout(asrTime, { widgetFamily: "accessoryRectangular" });
    const t = texts(tree);
    expect(t.some((x) => x.startsWith("Maghrib at "))).toBe(true);
    expect(t.join(" ")).not.toContain("marked");
    let relative = false;
    walk(tree, (n) => {
      if (n.type === "Text" && n.props.dateStyle === "relative") relative = true;
    });
    expect(relative).toBe(true);
  });

  it("counts down to sunrise in Fajr's time, on every Lock Screen widget", () => {
    const fajr: PrayerProps = { ...base, current: 0, next: 1, nextAt: Date.UTC(2026, 11, 14, 6), prevAt: Date.UTC(2026, 11, 14, 1), endsAt: Date.UTC(2026, 11, 14, 2) };
    expect(texts(layout(fajr, { widgetFamily: "accessoryRectangular" })).some((x) => x.startsWith("Sunrise at "))).toBe(true);
    expect(texts(layout(fajr, { widgetFamily: "accessoryInline" }))[0]).toMatch(/^Sunrise /);
    const circle = layout(fajr, { widgetFamily: "accessoryCircular" });
    expect(texts(circle)).toContain("Sunrise");
    let upper = 0;
    walk(circle, (n) => {
      if (n.type === "Text" && n.props.timerInterval) upper = (n.props.timerInterval as { upper: Date }).upper.getTime();
    });
    expect(upper).toBe(Date.UTC(2026, 11, 14, 2));
  });

  it("puts the countdown in the circle by default", () => {
    let timer = false;
    walk(layout(asrTime, { widgetFamily: "accessoryCircular" }), (n) => {
      if (n.type === "Text" && n.props.timerInterval) timer = true;
    });
    expect(timer).toBe(true);
  });
});

describe("the colours picked in Edit Widget", () => {
  const layout = runtime();
  const fills = (tree: Node): string[] => {
    const out: string[] = [];
    walk(tree, (n) => {
      if (n.type === "Rectangle") out.push(JSON.stringify(n.props.modifiers ?? n.props));
    });
    return out;
  };
  const ink = { top: "#000001", low: "#000002", ink: "#ffffff", soft: "#cccccc", glow: "#eeeeee" };

  it("wears the picked colours, and the hour's sky when none is picked or the key is unknown", () => {
    expect(fills(layout({ ...base, looks: { ink }, look: "ink" }, { widgetFamily: "systemMedium" })).join()).toContain("#000001");
    expect(fills(layout({ ...base, looks: { ink } }, { widgetFamily: "systemMedium" })).join()).toContain(base.sky.top);
    expect(fills(layout({ ...base, looks: { ink }, look: "sky" }, { widgetFamily: "systemMedium" })).join()).toContain(base.sky.top);
  });

  it("wears the colours chosen in the app, with Edit Widget's choice first", () => {
    /* The App Store build has no Edit Widget: the app's own choice rides in `pick`. */
    expect(fills(layout({ ...base, looks: { ink }, pick: "ink" }, { widgetFamily: "systemMedium" })).join()).toContain(ink.top);
    /* A build with Edit Widget sends look "sky" when nothing is chosen there: the app's choice still shows. */
    expect(fills(layout({ ...base, looks: { ink }, look: "sky", pick: "ink" }, { widgetFamily: "systemMedium" })).join()).toContain(ink.top);
    expect(fills(layout({ ...base, looks: { ink, other: { ...ink, top: base.sky.low } }, look: "other", pick: "ink" }, { widgetFamily: "systemMedium" })).join()).not.toContain(ink.top);
    expect(fills(layout({ ...base, looks: { ink }, pick: "gone" }, { widgetFamily: "systemMedium" })).join()).toContain(base.sky.top);
  });

  it("shows Arabic names on the Home Screen card only, each alone in its Text", () => {
    const texts = (tree: Node): string[] => {
      const out: string[] = [];
      walk(tree, (n) => {
        if (n.type === "Text" && typeof n.props.children === "string") out.push(n.props.children);
      });
      return out;
    };
    const arabic = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
    const ar = { ...base, arabic, fx: { ar: true } };
    const home = texts(layout(ar, { widgetFamily: "systemMedium" }));
    for (const n of arabic) expect(home).toContain(n);
    for (const n of base.names) expect(home).not.toContain(n);
    /* No Arabic joined to English or digits in one string. */
    for (const t of home) if (arabic.some((n) => t.includes(n))) expect(arabic).toContain(t);
    /* The Lock Screen lines keep the English names. */
    for (const family of ["accessoryRectangular", "accessoryInline", "accessoryCircular"]) {
      const lock = texts(layout(ar, { widgetFamily: family })).join(" ");
      for (const n of arabic) expect(lock).not.toContain(n);
    }
    /* Without the flag nothing changes. */
    expect(texts(layout(base, { widgetFamily: "systemMedium" }))).toContain(base.names[0]);
  });

  it("gives a size its own design, apart from the shared one", () => {
    const own = { ...ink, top: base.sky.glow };
    const p = { ...base, looks: { ink }, pick: "ink", by: { systemSmall: { sky: own, fx: {} }, systemLarge: { fx: {} } } };
    /* Small wears its own; medium has none, so the shared look; large has its own with no colours, so the sky of the hour. */
    expect(fills(layout(p, { widgetFamily: "systemSmall" })).join()).toContain(own.top);
    expect(fills(layout(p, { widgetFamily: "systemSmall" })).join()).not.toContain(ink.top);
    expect(fills(layout(p, { widgetFamily: "systemMedium" })).join()).toContain(ink.top);
    expect(fills(layout(p, { widgetFamily: "systemLarge" })).join()).toContain(base.sky.top);
    /* Edit Widget's choice, on a build that has it, still comes first. */
    expect(fills(layout({ ...p, look: "ink" }, { widgetFamily: "systemSmall" })).join()).toContain(ink.top);
  });
});
