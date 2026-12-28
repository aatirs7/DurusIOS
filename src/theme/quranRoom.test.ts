import { PixelRatio, Platform } from "react-native";

import { quranRoom } from "@/theme/quranRoom";
import { FONTS, QURAN_FONTS } from "@/theme/typography";

const card = { fontFamily: FONTS.quran, fontSize: 64, lineHeight: 115 };
const os = Platform.OS;
const on = (x: string) => Object.defineProperty(Platform, "OS", { value: x, configurable: true });
afterEach(() => on(os));

it("changes nothing on iPhone", () => {
  on("ios");
  expect(quranRoom(card)).toBeNull();
});

it("gives the Quran face room above and below on Android and moves nothing", () => {
  on("android");
  const r = quranRoom([card, { marginBottom: 6, paddingVertical: 4 }]) as Record<string, number>;
  expect(r.paddingBottom).toBeGreaterThan(30);
  expect(r.paddingTop).toBeGreaterThan(20);
  expect(r.paddingBottom + r.marginBottom).toBeCloseTo(10, 6);
  expect(r.paddingTop + r.marginTop).toBeCloseTo(4, 6);
});

it("asks for whole pixels on any screen, which Android's rounding down keeps", () => {
  on("android");
  for (const d of [1.5, 2, 2.625, 2.8125, 3, 3.5]) {
    const spy = jest.spyOn(PixelRatio, "get").mockReturnValue(d);
    for (const size of [20, 22, 26, 30, 64]) {
      const r = quranRoom({ fontFamily: FONTS.quran, fontSize: size, lineHeight: Math.round(size * 1.8) }) as Record<string, number>;
      for (const p of [r.paddingTop, r.paddingBottom]) {
        /* As the phone does it, in 32 bit numbers. */
        const px = Math.fround(Math.fround(p) * Math.fround(d));
        expect(px - Math.floor(px)).toBeLessThan(0.00005);
        expect(Math.floor(px)).toBe(Math.round(p * d));
      }
    }
    spy.mockRestore();
  }
});

it("covers every face the reader can choose, at its tightest spacing", () => {
  on("android");
  for (const f of Object.values(QURAN_FONTS)) expect(quranRoom({ fontFamily: f.family, fontSize: 30, lineHeight: 52 })).not.toBeUndefined();
  expect(quranRoom({ fontFamily: QURAN_FONTS.scheherazade.family, fontSize: 30, lineHeight: 52 })).not.toBeNull();
  expect(quranRoom({ fontFamily: QURAN_FONTS.indopak.family, fontSize: 30, lineHeight: 52 })).not.toBeNull();
});

it("leaves English, roomy lines and set heights alone", () => {
  on("android");
  expect(quranRoom({ ...card, fontFamily: FONTS.uiRegular })).toBeNull();
  expect(quranRoom({ ...card, lineHeight: 220 })).toBeNull();
  expect(quranRoom({ ...card, height: 100 })).toBeNull();
});
