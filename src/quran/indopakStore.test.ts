/*
  The IndoPak text on the phone: fetched once, read back from the file after
  a restart, fetched again after a week, and never kept for another script.
  File system and network are stand-ins, and so are the words.
*/
const mockFiles = new Map<string, { text: string; at: number }>();
jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    name: string;
    constructor(d: { uri: string }, name: string) {
      this.name = name;
      this.uri = `${d.uri}/${name}`;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get modificationTime() {
      return mockFiles.get(this.uri)?.at ?? null;
    }
    textSync() {
      return mockFiles.get(this.uri)!.text;
    }
    write(text: string) {
      mockFiles.set(this.uri, { text, at: Date.now() });
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  }
  class Directory {
    uri = "doc/quran-foundation";
    exists = true;
    list() {
      return [...mockFiles.keys()].map((k) => new File(this, k.slice(this.uri.length + 1)));
    }
  }
  return { Directory, File, Paths: { document: "doc" } };
});

process.env.EXPO_PUBLIC_QURAN_API = "https://x.test";
const asked: string[] = [];
let online = true;
let count = 4;
global.fetch = (async (url: string) => {
  asked.push(url);
  if (!online) throw new Error("offline");
  return { ok: true, json: async () => ({ ayahs: Array.from({ length: count }, (_, i) => `w${i}`) }) };
}) as never;

const fresh = () => {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("./remote") as typeof import("./remote");
};
const path = "doc/quran-foundation/indopak-112.json";
beforeEach(() => {
  mockFiles.clear();
  asked.length = 0;
  online = true;
  count = 4;
});

it("is fetched once, and read from the phone after a restart, offline too", async () => {
  expect(fresh().indopakStored(112)).toBeNull();
  expect(await fresh().loadIndopak(112)).toHaveLength(4);
  online = false;
  const again = fresh();
  expect(again.indopakStored(112)).toHaveLength(4);
  expect(await again.loadIndopak(112)).toHaveLength(4);
  expect(asked).toHaveLength(1);
});
it("is fetched again after a week, showing what it has meanwhile", async () => {
  await fresh().loadIndopak(112);
  mockFiles.get(path)!.at = Date.now() - 8 * 86_400_000;
  expect(await fresh().loadIndopak(112)).toHaveLength(4);
  await new Promise((r) => setTimeout(r, 0));
  expect(asked).toHaveLength(2);
  expect(Date.now() - mockFiles.get(path)!.at).toBeLessThan(1000);
});
it("is not kept when ayahs are missing", async () => {
  count = 3;
  await expect(fresh().loadIndopak(112)).rejects.toThrow();
  expect(mockFiles.size).toBe(0);
});
it("goes when another script is in use, and nothing else goes with it", async () => {
  const r = fresh();
  await r.loadIndopak(112);
  mockFiles.set("doc/quran-foundation/about-1.json", { text: "{}", at: 0 });
  r.dropIndopak();
  expect([...mockFiles.keys()]).toEqual(["doc/quran-foundation/about-1.json"]);
  expect(r.indopakStored(112)).toBeNull();
});
