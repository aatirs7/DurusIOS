import { SETTINGS_INDEX, findSettings } from "./find";

/* The Settings search: a friend could not find how to use Durus offline (18 Dec). */
describe("findSettings", () => {
  it("finds offline by the words people use for it", () => {
    for (const q of ["offline", "download", "airplane", "no internet"]) expect(findSettings(q)[0]?.href).toBe("/settings/offline");
  });
  it("finds a setting that lives in the reader and says where", () => {
    expect(findSettings("translation")[0]).toMatchObject({ href: "/read", where: "In the reader: open a surah and tap Aa" });
  });
  it("puts a name that starts with what was typed first, and finds nothing for nothing", () => {
    expect(findSettings("hap")[0]?.label).toBe("Haptics");
    expect(findSettings("  ")).toEqual([]);
    expect(findSettings("zzzz")).toEqual([]);
  });
  it("every entry opens a real page", () => {
    const pages = new Set(["/settings/offline", "/settings/learning", "/settings/reminders", "/settings/prayer", "/settings/phone", "/settings/account", "/settings/help", "/read", "/widgets", "/settings"]);
    for (const x of SETTINGS_INDEX) expect(pages.has(x.href)).toBe(true);
  });
});
