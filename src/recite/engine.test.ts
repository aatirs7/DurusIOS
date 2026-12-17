/*
  The engine and Tilawa v5's verifier: it can arrive after the engine has
  loaded, and the SDK says nothing when it goes without.
*/
let mockHas = false;
const mockDispose = jest.fn(async () => undefined);
const mockStart = jest.fn((..._a: unknown[]) => ({ subscribe: () => () => undefined, pushAudio: async () => [], end: async () => [] }));
const mockCreate = jest.fn(async (_o: { wordVerifier?: { release(): Promise<void> } }) => ({ model: { wordVerifier: mockHas ? { id: "v5" } : null }, dispose: mockDispose, startMemorization: mockStart, startFreeRecitation: mockStart }));
const mockReport = jest.fn();
let mockMic: () => Promise<unknown> = async () => ({ stop: async () => undefined });
jest.mock("@tilawa/core/react-native", () => ({ createTilawa: (o: never) => mockCreate(o) }));
const mockRelease = jest.fn(async () => undefined);
const mockOpen = jest.fn(async (..._a: unknown[]) => ({ run: async () => ({}), release: mockRelease }));
jest.mock("onnxruntime-react-native", () => ({ InferenceSession: { create: (...a: unknown[]) => mockOpen(...a) }, Tensor: class {} }));
jest.mock("@tilawa/core", () => ({ MODEL_REGISTRY: { verifier: { id: "v", version: "5", file: "f", tokens: "|" } }, createWordVerifier: (_s: unknown, b: { release(): Promise<void> }) => ({ verifyWord: async () => [], release: () => b.release() }) }));
jest.mock("./mic", () => ({ openMic: () => mockMic() }));
jest.mock("@/lib/errorReport", () => ({ reportError: (...a: unknown[]) => mockReport(...a) }));
jest.mock("./model", () => ({ modelPaths: () => ({ key: "k" }), pathFor: (k: string) => k, readReference: async () => ({}), storedBytes: () => 1, verifierReady: () => mockHas }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const E = require("./engine") as typeof import("./engine");
const ayah = { surah: 1, fromAyah: 2, toAyah: 2 };

it("loads once for two callers, then again with the verifier once nobody is listening", async () => {
  await Promise.all([E.loadEngine(), E.loadEngine()]);
  expect(mockCreate).toHaveBeenCalledTimes(1);
  expect(E.hearsVowels()).toBe(false);
  const live = await E.listen(ayah, () => undefined, undefined, { vowels: true });
  mockHas = true;
  await E.loadEngine();
  expect(mockCreate).toHaveBeenCalledTimes(1);
  await live.stop();
  await Promise.all([E.loadEngine(), E.loadEngine()]);
  expect(mockCreate).toHaveBeenCalledTimes(2);
  expect(mockDispose).toHaveBeenCalledTimes(1);
  expect(E.hearsVowels()).toBe(true);
  expect(mockOpen.mock.calls[0][0]).toBe("v@5/f");
  expect(mockCreate.mock.calls[0][0].wordVerifier).toBeUndefined();
  expect(mockCreate.mock.calls[1][0].wordVerifier).toBeTruthy();
  expect(mockReport).not.toHaveBeenCalled();
});

it("asks only for vowels, and only where it was asked to", async () => {
  mockStart.mockClear();
  await (await E.listen(ayah, () => undefined, undefined, { vowels: true })).stop();
  await (await E.listen(ayah, () => undefined)).stop();
  expect(mockStart.mock.calls[0][1]).toMatchObject({ pronunciation: { classes: ["short_vowel", "letter"] } });
  expect(mockStart.mock.calls[1][1]).not.toHaveProperty("pronunciation");
});

it("a microphone that does not open is passed on", async () => {
  mockMic = async () => Promise.reject(new Error("no mic"));
  await expect(E.listen(ayah, () => undefined)).rejects.toThrow("no mic");
});

it("goes on with Tilawa's own verifier when ours cannot be opened", async () => {
  jest.resetModules();
  mockOpen.mockRejectedValueOnce(new Error("no memory"));
  mockCreate.mockClear();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const again = require("./engine") as typeof import("./engine");
  await again.loadEngine();
  expect(mockCreate.mock.calls[0][0].wordVerifier).toBeUndefined();
  expect(again.hearsVowels()).toBe(true);
});
