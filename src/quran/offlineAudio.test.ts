/*
  Offline recitation: downloaded only when chosen, played from the phone,
  replaced when Quran Foundation's audio URL changes, deleted when the
  recitation is removed or the learner removes it. File system and network
  are stand-ins.
*/

const mockFiles = new Map<string, string>();
const mockDownloads: string[] = [];
/* Something the learner does while a file is arriving. */
let mockDuring: (() => void) | null = null;

jest.mock("expo-file-system", () => {
  const join = (parts: unknown[]) => parts.map((p) => (typeof p === "string" ? p : (p as { uri: string }).uri)).join("/");
  class Directory {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return true;
    }
    create() {}
    delete() {
      for (const k of [...mockFiles.keys()]) if (k.startsWith(this.uri + "/")) mockFiles.delete(k);
    }
    list() {
      return [...mockFiles.keys()].filter((k) => k.startsWith(this.uri + "/")).map((k) => Object.assign(new File(k), {}));
    }
  }
  class File {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return (mockFiles.get(this.uri) ?? "").length;
    }
    textSync() {
      return mockFiles.get(this.uri) ?? "";
    }
    write(s: string) {
      mockFiles.set(this.uri, s);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    static async downloadFileAsync(url: string, dest: File) {
      mockDownloads.push(url);
      const during = mockDuring;
      mockDuring = null;
      during?.();
      mockFiles.set(dest.uri, `audio:${url}`);
      return dest;
    }
  }
  return { Directory, File, Paths: { document: "doc" } };
});

type Ch = { surah: number; translationId: number; reciterId: number; ayahs: { key: string; audio: { url: string; segments: number[][] } | null }[] };
const chapter = (urls: (string | null)[]): Ch => ({
  surah: 112,
  translationId: 20,
  reciterId: 7,
  ayahs: urls.map((u, i) => ({ key: `112:${i + 1}`, audio: u ? { url: u, segments: [[0, 1, 0, 500]] } : null })),
});
let mockChapter = chapter(["u1", "u2", "u3", "u4"]);
/* What the server says about surah 112's recording; null when it has none to trust. */
type Rec = { url: string; starts: number[]; seek: boolean; words: number[][] } | null;
const rec = (url: string, seek = true): Rec => ({ url, seek, starts: [0, 10, 20, 30], words: [[1, 0, 5, 2, 5, 9], [1, 10, 19], [1, 20, 29], [1, 30, 39]] });
let mockRec: Rec = null;
let mockRefreshed: ((c: Ch) => void) | null = null;
jest.mock("./remote", () => ({
  chapterFromDisk: async () => mockChapter,
  fetchSurahAudio: async () => mockRec,
  onChapterRefreshed: (f: (c: Ch) => void) => {
    mockRefreshed = f;
  },
}));

/* Required after the stand-ins above, so the module registers its hook with them. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { downloadSurahs, downloadSummary, keptReciters, syncChosenSurahs, removeOtherVoices, localAudio, localSurah, localWord, removeAllRecitations, removeSurahRecitation, surahDownload } = require("./offlineAudio") as typeof import("./offlineAudio");

const settle = () => new Promise((r) => setTimeout(r, 0));
async function idle() {
  for (let i = 0; i < 50; i += 1) await settle();
}

beforeEach(() => {
  removeAllRecitations();
  mockFiles.clear();
  mockDownloads.length = 0;
  mockRec = null;
  mockDuring = null;
  mockChapter = chapter(["u1", "u2", "u3", "u4"]);
});

describe("offline recitation", () => {
  it("downloads nothing until a surah is chosen, then every ayah of it", async () => {
    expect(surahDownload(112, 7, 4).state).toBe("none");
    expect(mockDownloads).toEqual([]);
    downloadSurahs([112], 20, 7);
    await idle();
    expect(mockDownloads).toEqual(["u1", "u2", "u3", "u4"]);
    expect(surahDownload(112, 7, 4).state).toBe("done");
    expect(localAudio(7, "112:1", "u1")).toMatch(/recitations\/r7\/112001\.mp3$/);
  });

  it("never plays a stored file for a different URL", async () => {
    downloadSurahs([112], 20, 7);
    await idle();
    expect(localAudio(7, "112:2", "u2-new")).toBeNull();
  });

  it("replaces a file whose audio URL changed, and deletes a removed recitation", async () => {
    downloadSurahs([112], 20, 7);
    await idle();
    mockChapter = chapter(["u1", "u2-new", "u3", null]);
    mockRefreshed!(mockChapter);
    await idle();
    expect(mockDownloads.slice(4)).toEqual(["u2-new"]);
    expect(localAudio(7, "112:2", "u2-new")).not.toBeNull();
    expect(localAudio(7, "112:4", "u4")).toBeNull();
    expect([...mockFiles.keys()].some((k) => k.endsWith("112004.mp3"))).toBe(false);
  });

  it("deletes the files when the learner removes them", async () => {
    downloadSurahs([112], 20, 7);
    await idle();
    removeSurahRecitation(112, 7);
    expect(surahDownload(112, 7, 4).state).toBe("none");
    expect([...mockFiles.keys()].some((k) => k.endsWith(".mp3"))).toBe(false);
  });
});

describe("whole recordings", () => {
  const get = async () => {
    downloadSurahs([112], 20, 7);
    await idle();
  };
  const mp3s = () => [...mockFiles.keys()].filter((k) => k.endsWith(".mp3")).map((k) => k.split("/").pop());

  it("a surah is its one recording, with its ayahs and words inside it", async () => {
    mockRec = rec("w1");
    await get();
    expect(mockDownloads).toEqual(["w1"]);
    expect(surahDownload(112, 7, 4).state).toBe("done");
    expect(downloadSummary(7).surahs).toBe(1);
    expect(localSurah(7, 112)).toMatchObject({ seek: true, starts: [0, 10, 20, 30] });
    expect(localSurah(7, 112)!.url).toMatch(/r7\/s112\.mp3$/);
    expect(localWord(7, 112, 1, 2)).toMatchObject({ from: 5, to: 9 });
    expect(localWord(7, 112, 1, 3)).toBeNull();
  });

  it("ayah files from before stay until the recording is in, then go", async () => {
    await get();
    /* As saved before recordings: ayah files and nothing about a recording. */
    expect(mp3s()).toHaveLength(4);
    mockRec = rec("w1");
    let during: (string | undefined)[] = [];
    mockDuring = () => void (during = mp3s());
    await get();
    expect(during).toHaveLength(4);
    expect(mp3s()).toEqual(["s112.mp3"]);
  });

  it("one that cannot be started part way keeps its ayah files too", async () => {
    mockRec = rec("w1", false);
    await get();
    expect(mp3s().sort()).toEqual(["112001.mp3", "112002.mp3", "112003.mp3", "112004.mp3", "s112.mp3"]);
    expect(localWord(7, 112, 1, 1)).toBeNull();
    expect(surahDownload(112, 7, 4).state).toBe("done");
  });

  it("a changed recording is replaced, an unchanged one is not downloaded again", async () => {
    mockRec = rec("w1");
    await get();
    await get();
    expect(mockDownloads).toEqual(["w1"]);
    mockRec = rec("w2");
    await get();
    expect(mockDownloads).toEqual(["w1", "w2"]);
    expect(mp3s()).toEqual(["s112.mp3"]);
  });

  it("turned off while one is arriving, nothing is kept; on again, it downloads", async () => {
    mockRec = rec("w1");
    mockDuring = removeAllRecitations;
    await get();
    expect(mp3s()).toEqual([]);
    expect(localSurah(7, 112)).toBeNull();
    expect(surahDownload(112, 7, 4).state).toBe("none");
    mockDuring = () => {
      removeAllRecitations();
      downloadSurahs([112], 20, 7);
    };
    await get();
    expect(mp3s()).toEqual(["s112.mp3"]);
  });

  it("deleted with the surah", async () => {
    mockRec = rec("w1");
    await get();
    removeSurahRecitation(112, 7);
    expect(mp3s()).toEqual([]);
    expect(localSurah(7, 112)).toBeNull();
  });
});

describe("surahs kept one by one", () => {
  it("only the chosen one is finished and kept current, nothing else", async () => {
    mockRec = rec("w1");
    syncChosenSurahs(20, 7);
    await idle();
    expect(mockDownloads).toEqual([]);
    downloadSurahs([112], 20, 7);
    await idle();
    syncChosenSurahs(20, 7);
    await idle();
    expect(mockDownloads).toEqual(["w1"]);
    /* Over a week later, and the recording has changed. */
    const now = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 8 * 24 * 3600 * 1000);
    mockRec = rec("w2");
    syncChosenSurahs(20, 7);
    await idle();
    now.mockRestore();
    expect(mockDownloads).toEqual(["w1", "w2"]);
    expect(downloadSummary(7).surahs).toBe(1);
  });

  it("is remembered before its file arrives, so one cut off by the app closing is finished later", async () => {
    mockRec = rec("w1");
    let saved = "";
    mockDuring = () => void (saved = [...mockFiles].find(([k]) => k.endsWith("r7/index.json"))?.[1] ?? "");
    downloadSurahs([112], 20, 7);
    await idle();
    expect(JSON.parse(saved).surahs).toEqual([112]);
  });

  it("stopped while arriving is not kept; asked for again at once, it is", async () => {
    mockRec = rec("w1");
    let state = "";
    mockDuring = () => {
      removeSurahRecitation(112, 7);
      state = surahDownload(112, 7, 4).state;
    };
    downloadSurahs([112], 20, 7);
    await idle();
    expect(state).toBe("none");
    expect(localSurah(7, 112)).toBeNull();
    mockDuring = () => {
      removeSurahRecitation(112, 7);
      downloadSurahs([112], 20, 7);
      state = surahDownload(112, 7, 4).state;
    };
    downloadSurahs([112], 20, 7);
    await idle();
    expect(state).toBe("queued");
    expect(localSurah(7, 112)).not.toBeNull();
  });

  it("keeps surahs in two voices, until the whole Quran is kept in one", async () => {
    mockRec = rec("w1");
    downloadSurahs([112], 20, 7);
    await idle();
    downloadSurahs([112], 20, 6);
    await idle();
    expect(keptReciters().sort()).toEqual([6, 7]);
    removeOtherVoices(6);
    expect(keptReciters()).toEqual([6]);
    expect(localSurah(7, 112)).toBeNull();
    expect(localSurah(6, 112)).not.toBeNull();
  });
});
