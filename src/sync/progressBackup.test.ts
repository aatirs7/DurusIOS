import { applyRemote } from "./progressBackup";
import { usePrefs } from "@/state/prefs";
import { useQuranStatus } from "@/state/quranStatus";
import { foldStatus } from "@/quran/status";

const T = Date.UTC(2026, 11, 1);

beforeEach(() => {
  useQuranStatus.setState({ events: [], passed: [] });
  usePrefs.setState({ bookmarks: [] });
});

describe("applyRemote", () => {
  it("brings a backup back to an empty phone (a reinstall)", () => {
    applyRemote({ events: [{ type: "surah_status_set", at: T, surah: 112, memorized: true }], passed: [6221], bookmarks: [9] });
    expect(foldStatus(useQuranStatus.getState().events).memorized[6221]).toBe(1);
    expect(useQuranStatus.getState().passed).toEqual([6221]);
    expect(usePrefs.getState().bookmarks).toEqual([9]);
  });

  it("an empty backup never clears the phone", () => {
    useQuranStatus.setState({ events: [{ type: "ayah_status_set", at: T, index: 4, memorized: true }], passed: [4] });
    usePrefs.setState({ bookmarks: [4] });
    const before = useQuranStatus.getState().events;
    applyRemote({ events: [], passed: [], bookmarks: [] });
    expect(useQuranStatus.getState().events).toBe(before);
    expect(useQuranStatus.getState().passed).toEqual([4]);
    expect(usePrefs.getState().bookmarks).toEqual([4]);
  });
});

describe("removing a bookmark", () => {
  it("is not undone by the backup coming back", () => {
    usePrefs.setState({ bookmarks: [], bookmarkAt: {} });
    const now = jest.spyOn(Date, "now").mockReturnValue(T + 1000);
    usePrefs.getState().toggleBookmark(42);
    const server = { events: [], passed: [], bookmarks: [42], bookmarkAt: { ...usePrefs.getState().bookmarkAt } };
    now.mockReturnValue(T + 5000);
    usePrefs.getState().toggleBookmark(42);
    now.mockRestore();
    applyRemote(server);
    expect(usePrefs.getState().bookmarks).toEqual([]);
  });
});

describe("bookmark collections", () => {
  const friday = { id: "aaaaaa", name: "Friday", ayahs: [42], made: T, at: T + 10 };

  beforeEach(() => {
    usePrefs.setState({ bookmarks: [42, 9], bookmarkAt: { 42: T, 9: T }, bookmarkCollections: [friday], bookmarkCollectionsGone: {} });
  });

  it("stay on the phone when what comes back has none (a server from before collections)", () => {
    const before = usePrefs.getState().bookmarkCollections;
    applyRemote({ events: [], passed: [], bookmarks: [42, 9], bookmarkAt: { 42: T, 9: T } });
    expect(usePrefs.getState().bookmarkCollections).toBe(before);
    applyRemote({ events: [], passed: [], bookmarks: [] });
    expect(usePrefs.getState().bookmarkCollections).toBe(before);
  });

  it("applying the same copy again changes nothing, so a backup does not set off another", () => {
    const two = { id: "bbbbbb", name: "Kahf", ayahs: [9], made: T + 5, at: T + 20 };
    const remote = { events: [], passed: [], bookmarks: [9, 42], bookmarkAt: { 42: T, 9: T }, collections: [two, friday], collectionsGone: { cccccc: T } };
    applyRemote(remote);
    const set = jest.spyOn(usePrefs, "setState");
    applyRemote(remote);
    applyRemote({ ...remote, collections: [friday, two] });
    expect(set).not.toHaveBeenCalled();
    set.mockRestore();
  });
  it("come back to a phone that has none (a reinstall)", () => {
    usePrefs.setState({ bookmarks: [], bookmarkAt: {}, bookmarkCollections: undefined, bookmarkCollectionsGone: undefined });
    applyRemote({ events: [], passed: [], bookmarks: [42], bookmarkAt: { 42: T }, collections: [friday] });
    expect(usePrefs.getState().bookmarkCollections).toEqual([friday]);
  });

  it("take a later rename and a delete from another phone", () => {
    applyRemote({ events: [], passed: [], bookmarks: [42, 9], bookmarkAt: { 42: T, 9: T }, collections: [{ ...friday, name: "Jumuah", at: T + 99 }] });
    expect(usePrefs.getState().bookmarkCollections?.[0].name).toBe("Jumuah");
    applyRemote({ events: [], passed: [], bookmarks: [42, 9], collectionsGone: { aaaaaa: T + 200 } });
    expect(usePrefs.getState().bookmarkCollections).toEqual([]);
    expect(usePrefs.getState().bookmarkCollectionsGone).toEqual({ aaaaaa: T + 200 });
    expect(usePrefs.getState().bookmarks).toEqual([42, 9]);
  });

  it("are sent with the phone's copy, and left out when there are none", async () => {
    process.env.EXPO_PUBLIC_DURUS_API = "https://durus.space";
    const sent: string[] = [];
    global.fetch = jest.fn(async (_url: string, init: { body: string }) => {
      sent.push(init.body);
      return { ok: true, json: async () => ({ progress: { events: [], passed: [], bookmarks: [77] } }) };
    }) as unknown as typeof fetch;
    let run!: typeof import("./progressBackup").backupProgress;
    let prefs!: typeof usePrefs;
    jest.isolateModules(() => {
      run = require("./progressBackup").backupProgress;
      require("@/state/quranStatus").useQuranStatus.setState({ _hydrated: true });
      prefs = require("@/state/prefs").usePrefs;
    });
    /* The fresh store reads its saved copy first; set it up after that has landed. */
    await new Promise((r) => setTimeout(r, 0));
    prefs.setState({ _hydrated: true, bookmarks: [42], bookmarkAt: { 42: T }, bookmarkCollections: [friday] });
    await run(async () => "token");
    expect(JSON.parse(sent[0]).progress.collections).toEqual([friday]);
    /* The answer had no collections: the phone keeps its own, and takes the bookmark that came. */
    expect(prefs.getState().bookmarkCollections).toEqual([friday]);
    expect(prefs.getState().bookmarks).toContain(77);
    prefs.setState({ bookmarkCollections: [] });
    await run(async () => "token");
    expect("collections" in JSON.parse(sent[1]).progress).toBe(false);
  });
});

describe("removing a bookmark from the store", () => {
  it("takes it out of every collection, and deleting a collection keeps its bookmarks", () => {
    usePrefs.setState({ bookmarks: [], bookmarkAt: {}, bookmarkCollections: undefined, bookmarkCollectionsGone: undefined });
    const st = () => usePrefs.getState();
    st().toggleBookmark(5);
    st().toggleBookmark(6);
    const a = st().createCollection(" Friday ", [5])!;
    const b = st().createCollection("Duas")!;
    expect(st().createCollection("  ")).toBeNull();
    st().setInCollection(b, 5, true);
    st().setInCollection(b, 6, true);
    /* Only a bookmarked ayah can be put in one. */
    st().setInCollection(b, 999, true);
    expect(st().bookmarkCollections?.map((c) => [c.name, c.ayahs])).toEqual([["Friday", [5]], ["Duas", [5, 6]]]);
    st().toggleBookmark(5);
    expect(st().bookmarkCollections?.map((c) => c.ayahs)).toEqual([[], [6]]);
    st().renameCollection(a, "Jumuah");
    st().deleteCollection(b);
    expect(st().bookmarkCollections?.map((c) => c.name)).toEqual(["Jumuah"]);
    expect(Object.keys(st().bookmarkCollectionsGone ?? {})).toEqual([b]);
    expect(st().bookmarks).toEqual([6]);
  });
});

describe("backupProgress", () => {
  it("posts to the API's progress route with the phone's copy", async () => {
    process.env.EXPO_PUBLIC_DURUS_API = "https://durus.space";
    const calls: { url: string; body: string }[] = [];
    const fetchMock = jest.fn(async (url: string, init: { body: string }) => {
      calls.push({ url, body: init.body });
      return { ok: true, json: async () => ({ progress: { events: [], passed: [], bookmarks: [] } }) };
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    let run!: typeof import("./progressBackup").backupProgress;
    jest.isolateModules(() => {
      run = require("./progressBackup").backupProgress;
      require("@/state/quranStatus").useQuranStatus.setState({ _hydrated: true });
      require("@/state/prefs").usePrefs.setState({ _hydrated: true });
    });
    await run(async () => "token");
    expect(calls[0]?.url).toBe("https://durus.space/api/v1/progress");
  });
});
