import { AWAY_DAYS, awayAt, reminderPage } from "@/lib/notifications";

import { awayNudge } from "./AwayReminder";

/* The nudge for someone away (owner, 25 Dec): three days on, early evening, naming what they were reading. */
describe("away nudge", () => {
  it("comes three days later at six in the evening", () => {
    const at = new Date(awayAt(new Date(2027, 0, 5, 9, 30).getTime()));
    expect(AWAY_DAYS).toBe(3);
    expect([at.getDate(), at.getHours(), at.getMinutes()]).toEqual([8, 18, 0]);
  });

  it("names the surah last read, at the pinned ayah if there is one, and opens it", () => {
    expect(awayNudge({ lastRead: { surah: 10, ayah: 4 } })).toEqual({ body: "Pick up Yunus where you left off, at ayah 4.", page: "/surah/10?ayah=4" });
    expect(awayNudge({ lastRead: { surah: 10, ayah: 4 }, pins: { 10: 9 } }).page).toBe("/surah/10?ayah=9");
    expect(awayNudge({ lastRead: null }).page).toBe("/home");
  });

  it("opens the page named in its identifier", () => {
    expect(reminderPage("durus-away|/surah/10?ayah=4")).toBe("/surah/10?ayah=4");
    expect(reminderPage("durus-away|")).toBe("/home");
  });
});
