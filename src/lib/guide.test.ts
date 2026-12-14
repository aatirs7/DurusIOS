import { GUIDES } from "@/components/guides";

import { cardTop, measureSpot, onScreen, padRect, spot, visibleSteps, type GuideStep } from "./guide";

const win = { width: 390, height: 844 };

describe("page guides", () => {
  it("has a guide for every page, each step one plain line with no em dash", () => {
    for (const steps of Object.values(GUIDES)) {
      expect(steps.length).toBeGreaterThan(1);
      for (const st of steps) {
        expect(st.line.length).toBeLessThan(140);
        expect(st.line).not.toMatch(/—/);
      }
    }
  });

  it("only points at controls that are fully on screen", () => {
    expect(onScreen(null, win)).toBe(false);
    expect(onScreen({ x: 0, y: 0, width: 0, height: 0 }, win)).toBe(false);
    expect(onScreen({ x: 20, y: 900, width: 100, height: 40 }, win)).toBe(false);
    expect(onScreen({ x: 20, y: -30, width: 100, height: 40 }, win)).toBe(false);
    expect(onScreen({ x: 20, y: 100, width: 350, height: 40 }, win)).toBe(true);
  });

  it("drops the steps whose control is missing or off screen, keeping order", () => {
    const steps: GuideStep[] = [
      { spot: "a", line: "A" },
      { spot: "b", line: "B" },
      { spot: "c", line: "C" },
    ];
    const fit = visibleSteps(steps, [{ x: 10, y: 10, width: 50, height: 50 }, null, { x: 10, y: 300, width: 50, height: 50 }], win);
    expect(fit.map((f) => f.step.spot)).toEqual(["a", "c"]);
  });

  it("pads the cutout but keeps it inside the window", () => {
    expect(padRect({ x: 0, y: 2, width: 390, height: 40 }, 8, win)).toEqual({ x: 4, y: 4, width: 382, height: 46 });
    expect(padRect({ x: 100, y: 100, width: 50, height: 50 }, 8, win)).toEqual({ x: 92, y: 92, width: 66, height: 66 });
  });

  it("puts the card under the control when it fits, else over it", () => {
    const safe = { top: 47, bottom: 34 };
    expect(cardTop({ x: 0, y: 100, width: 100, height: 50 }, 150, win, safe)).toBe(166);
    expect(cardTop({ x: 0, y: 700, width: 100, height: 50 }, 150, win, safe)).toBe(534);
    /* A control filling the screen: the card sits low, over it. */
    expect(cardTop({ x: 0, y: 60, width: 390, height: 760 }, 150, win, safe)).toBe(844 - 34 - 16 - 150);
  });

  it("measures the newest mounted copy of a control, and forgets one that unmounts", async () => {
    const at = (y: number) => ({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, y, 10, 10) });
    const ref = spot("test.thing");
    const undoA = ref(at(1) as never);
    const undoB = ref(at(2) as never);
    expect(spot("test.thing")).toBe(ref);
    expect((await measureSpot("test.thing"))?.y).toBe(2);
    if (typeof undoB === "function") undoB();
    expect((await measureSpot("test.thing"))?.y).toBe(1);
    if (typeof undoA === "function") undoA();
    expect(await measureSpot("test.thing")).toBeNull();
  });
});
