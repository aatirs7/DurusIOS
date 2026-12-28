import { Platform } from "react-native";

import { quranRoom } from "@/theme/quranRoom";
import { FONTS } from "@/theme/typography";

const card = { fontFamily: FONTS.quran, fontSize: 64, lineHeight: 115 };
const os = Platform.OS;
const on = (x: string) => Object.defineProperty(Platform, "OS", { value: x, configurable: true });
afterEach(() => on(os));

it("changes nothing on iPhone", () => {
  on("ios");
  expect(quranRoom(card)).toBeNull();
});

it("gives the Quran face room below on Android and moves nothing", () => {
  on("android");
  const r = quranRoom([card, { marginBottom: 6, paddingVertical: 4 }])!;
  expect(r.paddingBottom).toBeGreaterThan(30);
  expect((r.paddingBottom as number) + (r.marginBottom as number)).toBe(10);
});

it("leaves other faces, roomy lines and set heights alone", () => {
  on("android");
  expect(quranRoom({ ...card, fontFamily: FONTS.arabicRegular })).toBeNull();
  expect(quranRoom({ ...card, lineHeight: 200 })).toBeNull();
  expect(quranRoom({ ...card, height: 100 })).toBeNull();
});
