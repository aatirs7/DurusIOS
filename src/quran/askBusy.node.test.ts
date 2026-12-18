/*
  Search when the models are out, down or slow (owner, 18 Dec: many more
  people searching at once). The server must say "busy" (503, never cached),
  never an empty "nothing found", never keep a failure, and never hang.
  Every test loads the server fresh, since it keeps who is resting in memory.
*/
type Ask = typeof import("../../server/ask");
type Handler = typeof import("../../server/handler");

const ENV = { GEMINI_API_KEY: "g", GROQ_API_KEY: "q" };
const Q = "tell me how to be brave tonight";
const PLACES = { line: "Places on courage", results: [{ ref: "3:173", reason: "Speaks of trust in the face of fear." }, { ref: "20:46", reason: "Tells Musa not to fear." }] };
const KEEP = { results: [{ n: 1, verdict: "keep", about: true, reason: "Speaks of trust." }, { n: 2, verdict: "keep", about: true, reason: "Speaks of courage." }], related: "" };

type Reply = { status?: number; body?: unknown; hang?: boolean };
/* `only`: one model by name answers differently from the rest of its kind. */
type Plan = { geminiFirst?: Reply; geminiVet?: Reply; groqFirst?: Reply; groqVet?: Reply; only?: Record<string, Reply> };
const calls: string[] = [];

/* Stands in for Gemini and Groq: each answers as the plan says, at once. */
function models(plan: Plan) {
  calls.length = 0;
  global.fetch = jest.fn((url: string, init: { body: string }) => {
    const body = JSON.parse(init.body) as { systemInstruction?: { parts: { text: string }[] }; messages?: { content: string }[]; model?: string };
    const gemini = String(url).includes("generativelanguage");
    const sys = gemini ? (body.systemInstruction?.parts[0].text ?? "") : (body.messages?.[0].content ?? "");
    const vet = sys.startsWith("You check search results");
    const key = `${gemini ? "gemini" : "groq"}${vet ? "Vet" : "First"}` as "geminiFirst" | "geminiVet" | "groqFirst" | "groqVet";
    calls.push(key);
    const r = (!vet && body.model ? plan.only?.[body.model] : undefined) ?? plan[key] ?? { status: 500 };
    if (r.hang) return new Promise(() => {});
    const status = r.status ?? 200;
    const text = JSON.stringify(r.body ?? {});
    const json = gemini ? { candidates: [{ content: { parts: [{ text }] } }] } : { choices: [{ message: { content: text } }] };
    return Promise.resolve({ ok: status < 400, status, json: async () => json, text: async () => "over the limit" });
  }) as unknown as typeof fetch;
}

function load(): { ask: Ask; handler: Handler } {
  let out: { ask: Ask; handler: Handler } | null = null;
  jest.isolateModules(() => {
    out = { ask: require("../../server/ask") as Ask, handler: require("../../server/handler") as Handler };
  });
  return out!;
}
const get = (h: Handler, q: string, ip = "1.1.1.1") => h.handle(new Request(`https://x/api/v1/quran/ask?q=${encodeURIComponent(q)}`, { headers: { "x-forwarded-for": ip } }), ENV);

describe("search when the models are out", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  test("Gemini over its limit: Groq answers, and the answer is checked and may be kept", async () => {
    models({ geminiFirst: { status: 429 }, geminiVet: { status: 429 }, groqFirst: { body: PLACES }, groqVet: { body: KEEP } });
    const { handler } = load();
    const res = await get(handler, Q);
    expect(res.status).toBe(200);
    const a = (await res.json()) as { results: { ref: string }[]; vetted?: boolean };
    expect(a.results.map((r) => r.ref)).toEqual(["3:173", "20:46"]);
    expect(a.vetted).toBe(true);
    expect(res.headers.get("cache-control")).toContain("s-maxage=86400");
  });

  test("Gemini out of prepaid balance (402) rests, and is not called again for the next search", async () => {
    models({ geminiFirst: { status: 402 }, geminiVet: { status: 402 }, groqFirst: { body: PLACES }, groqVet: { body: KEEP } });
    const { ask } = load();
    await ask.ask(Q, ENV);
    const before = calls.filter((c) => c.startsWith("gemini")).length;
    await ask.ask("another question about being brave", ENV);
    expect(calls.filter((c) => c.startsWith("gemini")).length).toBe(before);
  });

  test("every model over its limit: busy (503), never cached, never an empty answer", async () => {
    models({ geminiFirst: { status: 429 }, groqFirst: { status: 429 } });
    const { handler, ask } = load();
    await expect(ask.ask(Q, ENV)).rejects.toBeInstanceOf(ask.AskBusy);
    const res = await get(handler, Q);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "busy" });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("retry-after")).toBe("20");
  });

  test("the models are out and a single one says nothing: busy, not nothing found", async () => {
    models({ geminiFirst: { status: 503 }, groqFirst: { status: 429 }, only: { "openai/gpt-oss-20b": { body: { line: "", results: [] } } } });
    const { handler } = load();
    expect((await get(handler, Q)).status).toBe(503);
  });

  test("one model is out and the others agree there is nothing: a true empty answer", async () => {
    models({ geminiFirst: { status: 503 }, groqFirst: { body: { line: "", results: [] } } });
    const { handler } = load();
    const res = await get(handler, "best pizza near me tonight");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  test("every model answers and says nothing: a true empty answer, not kept", async () => {
    models({ geminiFirst: { body: { line: "", results: [] } }, groqFirst: { body: { line: "", results: [] } } });
    const { handler } = load();
    const res = await get(handler, "best pizza near me tonight");
    expect(res.status).toBe(200);
    expect(((await res.json()) as { results: unknown[] }).results).toEqual([]);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  test("no keys at all: busy, not a crash", async () => {
    models({});
    const { handler } = load();
    const res = await handler.handle(new Request(`https://x/quran/ask?q=${encodeURIComponent(Q)}`), {});
    expect(res.status).toBe(503);
  });

  test("the checker fails: the places show once, marked, kept nowhere, and the next search asks again", async () => {
    models({ geminiFirst: { body: PLACES }, geminiVet: { status: 429 }, groqFirst: { body: PLACES }, groqVet: { status: 429 } });
    const { handler } = load();
    const res = await get(handler, Q);
    expect(res.status).toBe(200);
    const a = (await res.json()) as { results: unknown[]; unchecked?: boolean; vetted?: boolean };
    expect(a.results).toHaveLength(2);
    expect(a.unchecked).toBe(true);
    expect(a.vetted).toBeUndefined();
    expect(res.headers.get("cache-control")).toBe("no-store");
    /* Not remembered: the models are asked again, and this time the check works. */
    models({ geminiFirst: { status: 500 }, groqFirst: { body: PLACES }, groqVet: { body: KEEP } });
    const again = await get(handler, Q);
    const b = (await again.json()) as { unchecked?: boolean; vetted?: boolean };
    expect(calls).toContain("groqFirst");
    expect(b.vetted).toBe(true);
    expect(b.unchecked).toBeUndefined();
    expect(again.headers.get("cache-control")).toContain("s-maxage");
  });

  test("an unchecked answer kept in the store is read by the checker before it is shown as checked, and is never matched to another question", async () => {
    models({ geminiFirst: { status: 500 }, groqFirst: { status: 500 }, groqVet: { body: KEEP }, geminiVet: { status: 500 } });
    const { ask } = load();
    const put = jest.fn(async () => {});
    const store = { get: async () => ({ ...PLACES, unchecked: true }), put };
    const a = await ask.ask(Q, ENV, store);
    expect(a.vetted).toBe(true);
    expect(a.unchecked).toBeUndefined();
    expect(calls.filter((c) => c.endsWith("First"))).toEqual([]);
    /* Near match: an unchecked neighbour is not reused. */
    models({ geminiFirst: { body: PLACES }, groqFirst: { body: PLACES }, groqVet: { body: KEEP }, geminiVet: { body: KEEP } });
    const fresh = load().ask;
    const near = jest.fn(async () => ({ q: "how to be brave", answer: { ...PLACES, results: [{ ref: "9:40", reason: "x" }] }, sim: 0.999 }));
    const b = await fresh.ask("tell me how to be brave", ENV, { get: async () => null, put: async () => {}, near });
    expect(b.results.map((r) => r.ref)).toEqual(["3:173", "20:46"]);
  });

  test("models that hang: the server gives up inside the app's wait and says busy", async () => {
    jest.useFakeTimers();
    models({ geminiFirst: { hang: true }, groqFirst: { hang: true } });
    const { ask } = load();
    const p = ask.ask(Q, ENV).then(
      () => "answered",
      (e: Error) => `${e.name}:${e.message}`,
    );
    await jest.advanceTimersByTimeAsync(11_100);
    expect(await p).toBe("AskBusy:ask_timeout");
  });

  test("a checker that hangs: the places come back unchecked, in time", async () => {
    jest.useFakeTimers();
    models({ geminiFirst: { body: PLACES }, groqFirst: { body: PLACES }, geminiVet: { hang: true }, groqVet: { hang: true } });
    const { ask } = load();
    const p = ask.ask(Q, ENV);
    await jest.advanceTimersByTimeAsync(6100);
    expect((await p).unchecked).toBe(true);
  });

  test("the same search by many people at once asks the models once", async () => {
    models({ geminiFirst: { body: PLACES }, geminiVet: { body: KEEP }, groqFirst: { body: PLACES }, groqVet: { body: KEEP } });
    const { ask } = load();
    const all = await Promise.all(Array.from({ length: 25 }, () => ask.ask(Q, ENV)));
    expect(all.every((a) => a.results.length === 2)).toBe(true);
    expect(calls.filter((c) => c.endsWith("First")).length).toBeLessThanOrEqual(2);
    expect(calls.filter((c) => c.endsWith("Vet")).length).toBeLessThanOrEqual(2);
  });

  test("too many searches from one address: 429 with a wait, never cached, and other addresses are not held up", async () => {
    models({ geminiFirst: { body: PLACES }, geminiVet: { body: KEEP }, groqFirst: { body: PLACES }, groqVet: { body: KEEP } });
    const { handler } = load();
    let last: Response | null = null;
    for (let i = 0; i < 21; i++) last = await get(handler, "i feel anxious", "9.9.9.9");
    expect(last!.status).toBe(429);
    expect(await last!.json()).toEqual({ error: "slow_down" });
    expect(last!.headers.get("cache-control")).toBe("no-store");
    expect(last!.headers.get("retry-after")).toBe("60");
    expect((await get(handler, "i feel anxious", "8.8.8.8")).status).toBe(200);
  });

  test("ready answers and plain words need no model: they still answer when every model is down", async () => {
    models({});
    const { handler } = load();
    const res = await get(handler, "i feel anxious");
    expect(res.status).toBe(200);
    const a = (await res.json()) as { results: { ref: string }[] };
    expect(a.results.length).toBeGreaterThan(0);
    /* Ayahs first: the whole surah this ready answer has comes last. */
    expect(a.results[a.results.length - 1].ref).toBe("94");
    expect(a.results[0].ref).toContain(":");
    expect(calls).toEqual([]);
  });
});

describe("whole surahs only, kept from before ayahs led", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });
  const AYAHS = { line: "On the Day of Judgement", results: [{ ref: "99:6-8", reason: "Describes people seeing their deeds." }, { ref: "21:47", reason: "Describes the scales." }, { ref: "99", reason: "Describes the earth shaking." }] };
  const KEEP3 = { results: [1, 2, 3].map((n) => ({ n, verdict: "keep", about: true, reason: "Describes that day." })), related: "" };

  test("the ready answer for the Day of Judgement is asked again for ayahs, and the new one is kept", async () => {
    models({ geminiFirst: { body: AYAHS }, geminiVet: { body: KEEP3 }, groqFirst: { body: AYAHS }, groqVet: { body: KEEP3 } });
    const { ask } = load();
    const put = jest.fn(async () => {});
    const a = await ask.ask("day of judgement", ENV, { get: async () => null, put });
    expect(a.results.map((r) => r.ref)).toEqual(["99:6-8", "21:47", "99"]);
    expect(a.ayahsFirst).toBe(true);
    expect(put).toHaveBeenCalledWith("day of judgement", expect.objectContaining({ ayahsFirst: true, vetted: true }));
  });

  test("with the models out, the old answer still shows", async () => {
    models({ geminiFirst: { status: 429 }, groqFirst: { status: 429 } });
    const { ask } = load();
    const a = await ask.ask("day of judgement", ENV);
    expect(a.results.map((r) => r.ref)).toEqual(["99", "101", "81", "82", "75"]);
  });

  test("a model that answers with whole surahs only sends the next model looking for ayahs", async () => {
    const SURAHS = { line: "On that day", results: [{ ref: "99", reason: "a" }, { ref: "101", reason: "b" }] };
    models({ geminiFirst: { body: SURAHS }, groqFirst: { body: AYAHS }, geminiVet: { body: KEEP3 }, groqVet: { body: KEEP3 } });
    const { ask } = load();
    const a = await ask.ask("what will happen to us when the hour comes", ENV);
    expect(a.results[0].ref).toBe("99:6-8");
  });

  test("a surah asked for by name keeps its whole surah first", async () => {
    const KAHF = { line: "Al-Kahf", results: [{ ref: "18:9-18", reason: "a" }, { ref: "18", reason: "b" }] };
    const KEEP2 = { results: [1, 2].map((n) => ({ n, verdict: "keep", about: true, reason: "Tells of the cave." })), related: "" };
    models({ geminiFirst: { body: KAHF }, groqFirst: { body: KAHF }, geminiVet: { body: KEEP2 }, groqVet: { body: KEEP2 } });
    const { ask } = load();
    const a = await ask.ask("al kahf", ENV);
    expect(a.results.map((r) => r.ref)).toEqual(["18", "18:9-18"]);
  });
});

describe("remaking an old whole-surah answer never holds a ready answer up", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
    jest.useRealTimers();
  });

  test("models that hang: the ready answer shows after a few seconds, and the next search does not wait at all", async () => {
    jest.useFakeTimers();
    models({ geminiFirst: { hang: true }, groqFirst: { hang: true } });
    const { ask } = load();
    const p = ask.ask("day of judgement", ENV);
    await jest.advanceTimersByTimeAsync(5100);
    expect((await p).results.map((r) => r.ref)).toEqual(["99", "101", "81", "82", "75"]);
    const n = calls.length;
    const again = await ask.ask("day of judgement", ENV);
    expect(again.results).toHaveLength(5);
    expect(calls.length).toBe(n);
  });

  test("Gemini resting: no remake is tried, the ready answer is instant", async () => {
    models({ geminiFirst: { status: 402 }, groqFirst: { status: 429 } });
    const { ask } = load();
    await ask.ask(Q, ENV).catch(() => null);
    const n = calls.length;
    expect((await ask.ask("day of judgement", ENV)).results).toHaveLength(5);
    expect(calls.length).toBe(n);
  });
});
