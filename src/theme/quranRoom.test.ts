import { Platform } from "react-native";

import { quranRoom } from "@/theme/quranRoom";
import { FONTS, QURAN_FONTS } from "@/theme/typography";

const card = { fontFamily: FONTS.quran, fontSize: 64, lineHeight: 115 };
const os = Platform.OS;
const on = (x: string) => Object.defineProperty(Platform, "OS", { value: x, configurable: true });
afterEach(() => on(os));

it("leaves the web alone", () => {
  on("web");
  expect(quranRoom(card)).toBeNull();
});

it("gives an iPhone its room as padding, most of it above, and moves nothing", () => {
  on("ios");
  const r = quranRoom([card, { marginBottom: 6, paddingVertical: 4 }])!;
  const x = r.style as Record<string, number>;
  expect(r.foot).toBe(0);
  /* A pause sign reaches 2 em up; the line leaves 115 less what hangs below. */
  expect(x.paddingTop - 4).toBeGreaterThanOrEqual(2 * 64 - (115 - 0.634 * 64));
  expect(x.paddingTop - 4).toBeGreaterThan(x.paddingBottom - 4);
  expect(x.paddingTop + x.marginTop).toBeCloseTo(4, 6);
  expect(x.paddingBottom + x.marginBottom).toBeCloseTo(10, 6);
});

it("gives the Quran face room above and below on Android and moves nothing", () => {
  on("android");
  const style = [card, { marginBottom: 6, paddingVertical: 4 }];
  const r = quranRoom(style)!;
  const x = r.style as Record<string, number>;
  expect(r.foot).toBeGreaterThan(30);
  expect(x.paddingTop).toBeGreaterThan(20);
  /* The empty last line is taken back from the margin; the padding below is the caller's own. */
  expect(r.foot + x.marginBottom).toBeCloseTo(6, 6);
  expect(x.paddingTop + x.marginTop).toBeCloseTo(4, 6);
  expect(x.paddingBottom).toBeUndefined();
  /* A text held to a number of lines cannot take one more. */
  const held = quranRoom(style, true)!;
  expect(held.foot).toBe(0);
  expect((held.style.paddingBottom as number) + (held.style.marginBottom as number)).toBeCloseTo(10, 6);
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
