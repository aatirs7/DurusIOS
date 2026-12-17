import AsyncStorage from "@react-native-async-storage/async-storage";

import { noteUseDay, shouldAsk } from "./rating";

const day = (d: number) => new Date(2026, 11, d, 12).getTime();

describe("rating prompt", () => {
  beforeEach(() => AsyncStorage.clear());

  it("waits for three days of use, then not again for four months", async () => {
    await noteUseDay(day(1));
    await noteUseDay(day(1));
    await noteUseDay(day(2));
    expect(await shouldAsk(day(2))).toBe(false);
    await noteUseDay(day(5));
    expect(await shouldAsk(day(5))).toBe(true);
    await AsyncStorage.mergeItem("durus:rating", JSON.stringify({ askedAt: day(5) }));
    expect(await shouldAsk(day(20))).toBe(false);
    expect(await shouldAsk(day(5) + 121 * 86_400_000)).toBe(true);
  });
});
