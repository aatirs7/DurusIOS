import { applyReminders, scheduleAway, sendTestReminder, type SlotPlan } from "./notifications";

const mockSet = new Map<string, unknown>();
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DAILY: "daily", WEEKLY: "weekly", DATE: "date", TIME_INTERVAL: "timeInterval" },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: () => {},
  setNotificationChannelAsync: async () => null,
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ granted: true }),
  getAllScheduledNotificationsAsync: async () => [...mockSet.keys()].map((identifier) => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => void mockSet.delete(id),
  scheduleNotificationAsync: async (r: { identifier: string }) => {
    mockSet.set(r.identifier, r);
    return r.identifier;
  },
}));

const at = (hour: number): SlotPlan => ({ hour, body: "x" }) as SlotPlan;
beforeEach(() => mockSet.clear());

it("leaves a test on its way and the away nudge alone when the reminders are laid down again", async () => {
  await applyReminders([at(9)]);
  expect(await sendTestReminder()).toBe(true);
  expect(await scheduleAway("Pick up", "/home")).toBe(true);
  mockSet.set("left by an older Durus", {});
  await applyReminders([at(10)]);
  expect([...mockSet.keys()].sort()).toEqual(["durus-away|/home", "durus-slot--test", "durus-slot-d-10"]);
});

it("turning reminders off takes them all down", async () => {
  await applyReminders([at(9), at(20)]);
  await applyReminders([]);
  expect(mockSet.size).toBe(0);
});
