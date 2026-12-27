/*
  The phone's side of search when the server cannot answer (owner, 18 Dec):
  a failure is told apart from an empty answer and is never kept, and the
  line above the results says what happened, calmly.
*/
import { askFailureLine, failureForStatus, worthRetry } from "./askFailure";

type Remote = typeof import("./remote");
function load(api = "https://durus.test/api/v1"): Remote {
  process.env.EXPO_PUBLIC_QURAN_API = api;
  let r: Remote | null = null;
  jest.isolateModules(() => {
    r = require("./remote") as Remote;
  });
  return r!;
}
const reply = (status: number, body: unknown) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body });
const PLACES = { line: "Places on courage", results: [{ ref: "3:173", reason: "a" }], vetted: true, ayahsFirst: true };

describe("what the search line says when the AI part did not answer", () => {
  test("each failure has a short line, with and without results of the app's own", () => {
    expect(askFailureLine("busy", false)).toBe("Search is busy right now. Try again in a moment.");
    expect(askFailureLine("busy", true)).toBe("Search is busy right now. Here is what the app has on its own.");
    expect(askFailureLine("limited", false)).toBe("Too many searches just now. Try again in a little while.");
    expect(askFailureLine("offline", false)).toBe("No connection. Surah names and ayahs like 2:255 still work.");
    expect(askFailureLine("slow", false)).toBe("This is taking longer than usual. Try again in a moment.");
    for (const why of ["busy", "limited", "offline", "slow"] as const)
      for (const found of [true, false]) {
        const line = askFailureLine(why, found);
        expect(line).not.toMatch(/nothing found/i);
        expect(line).not.toContain("\u2014");
        expect(line.length).toBeLessThan(80);
      }
  });

  test("429 is too many searches; every other reply that is not OK is busy", () => {
    expect(failureForStatus(429)).toBe("limited");
    for (const s of [500, 502, 503, 504, 403, 404]) expect(failureForStatus(s)).toBe("busy");
  });

  test("only a dropped connection or a server hiccup is tried again, never busy or too many", () => {
    expect(worthRetry("offline")).toBe(true);
    expect(worthRetry("busy", 502)).toBe(true);
    expect(worthRetry("busy", 504)).toBe(true);
    expect(worthRetry("busy", 503)).toBe(false);
    expect(worthRetry("limited", 429)).toBe(false);
    expect(worthRetry("slow")).toBe(false);
  });
});

describe("asking the server from the phone", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  test("busy, too many and offline are failures, not empty answers, and nothing is kept", async () => {
    const r = load();
    global.fetch = jest.fn(() => reply(503, { error: "busy" })) as unknown as typeof fetch;
    expect(await r.askQuranResult("how to be brave tonight")).toEqual({ answer: null, failed: "busy", status: 503 });
    global.fetch = jest.fn(() => reply(429, { error: "slow_down" })) as unknown as typeof fetch;
    expect(await r.askQuranResult("how to be brave tonight")).toEqual({ answer: null, failed: "limited", status: 429 });
    global.fetch = jest.fn(() => Promise.reject(new TypeError("Network request failed"))) as unknown as typeof fetch;
    expect(await r.askQuranResult("how to be brave tonight")).toEqual({ answer: null, failed: "offline", status: undefined });
    expect(r.askedBefore("how to be brave tonight")).toBeNull();
    /* The old call still answers null for a failure. */
    expect(await r.askQuran("how to be brave tonight")).toBeNull();
  });

  test("a reply that is not an answer is busy, not nothing found", async () => {
    const r = load();
    global.fetch = jest.fn(() => reply(200, { error: "oops" })) as unknown as typeof fetch;
    expect((await r.askQuranResult("how to be brave tonight")).failed).toBe("busy");
  });

  test("a true empty answer is an answer, with no failure", async () => {
    const r = load();
    global.fetch = jest.fn(() => reply(200, { line: "", results: [] })) as unknown as typeof fetch;
    expect(await r.askQuranResult("best pizza near me")).toEqual({ answer: { line: "", results: [] } });
  });

  test("an answer with places is kept, so the same search needs no network", async () => {
    const r = load();
    const f = jest.fn(() => reply(200, PLACES));
    global.fetch = f as unknown as typeof fetch;
    expect((await r.askQuranResult("how to be brave tonight")).answer?.results).toHaveLength(1);
    expect(String((f.mock.calls[0] as unknown[])[0])).toContain("&v=3");
    expect(r.askedBefore("how to be brave tonight")?.results).toHaveLength(1);
    global.fetch = jest.fn(() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    expect((await r.askQuranResult("How to be brave tonight?")).answer?.results).toHaveLength(1);
  });

  test("places the server's checker could not read are shown once and not kept", async () => {
    const r = load();
    const f = jest.fn(() => reply(200, { ...PLACES, vetted: undefined, unchecked: true }));
    global.fetch = f as unknown as typeof fetch;
    expect((await r.askQuranResult("how to be brave tonight")).answer?.results).toHaveLength(1);
    expect(r.askedBefore("how to be brave tonight")).toBeNull();
    await r.askQuranResult("how to be brave tonight");
    expect(f).toHaveBeenCalledTimes(2);
  });

  test("the bundled Day of Judgement answer (whole surahs only) is not used: the server is asked for ayahs", async () => {
    const r = load();
    await r.warmAsked();
    expect(r.askedBefore("day of judgement")).toBeNull();
    const ayahs = { line: "On that day", results: [{ ref: "99:6-8", reason: "a" }, { ref: "99", reason: "b" }], vetted: true, ayahsFirst: true };
    global.fetch = jest.fn(() => reply(200, ayahs)) as unknown as typeof fetch;
    expect((await r.askQuranResult("day of judgement")).answer?.results.map((x) => x.ref)).toEqual(["99:6-8", "99"]);
    expect(r.askedBefore("day of judgement")?.results[0].ref).toBe("99:6-8");
  });

  test("and when the server cannot be reached, the bundled one still shows rather than nothing", async () => {
    const r = load();
    global.fetch = jest.fn(() => reply(503, { error: "busy" })) as unknown as typeof fetch;
    const out = await r.askQuranResult("day of judgement");
    expect(out.failed).toBeUndefined();
    expect(out.answer?.results.map((x) => x.ref)).toContain("99");
  });

  test("a bundled answer that led with a whole surah now leads with its ayahs, and is the same object each time", async () => {
    const r = load();
    await r.warmAsked();
    const a = r.askedBefore("anxiety");
    expect(a?.results[0].ref).toContain(":");
    expect(a?.results.some((x) => !x.ref.includes(":"))).toBe(true);
    expect(r.askedBefore("anxiety")).toBe(a);
  });

  test("a surah asked for by name keeps its bundled answer", async () => {
    const r = load();
    await r.warmAsked();
    expect(r.askedBefore("surah kahf")?.results[0].ref).toBe("18");
    expect(r.askedBefore("the three quls")?.results.map((x) => x.ref)).toEqual(["112", "113", "114"]);
  });

  test("Show more that fails leaves the button to try again, and never throws", async () => {
    const r = load();
    global.fetch = jest.fn(() => reply(503, { error: "busy" })) as unknown as typeof fetch;
    expect(await r.askMore("how to be brave tonight", ["3:173"])).toBeNull();
  });
});

describe("an older whole-surah answer while the server is slow", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  test("shows after a few seconds instead of waiting out the whole search", async () => {
    const r = load();
    await r.warmAsked();
    jest.useFakeTimers();
    global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
    const p = r.askQuranResult("day of judgement");
    await jest.advanceTimersByTimeAsync(6100);
    const out = await p;
    expect(out.failed).toBeUndefined();
    expect(out.answer?.results.map((x) => x.ref)).toContain("99");
  });

  test("an answer kept by an older version though the checker had failed is dropped on load", async () => {
    const AsyncStorage = require("@react-native-async-storage/async-storage") as { setItem: (k: string, v: string) => Promise<void> };
    const now = Date.now();
    await AsyncStorage.setItem(
      "durus:asked3",
      JSON.stringify([
        ["how to be brave tonight", { line: "x", results: [{ ref: "9:40", reason: "a" }], unchecked: true }, now],
        ["how to be patient tonight", { line: "y", results: [{ ref: "2:153", reason: "b" }], vetted: true }, now],
      ]),
    );
    const r = load();
    await r.warmAsked();
    expect(r.askedBefore("how to be brave tonight")).toBeNull();
    expect(r.askedBefore("how to be patient tonight")?.results[0].ref).toBe("2:153");
  });
});
