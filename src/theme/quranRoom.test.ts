import { Platform } from "react-native";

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
  expect(r.paddingBottom + r.marginBottom).toBe(10);
  expect(r.paddingTop + r.marginTop).toBe(4);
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
