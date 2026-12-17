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
