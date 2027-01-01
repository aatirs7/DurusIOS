import { readFileSync } from "node:fs";
import { join } from "node:path";

import { THEMES } from "@/theme/tokens";

const root = join(__dirname, "../..");
const text = (p: string) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");

/* The watch's Swift cannot import from the app, so what must agree is checked here. */
it("wears the app's dark colors", () => {
  const swift = text("targets/watch/Theme.swift");
  const found = [...swift.matchAll(/static let (\w+) = Color\(hex: 0x([0-9a-f]{6})\)/g)];
  expect(found.length).toBeGreaterThan(4);
  for (const [, name, hex] of found) expect([name, `#${hex}`]).toEqual([name, THEMES.dark.colors[name as "paper"]]);
});

it("keeps the file the watch app and its complication share the same in both", () => {
  expect(text("targets/watch-widget/Prayers.swift")).toBe(text("targets/watch/Prayers.swift"));
});

it("uses the same Amiri Quran as the app", () => {
  const app = readFileSync(require.resolve("@expo-google-fonts/amiri-quran/400Regular/AmiriQuran_400Regular.ttf"));
  expect(readFileSync(join(root, "targets/watch/AmiriQuran.ttf")).equals(app)).toBe(true);
});
