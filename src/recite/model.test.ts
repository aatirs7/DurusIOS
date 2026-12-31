/*
  The model's files on the phone, with Tilawa v5's word verifier beside them.
  The SDK skips the verifier silently when it is not on the phone, so what
  these check is that it is fetched, and that the SDK is told it is there.
*/
const mockFiles = new Map<string, Uint8Array>();
jest.mock("expo-file-system", () => {
  const join = (p: unknown[]) => p.map((x) => (typeof x === "string" ? x : (x as { uri: string }).uri)).join("/");
  class Directory {
    uri: string;
    exists = true;
    constructor(...p: unknown[]) {
      this.uri = join(p);
    }
    create() {}
    delete() {}
  }
  class File {
    uri: string;
    constructor(...p: unknown[]) {
      this.uri = join(p);
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri)?.length ?? 0;
    }
    get parentDirectory() {
      return new Directory(this.uri.slice(0, this.uri.lastIndexOf("/")));
    }
    create() {
      mockFiles.set(this.uri, new Uint8Array());
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    async bytes() {
      return mockFiles.get(this.uri)!;
    }
    open() {
      const uri = this.uri;
      return { offset: 0, writeBytes: (b: Uint8Array) => void mockFiles.set(uri, new Uint8Array([...mockFiles.get(uri)!, ...b])), close: () => {} };
    }
  }
  return { Directory, File, Paths: { document: "file:///doc" } };
});
jest.mock("expo-crypto", () => ({ CryptoDigestAlgorithm: {}, digest: async () => new Uint8Array([0xab]).buffer }));
jest.mock("./native", () => ({ canRecite: () => true }));
jest.mock("@tilawa/core", () => ({
  DEFAULTS: { assetBase: "https://t/" },
  REFERENCE: { path: "ref.json", bytes: 3, sha256: "ab" },
  MODEL_REGISTRY: {
    tiers: [{ tier: "lite", id: "lite", version: "1", base: "m/", bytes: 5, sha256: "ab", manifest: { file: "model.onnx" } }],
    verifier: { id: "v5", version: "1", base: "v/", file: "model.onnx", bytes: 4, sha256: "ab" },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const M = require("./model") as typeof import("./model");
const asked: string[] = [];
let down: string | null = null;
const idle = async () => {
  for (let i = 0; i < 60; i++) await new Promise((r) => setTimeout(r, 0));
};
beforeEach(() => {
  globalThis.fetch = jest.fn(async (url: string, o: { headers: { Range: string } }) => {
    asked.push(url);
    if (url === down) throw new Error("offline");
    const [a, b] = o.headers.Range.match(/\d+/g)!.map(Number);
    return { status: 206, arrayBuffer: async () => new Uint8Array(b - a + 1).buffer };
  }) as unknown as typeof fetch;
});

it("fetches the verifier after the model, once", async () => {
  expect(M.storedBytes("v5@1/model.onnx")).toBeNull();
  M.syncModel();
  await idle();
  expect(asked).toEqual(["https://t/ref.json", "https://t/m/model.onnx", "https://t/v/model.onnx"]);
  expect(M.storedBytes("lite@1/model.onnx")).toBe(5);
  expect(M.storedBytes("v5@1/model.onnx")).toBe(4);
  expect(M.pathFor("v5@1/model.onnx")).toBe("/doc/tilawa-v3/v5@1/model.onnx");
  M.syncModel();
  await idle();
  expect(asked).toHaveLength(3);
});

it("a phone that already has the model gets the verifier alone; until then the model is ready without it", async () => {
  asked.length = 0;
  for (const k of mockFiles.keys()) if (k.includes("v5@1")) mockFiles.delete(k);
  expect(M.modelState().kind).toBe("ready");
  expect(M.storedBytes("v5@1/model.onnx")).toBeNull();
  M.syncModel();
  await idle();
  expect(asked).toEqual(["https://t/v/model.onnx"]);
  expect(M.storedBytes("v5@1/model.onnx")).toBe(4);
  expect(M.storedBytes("something/else")).toBeNull();
});

it("takes the copy when a file is gone from Tilawa's own address, and gives up only when it is nowhere", async () => {
  jest.useFakeTimers();
  const sum = "532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a";
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const tier = (require("@tilawa/core") as { MODEL_REGISTRY: { tiers: { sha256: string }[] } }).MODEL_REGISTRY.tiers[0];
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Crypto = require("expo-crypto") as { digest: unknown };
  const plain = Crypto.digest;
  Crypto.digest = async (_: unknown, b: Uint8Array) => (b.length === 5 ? Uint8Array.from(sum.match(/../g)!.map((x) => parseInt(x, 16))).buffer : new Uint8Array([0xab]).buffer);
  tier.sha256 = sum;
  const ok = globalThis.fetch;
  const run = async (gone: (u: string) => boolean) => {
    M.removeModel();
    mockFiles.clear();
    asked.length = 0;
    globalThis.fetch = (async (u: string, o: never) => (gone(u) ? (asked.push(u), { status: 404 }) : ok(u, o))) as unknown as typeof fetch;
    const done = M.downloadModel().then(() => "ready", (e: Error) => e.message);
    await jest.advanceTimersByTimeAsync(60000);
    return done;
  };
  const ours = "https://github.com/aatirs7/DurusIOS/releases/download/tilawa-v3-copy/tilawa-v3-lite-c16-l256-int8.onnx";
  expect(await run((u) => u === "https://t/m/model.onnx")).toBe("ready");
  expect(asked.filter((u) => u.endsWith(".onnx"))).toEqual(["https://t/m/model.onnx", ours]);
  /* Ours gone too: someone else's, pinned to one version. */
  expect(await run((u) => u === "https://t/m/model.onnx" || u === ours)).toBe("ready");
  expect(asked.filter((u) => u.endsWith(".onnx"))).toEqual(["https://t/m/model.onnx", ours, expect.stringMatching(/^https:\/\/huggingface\.co\/.*\/resolve\/[0-9a-f]{40}\//)]);
  expect(M.modelState().kind).toBe("ready");
  expect(await run((u) => u.endsWith(".onnx"))).toMatch(/kept dropping/);
  expect(M.modelState().kind).toBe("error");
  Crypto.digest = plain;
  tier.sha256 = "ab";
  jest.useRealTimers();
});
