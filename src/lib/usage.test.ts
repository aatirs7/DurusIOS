import AsyncStorage from "@react-native-async-storage/async-storage";

import { count, dayOf, flushUsage, screenName, setUsageOff } from "./usage";

const D1 = new Date(2026, 11, 15, 10).getTime();
const D2 = new Date(2026, 11, 16, 9).getTime();
const tick = () => new Promise((r) => setTimeout(r, 0));

process.env.EXPO_PUBLIC_DURUS_API = "https://durus.space";

describe("usage", () => {
  it("names a kind of page, never which one", () => {
    expect(screenName("/surah/2")).toBe("screen:/surah/:n");
    expect(screenName("/adhkar/morning")).toBe("screen:/adhkar/:id");
    expect(screenName("/home")).toBe("screen:/home");
  });

  it("sends yesterday's counts once, with nothing else", async () => {
    const bodies: unknown[] = [];
    global.fetch = jest.fn(async (_u: string, init: { body: string }) => {
      bodies.push(JSON.parse(init.body));
      return { ok: true, status: 200 };
    }) as unknown as typeof fetch;
    await AsyncStorage.clear();
    setUsageOff(false);
    await flushUsage(D1);
    count("screen:/home", D1);
    count("screen:/home", D1);
    count("recite:start", D1);
    await tick();
    await flushUsage(D2);
    expect(bodies).toEqual([{ day: dayOf(D1), counts: { "screen:/home": 2, "recite:start": 1 } }]);
    await flushUsage(D2);
    expect(bodies).toHaveLength(1);
  });

  it("off sends nothing and drops the kept counts", async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    setUsageOff(true);
    count("screen:/home", D1);
    await flushUsage(D2);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem("durus:usage")).toBeNull();
    setUsageOff(false);
  });
});
