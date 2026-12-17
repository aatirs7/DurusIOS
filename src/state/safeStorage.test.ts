const mockFiles: Record<string, string> = {};
jest.mock("expo-file-system", () => ({
  Paths: { document: "doc" },
  Directory: class {
    exists = true;
    create() {}
  },
  File: class {
    name: string;
    constructor(_d: unknown, name: string) {
      this.name = name;
    }
    get exists() {
      return this.name in mockFiles;
    }
    textSync() {
      return mockFiles[this.name];
    }
    write(v: string) {
      mockFiles[this.name] = v;
    }
    delete() {
      delete mockFiles[this.name];
    }
  },
}));

const KEY = "durus:session";
const COPY = "durus_session.json";
const saved = JSON.stringify({ state: { onboardedAt: 123, activeProfileId: 1 }, version: 1 });
const settle = (ms = 60) => new Promise((r) => setTimeout(r, ms));

/* A fresh launch: new module state over whatever is on the "phone". */
async function launch(disk: Record<string, string>, opts: { failReads?: number; early?: boolean } = {}) {
  jest.resetModules();
  const AsyncStorage = require("@react-native-async-storage/async-storage");
  await AsyncStorage.clear();
  for (const [k, v] of Object.entries(disk)) await AsyncStorage.setItem(k, v);
  let left = opts.failReads ?? 0;
  const real = AsyncStorage.getItem.getMockImplementation();
  AsyncStorage.getItem.mockImplementation(async (k: string) => {
    if (left-- > 0) throw new Error("Failed to read manifest file.");
    return real(k);
  });
  const useSession = require("./session").useSession as typeof import("./session").useSession;
  const onDisk = () => AsyncStorage.__INTERNAL_MOCK_STORAGE__[KEY] as string | undefined;
  const safe = require("./safeStorage") as typeof import("./safeStorage");
  return { useSession, onDisk, safe };
}

beforeEach(() => {
  for (const k of Object.keys(mockFiles)) delete mockFiles[k];
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("a normal launch loads and saves as before", async () => {
  const { useSession, onDisk } = await launch({ [KEY]: saved });
  await settle();
  expect(useSession.getState()).toMatchObject({ _hydrated: true, onboardedAt: 123 });
  useSession.getState().setActiveProfile(2);
  await settle();
  expect(JSON.parse(onDisk()!)).toEqual({ state: { onboardedAt: 123, activeProfileId: 2 }, version: 1 });
});

it("a new install starts empty and can save, even a change made before loading", async () => {
  const { useSession, onDisk } = await launch({});
  useSession.getState().setActiveProfile(1);
  await settle();
  expect(useSession.getState()).toMatchObject({ _hydrated: true, onboardedAt: null, activeProfileId: 1 });
  expect(JSON.parse(onDisk()!).state.activeProfileId).toBe(1);
});

it("a failed read never lets defaults be saved over real data, and loads once it works", async () => {
  const { useSession, onDisk } = await launch({ [KEY]: saved }, { failReads: 1 });
  useSession.getState().setActiveProfile(1);
  await settle(30);
  expect(useSession.getState()._hydrated).toBe(false);
  expect(onDisk()).toBe(saved);
  await settle(200);
  expect(useSession.getState()).toMatchObject({ _hydrated: true, onboardedAt: 123 });
  useSession.getState().setActiveProfile(5);
  await settle();
  expect(JSON.parse(onDisk()!).state).toEqual({ onboardedAt: 123, activeProfileId: 5 });
});

it("comes back from the second copy when the main data is missing or broken", async () => {
  const first = await launch({ [KEY]: saved });
  await settle();
  first.safe.flushCopies();
  expect(JSON.parse(mockFiles[COPY]).state.onboardedAt).toBe(123);
  for (const disk of [{}, { [KEY]: "{broken" }] as Record<string, string>[]) {
    const { useSession, onDisk } = await launch(disk);
    await settle();
    expect(useSession.getState().onboardedAt).toBe(123);
    expect(JSON.parse(onDisk()!).state.onboardedAt).toBe(123);
  }
});

it("a deliberate reset reaches the copy, so deleted data stays deleted", async () => {
  const { useSession, safe } = await launch({ [KEY]: saved });
  await settle();
  safe.flushCopies();
  useSession.getState().reset();
  safe.flushCopies();
  expect(JSON.parse(mockFiles[COPY]).state.onboardedAt).toBeNull();
});

it("an older version of the app saving blanks does not win over the copy, and its new marks are kept", async () => {
  const { safe } = await launch({});
  const copy = JSON.stringify({ state: { events: [{ at: 1 }, { at: 2 }], passed: [4] }, version: 7 });
  const old = JSON.stringify({ state: { events: [{ at: 3 }] }, version: 1 });
  expect(JSON.parse(safe.choose(old, copy)!)).toEqual({ state: { events: [{ at: 1 }, { at: 2 }, { at: 3 }], passed: [4] }, version: 7 });
  /* Same version: the main value, always. */
  expect(safe.choose(saved, saved.replace("123", "9"))).toBe(saved);
});
