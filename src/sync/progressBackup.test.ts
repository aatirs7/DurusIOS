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
