import type { View } from "react-native";
import { create } from "zustand";

/*
  Page guides: the first time a page opens, and again from its "?" button,
  the real page is dimmed except for one of its own controls at a time, with
  one plain line about it. Nothing is redrawn: each page marks its controls
  with spot("page.thing"), and the guide measures them where they are.

  This file is the plumbing: where the marked controls are, which guide is
  open, and the pure sums (which steps can show, where the card goes) that
  the tests cover. The words live in src/components/guides.ts and the
  overlay in src/components/Guide.tsx.
*/

export type GuideId = "search" | "read" | "reader" | "progress" | "learn" | "barakah";

/* A gesture shown on the real control with a soft touch mark. */
export type Gesture = "tap" | "hold" | "twice" | "swipe";

export type GuideStep = { spot: string; line: string; gesture?: Gesture };

export type Rect = { x: number; y: number; width: number; height: number };

/* ---------- marked controls ---------- */

type Measurable = Pick<View, "measureInWindow">;
const spots = new Map<string, Measurable[]>();
const refs = new Map<string, (el: Measurable | null) => (() => void) | void>();

/*
  A ref for a control a guide can point at. Stable per name, so it never
  makes a page re-render. More than one copy can be mounted (two readers on
  the stack): the newest is used.
*/
export function spot(name: string) {
  let cb = refs.get(name);
  if (!cb) {
    cb = (el) => {
      if (!el) return;
      spots.set(name, [...(spots.get(name) ?? []).filter((e) => e !== el), el]);
      return () => {
        const left = (spots.get(name) ?? []).filter((e) => e !== el);
        if (left.length) spots.set(name, left);
        else spots.delete(name);
      };
    };
    refs.set(name, cb);
  }
  return cb as (el: View | null) => (() => void) | void;
}

export function measureSpot(name: string): Promise<Rect | null> {
  const list = spots.get(name);
  const el = list?.[list.length - 1];
  if (!el) return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const finish = (r: Rect | null) => {
      if (done) return;
      done = true;
      resolve(r);
    };
    try {
      el.measureInWindow((x, y, width, height) => finish({ x, y, width, height }));
    } catch {
      finish(null);
    }
    /* A view that never answers (already gone) does not hold the guide up. */
    setTimeout(() => finish(null), 400);
  });
}

/* ---------- pure sums ---------- */

/* A control can be pointed at only when it is all on screen and has a size. */
export function onScreen(r: Rect | null, win: { width: number; height: number }): r is Rect {
  if (!r || r.width < 4 || r.height < 4) return false;
  return r.x >= -1 && r.y >= 0 && r.x + r.width <= win.width + 1 && r.y + r.height <= win.height;
}

/* The steps whose control is on screen right now, in order. */
export function visibleSteps(steps: readonly GuideStep[], rects: (Rect | null)[], win: { width: number; height: number }) {
  const out: { step: GuideStep; rect: Rect }[] = [];
  steps.forEach((step, i) => {
    const r = rects[i];
    if (onScreen(r, win)) out.push({ step, rect: r });
  });
  return out;
}

/* The cutout: the control with a little air, kept inside the window. */
export function padRect(r: Rect, pad: number, win: { width: number; height: number }): Rect {
  const x = Math.max(4, r.x - pad);
  const y = Math.max(4, r.y - pad);
  return {
    x,
    y,
    width: Math.min(win.width - 4, r.x + r.width + pad) - x,
    height: Math.min(win.height - 4, r.y + r.height + pad) - y,
  };
}

/* The card goes under the cutout when it fits there, else over it. */
export function cardTop(hole: Rect, cardH: number, win: { height: number }, safe: { top: number; bottom: number }, gap = 16) {
  const below = hole.y + hole.height + gap;
  if (below + cardH <= win.height - safe.bottom - gap) return below;
  const above = hole.y - gap - cardH;
  if (above >= safe.top + gap) return above;
  /* A tall control: the card sits over its lower part. */
  return Math.max(safe.top + gap, win.height - safe.bottom - gap - cardH);
}

/* ---------- which guide is open ---------- */

type GuideState = { open: GuideId | null; show: (id: GuideId) => void; hide: () => void };

export const useGuide = create<GuideState>((set) => ({
  open: null,
  show: (open) => set({ open }),
  hide: () => set({ open: null }),
}));
