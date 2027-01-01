import { ALL_FIVE, MOST_ALERTS, planAlerts } from "./alerts";
import type { Place } from "./times";

const place = { lat: 41.88, lng: -87.63, city: "Chicago", country: "US" } as unknown as Place;
const now = new Date(2027, 0, 1, 12, 0).getTime();

it("lays nine days of the five prayers, all ahead, in order, and never more", () => {
  const all = planAlerts(place, "NorthAmerica" as never, "standard" as never, ALL_FIVE, "adhan", now);
  expect(all).toHaveLength(MOST_ALERTS);
  expect(all.every((a, i) => a.at > now && (!i || a.at > all[i - 1].at))).toBe(true);
  expect(new Set(all.map((a) => a.at)).size).toBe(MOST_ALERTS);
});

it("only the prayers chosen; none chosen, none laid", () => {
  const some = planAlerts(place, "NorthAmerica" as never, "standard" as never, [0, 3], "phone", now);
  expect(new Set(some.map((a) => a.prayer))).toEqual(new Set([0, 3]));
  expect(planAlerts(place, "NorthAmerica" as never, "standard" as never, [], "phone", now)).toEqual([]);
});
