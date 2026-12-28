import AsyncStorage from "@react-native-async-storage/async-storage";

import { KEEP_MS, placeAt, savePlace, stepsTo, takePlace } from "./place";

const T = 1_800_000_000_000;
const at = (tab: string, page: string | null) => ({ tab, page, at: T });

it("remembers the tab and a page to read, not a drill or settings", () => {
  const read = placeAt("/read", null, T);
  expect(read).toEqual(at("/read", null));
  expect(placeAt("/surah/18", read, T)).toEqual(at("/read", "/surah/18"));
  expect(placeAt("/recite", at("/read", "/surah/18"), T)).toEqual(at("/read", null));
  expect(placeAt("/settings", placeAt("/today", null, T), T)).toEqual(at("/today", null));
  expect(placeAt("/welcome", read, T)).toBeNull();
});

it("goes back to the ayah, the mushaf page and the adhkar, with the tab under it", () => {
  expect(stepsTo(at("/read", "/surah/18"), { surah: 18, ayah: 40 }, T)).toEqual(["/read", "/surah/18?ayah=40&top=1&stay=1"]);
  expect(stepsTo(at("/home", "/surah/18"), { surah: 2, ayah: 5 }, T)).toEqual(["/surah/18?stay=1"]);
  expect(stepsTo(at("/home", "/mushaf"), { surah: 2, ayah: 6 }, T)).toEqual(["/surah/2?ayah=6&top=1&stay=1", "/mushaf?page=3&surah=2"]);
  expect(stepsTo(at("/barakah", "/adhkar/morning"), null, T)).toEqual(["/barakah", "/adhkar/morning"]);
  expect(stepsTo(at("/home", null), null, T)).toEqual([]);
});

it("opens on Home after an hour, or if the clock went back", () => {
  expect(stepsTo(at("/read", "/surah/18"), null, T + KEEP_MS)).toHaveLength(2);
  expect(stepsTo(at("/read", "/surah/18"), null, T + KEEP_MS + 1)).toEqual([]);
  expect(stepsTo(at("/read", "/surah/18"), null, T - KEEP_MS)).toEqual([]);
  /* "Open where I left off": days later too, and nothing when there is no place. */
  expect(stepsTo(at("/read", "/surah/18"), { surah: 18, ayah: 40 }, T + 30 * 24 * KEEP_MS, true)).toEqual(["/read", "/surah/18?ayah=40&top=1&stay=1"]);
  expect(stepsTo(null, null, T, true)).toEqual([]);
});

it("is taken once, and anything odd is no place", async () => {
  savePlace(at("/read", "/surah/18"));
  expect(await takePlace()).toEqual(at("/read", "/surah/18"));
  expect(await takePlace()).toBeNull();
  await AsyncStorage.setItem("durus:place", "{oops");
  expect(await takePlace()).toBeNull();
  await AsyncStorage.setItem("durus:place", JSON.stringify(at("/read", "/onboarding")));
  expect(await takePlace()).toEqual(at("/read", null));
});
