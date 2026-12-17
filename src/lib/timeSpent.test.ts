import { STILL_MS, doingNow, look, save, setReciting, useReadingTime } from "./timeSpent";
import { useTimeSpent } from "@/state/timeSpent";
import { localToday } from "@/state/barakah";
import { renderHook } from "@testing-library/react-native";

let mockPlaying = false;
jest.mock("@/lib/recitation", () => ({ getRecitation: () => ({ playing: mockPlaying }) }));
jest.mock("expo-router", () => ({ useFocusEffect: (f: () => void) => jest.requireActual("react").useEffect(f, [f]) }));
const spent = () => useTimeSpent.getState().days[localToday()];

it("counts one thing at a time: reciting, then listening, then reading; and not a page left open", async () => {
  expect(doingNow(Date.now(), true)).toBeNull();
  const page = await renderHook(() => useReadingTime(1));
  const t = Date.now();
  expect(doingNow(t, true)).toBe("read");
  expect(doingNow(t, false)).toBeNull();
  expect(doingNow(t + STILL_MS + 1000, true)).toBeNull();
  mockPlaying = true;
  expect(doingNow(t + STILL_MS + 1000, false)).toBe("listen");
  setReciting(true);
  expect(doingNow(t, true)).toBe("recite");
  setReciting(false);
  mockPlaying = false;

  look(t, true);
  look(t + 5000, true);
  look(t + 10000, true);
  /* The phone slept for an hour: only a moment of it counts. */
  look(t + 10000 + 3600_000, true);
  save();
  expect(spent().read).toBeLessThanOrEqual(20);
  expect(spent().read).toBeGreaterThanOrEqual(10);
  await page.unmount();
  expect(doingNow(Date.now(), true)).toBeNull();
});
