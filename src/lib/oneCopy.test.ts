import { androidCopy, inFront } from "./oneCopy";

const root = (...routes: { name: string; params?: object }[]) => ({ routes: [{ name: "__root", state: { index: routes.length - 1, routes } }] });

it("matches a page only when it is the one in front", () => {
  const s = root({ name: "(tabs)" }, { name: "settings" }, { name: "surah/[n]", params: { n: "1" } });
  expect(inFront(s)).toBe("surah/[n] 1");
  expect(androidCopy("surah/[n]", { n: "1" }, s)).toBe("surah/[n] 1");
  /* Another surah is another page, and one further back is left where it is. */
  expect(androidCopy("surah/[n]", { n: "2" }, s)).toBeUndefined();
  expect(androidCopy("settings", {}, s)).toBeUndefined();
  expect(androidCopy("settings", {}, undefined)).toBeUndefined();
});
