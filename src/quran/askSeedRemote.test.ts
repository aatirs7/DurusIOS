import SEED from "./askSeed.json";
import { askQuran, askedBefore, flagAsk } from "./remote";

/* The bundled answers in remote.ts: instant, and a flagged question never falls back to them. */
const k = Object.keys(SEED)[0];

describe("seeded search answers", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it("answers a common search with no network", async () => {
    global.fetch = jest.fn(() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    expect(askedBefore(k)).toEqual((SEED as Record<string, unknown>)[k]);
    expect(await askQuran(`verses about ${k}`)).toEqual((SEED as Record<string, unknown>)[k]);
  });

  it("stops using the seed for a question flagged on this phone", async () => {
    global.fetch = jest.fn(() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    await flagAsk(k, "1:1");
    expect(askedBefore(k)).toBeNull();
  });
});
