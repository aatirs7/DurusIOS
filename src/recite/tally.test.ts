import { PHRASES, TOKENS, VOCAB } from "./dhikr";
import { countAloud } from "./tally";

/* The microphone, and a model that hears whatever it is told to. */
let mockHear: (s: Float32Array, rate: number) => void = () => undefined;
let mockEvent: (e: unknown) => void = () => undefined;
const mockMicStop = jest.fn(async () => undefined);
jest.mock("./mic", () => ({
  openMic: jest.fn(async (a: typeof mockHear, _l: unknown, e: typeof mockEvent) => {
    mockHear = a;
    mockEvent = e;
    return { stop: mockMicStop };
  }),
}));
/* The model's shape, as the real registry gives it (the bench reads the real one). */
jest.mock("@tilawa/core", () => ({ MODEL_REGISTRY: { tiers: [{ tier: "lite", manifest: { window: 45, shift: 32, states: [{ name: "a", shape: [1, 4], dtype: "float32" }, { name: "n", shape: [1], dtype: "int64" }] } }] } }));
jest.mock("./model", () => ({ modelPaths: () => ({ path: "model.onnx" }) }));
const mockSaying: string[] = [];
let mockFail = false;
const mockRelease = jest.fn(async () => undefined);
jest.mock("onnxruntime-react-native", () => {
  class Tensor {
    data: unknown;
    constructor(_type: string, data: unknown) {
      this.data = data;
    }
  }
  return {
    Tensor,
    InferenceSession: {
      create: async () => ({
        release: mockRelease,
        run: async (feeds: Record<string, unknown>) => {
          if (mockFail) throw new Error("no");
          const out: Record<string, unknown> = {};
          for (const k of Object.keys(feeds)) if (k !== "x") out[`new_${k}`] = feeds[k];
          const n = 8;
          const lp = new Float32Array(n * mockVocab()).fill(-9);
          for (let t = 0; t < n; t++) lp[t * mockVocab() + mockToken(mockSaying.shift() ?? " ")] = -0.01;
          out.log_probs = new Tensor("float32", lp);
          return out;
        },
      }),
    },
  };
});
const mockVocab = () => VOCAB;
const mockToken = (c: string) => (c === " " ? 0 : TOKENS.indexOf(c) + 1);
const line = PHRASES.find((p) => p.id === "takbir")!.sounds[0];
const settle = async () => {
  for (let k = 0; k < 12; k++) await new Promise((r) => setImmediate(r));
};

beforeEach(() => {
  mockSaying.length = 0;
  mockFail = false;
  mockRelease.mockClear();
  mockMicStop.mockClear();
});

describe("countAloud", () => {
  it.each([16000, 48000])("counts from a microphone at %i a second, and lets go of everything", async (rate) => {
    const said: string[] = [];
    const t = await countAloud(PHRASES, { said: (id) => said.push(id), trouble: () => said.push("trouble") });
    for (const c of `${line} `.repeat(5)) mockSaying.push(c, c);
    const frames = mockSaying.length;
    for (let k = 0; k < (frames * 0.04 + 1) * 10; k++) {
      mockHear(new Float32Array(rate / 10), rate);
      await settle();
    }
    await t.stop();
    await t.stop();
    expect(said).toEqual(Array(5).fill("takbir"));
    expect(mockMicStop).toHaveBeenCalledTimes(1);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  it("still counts one finished as it is stopped", async () => {
    const said: string[] = [];
    const t = await countAloud(PHRASES, { said: (id) => said.push(id), trouble: () => undefined });
    for (const c of line) mockSaying.push(c);
    mockHear(new Float32Array(4000), 16000);
    await t.stop();
    expect(said).toEqual(["takbir"]);
  });

  it("says so once when a call takes the microphone, and when the model fails", async () => {
    const why: string[] = [];
    let t = await countAloud(PHRASES, { said: () => undefined, trouble: (w) => why.push(w) });
    mockEvent({ kind: "interruption", type: "began" });
    mockEvent({ kind: "interruption", type: "began" });
    await t.stop();
    mockFail = true;
    t = await countAloud(PHRASES, { said: () => undefined, trouble: (w) => why.push(w) });
    mockHear(new Float32Array(16000), 16000);
    await settle();
    await t.stop();
    expect(why).toEqual(["interrupted", "failed"]);
    expect(mockRelease).toHaveBeenCalledTimes(2);
  });
});
