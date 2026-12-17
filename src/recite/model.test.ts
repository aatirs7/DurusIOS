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
