import { Platform } from "react-native";

import { lessonLabel } from "@/engine/books";
import { activeSlots } from "@/engine/reminders";
import { nextBuild } from "@/lib/nextBuild";
import { alertWords, type AlertSound, type PrayerAlert } from "@/prayer/alerts";

/*
  Local notifications only. No push, no VAPID, no server, no cron.

  Loaded lazily and defensively so a JS-only OTA update landing on a binary that
  predates the dependency degrades to "not scheduled" rather than crashing
  Settings. That is not hypothetical here: this whole module ships over the air.
*/
type NotificationsModule = typeof import("expo-notifications");
let cached: NotificationsModule | null | undefined;

function load(): NotificationsModule | null {
  if (cached !== undefined) return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require("expo-notifications") as NotificationsModule;
  } catch {
    cached = null;
  }
  return cached;
}

export function remindersAvailable(): boolean {
  return load() !== null;
}

/*
  Show reminders even when Durus is the app in front.

  iOS delivers a notification to a foregrounded app silently and hands it to the
  delegate instead of drawing a banner. Without a handler saying otherwise,
  "Send a test reminder" appeared to do nothing at all unless the phone was
  locked first - which is why the button had to tell people to lock their phone,
  a thing no other app asks. Every OS-level setting still applies on top of
  this; it only declines the silent-while-foregrounded default.

  Registered lazily on first use rather than at import, so a JS-only update
  landing on a binary that predates expo-notifications still degrades to "not
  scheduled" rather than crashing at module scope.
*/
let handlerSet = false;
function ensureHandler(N: NotificationsModule) {
  if (handlerSet) return;
  handlerSet = true;
  try {
    N.setNotificationHandler({
      handleNotification: async (n) => ({
        shouldShowBanner: true,
        shouldShowList: true,
        /* No sound and no badge, the same as the scheduled ones. A reminder is
           a nudge, not an alarm, and a badge is a count the app would then be
           editorialising with. A prayer alert sounds here as it does outside. */
        shouldPlaySound: !!n?.request?.identifier?.startsWith(PRAYER) && !n.request.identifier.endsWith("-none"),
        shouldSetBadge: false,
      }),
    });
  } catch {
    /* An older expo-notifications with a different handler shape must not stop
       anything being scheduled. */
  }
}

/*
  Permission is requested ONLY from an explicit toggle, never on screen entry.
  iOS gives exactly one chance, and spending it on a screen the user was merely
  passing through means the reminder can never be offered again.
*/
export async function requestPermission(): Promise<boolean> {
  const N = load();
  if (!N) return false;
  try {
    /* Android 13 only shows its permission question once the app has a channel, so the channel comes first there. */
    if (Platform.OS === "android") await ensureChannel(N);
    const existing = await N.getPermissionsAsync();

    if (existing.granted) return true;
    if (!existing.canAskAgain) return false;
    return (await N.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

const CHANNEL = "reminders";

async function ensureChannel(N: NotificationsModule) {
  ensureHandler(N);
  if (Platform.OS !== "android") return;
  try {
    await N.setNotificationChannelAsync(CHANNEL, {
      name: "Reminders",
      importance: N.AndroidImportance.DEFAULT,
      sound: null,
    });
  } catch {
    /* An unavailable channel must not stop the iOS path. */
  }
}

const WEDNESDAY = 3;

export type SlotPlan = {
  /* Hour of the day, 0-23, in the device's own local time. */
  hour: number;
  body: string;
  /* Set only for the weekly class nudge; absent means every day. */
  weekday?: number;
  /* Keeps the adhkar nudge's identifier apart from a review slot at the same hour. */
  kind?: "adhkar";
};

/* Once, on one day: memorized surahs due to be revised (planRevisions). */
export type DatedPlan = { at: number; body: string };

/*
  The next surahs whose month of credit runs out (src/quran/credit.ts; owner,
  17 Dec: it should ask for them again). On the day, and once more two days
  before they are lost. `days`: from comingDue, with the surahs' names.
*/
export function planRevisions(days: { day: number; lost: number; names: string[] }[], hour: number, now: number): DatedPlan[] {
  const on = (t: number, back: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, hour).getTime();
  };
  const out: DatedPlan[] = [];
  for (const d of days) {
    const what = d.names.length === 1 ? d.names[0] : d.names.length === 2 ? d.names.join(" and ") : `${d.names[0]}, ${d.names[1]} and others`;
    const it = d.names.length === 1 ? "it" : "them";
    out.push({ at: on(d.day, 0), body: `Time to revise ${what}. Recite ${it} from memory to keep ${it}.` });
    out.push({ at: on(d.lost, 2), body: `Two days left to revise ${what}.` });
  }
  return out.filter((p) => p.at > now).sort((a, b) => a.at - b.at).slice(0, 8);
}

/*
  Only the fields the plan actually reads. Deliberately NOT engine
  ReminderConfig: that type still carries lastNotifiedOn and lastNotifiedHour,
  which belonged to a design where the app decided each morning whether a slot
  had earned a notification. It no longer makes that judgement.
*/
export type ReminderSettings = {
  remindersOn: boolean;
  reminderHour: number;
  secondReminderOn: boolean;
  reminderHour2: number;
  classDayReminder: boolean;
  currentLesson: number;
  /* The highest book lesson on the phone, so the class nudge names the book
     once there is more than one. Left out, the lesson number decides. */
  highestLesson?: number;
  /* The morning adhkar nudge. Independent of the review reminders. */
  adhkarReminder?: boolean;
};

/* Until prayer times exist, the adhkar nudge sits at a fixed early hour. */
export const ADHKAR_HOUR = 6;

/*
  Turns the settings into a small set of repeating triggers.

  A reminder is a time the user picked to sit down and study, not a report on
  the queue. An earlier version consulted the due count and stayed silent on a
  clear day, which meant scheduling a rolling window of one-shot triggers and
  re-planning after every session, because a DAILY trigger cannot ask a
  question. Dropping the condition drops all of that: two repeating triggers
  survive being offline, being force quit, and being left alone for a month, and
  none of it depends on the app having run recently.

  Pure, so it is testable without the native module.
*/
export function planReminders(config: ReminderSettings): SlotPlan[] {
  const adhkar: SlotPlan[] = config.adhkarReminder ? [{ hour: ADHKAR_HOUR, body: "Morning adhkar.", kind: "adhkar" }] : [];
  if (!config.remindersOn) return adhkar;

  const slots = activeSlots({ ...config, lastNotifiedOn: null, lastNotifiedHour: null });

  const plans: SlotPlan[] = slots.map((hour) => ({
    hour,
    /* Copy rules: no exclamation, no superlative, second person, no praise and
       no count - a number here would be a claim about the queue, which is the
       thing this no longer knows. */
    body: "Time to revise.",
  }));

  /*
    The class nudge is a different kind of thing: weekly, tied to the lesson
    rather than the schedule, and it says what to do rather than that it is
    time. It rides at the first slot's hour so it never arrives at an hour the
    user did not choose.
  */
  if (config.classDayReminder) {
    plans.push({
      hour: slots[0] ?? config.reminderHour,
      weekday: WEDNESDAY,
      body: `Add today's words from ${lessonLabel(config.currentLesson, config.highestLesson ?? config.currentLesson)}`,
    });
  }

  return [...adhkar, ...plans];
}

const PREFIX = "durus-slot-";
/* A prayer alert: durus-prayer-<which>-<when>-<sound>. The identifier says all there is to it, so one already waiting is left alone. */
const PRAYER = "durus-prayer-";
const TEST = "-test";

/* The page a reminder is about, from its identifier (so reminders scheduled by older versions work too). Null: the app just opens. */
export function reminderPage(identifier: string): string | null {
  if (identifier.startsWith(AWAY)) return identifier.slice(AWAY.length) || "/home";
  if (identifier.startsWith(PRAYER)) return "/barakah";
  return identifier.startsWith(`${PREFIX}adhkar`) ? "/adhkar/morning" : identifier.startsWith(`${PREFIX}again`) ? "/map" : null;
}

/*
  A nudge for someone who has been away (owner, 25 Dec: "if it's been a
  while since they opened the app send a targeted notification"). Laid
  down each time Durus goes to the background, for AWAY_DAYS later in the
  early evening, and taken off each time it comes back, so it only ever
  arrives after that long away. It names what they were reading and opens
  it. Only for those who already allowed notifications: permission is never
  asked for here.
*/
const AWAY = "durus-away|";
export const AWAY_DAYS = 3;
const AWAY_HOUR = 18;

export function awayAt(now: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + AWAY_DAYS, AWAY_HOUR, 0, 0).getTime();
}

export async function scheduleAway(body: string, page: string, now = Date.now()): Promise<boolean> {
  const N = load();
  if (!N) return false;
  try {
    if (!(await N.getPermissionsAsync()).granted) return false;
    await cancelAway();
    await ensureChannel(N);
    await N.scheduleNotificationAsync({
      identifier: `${AWAY}${page}`,
      content: { title: "Durus", body, sound: false },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: awayAt(now), channelId: Platform.OS === "android" ? CHANNEL : undefined },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelAway(): Promise<void> {
  const N = load();
  if (!N) return;
  try {
    const all = await N.getAllScheduledNotificationsAsync();
    for (const r of all) if (r.identifier.startsWith(AWAY)) await N.cancelScheduledNotificationAsync(r.identifier);
  } catch {
    /* The next one replaces it. */
  }
}

/* Calls back with the page of a tapped reminder: the tap that launched the app, then any while it runs. Each tap once. */
export function onReminderTap(open: (page: string) => void): () => void {
  const N = load();
  if (!N) return () => {};
  let last = "";
  const take = (r: import("expo-notifications").NotificationResponse | null) => {
    if (!r) return;
    const id = r.notification.request.identifier;
    const tap = `${id}/${r.notification.date}`;
    if (tap === last) return;
    last = tap;
    try {
      /* Kept by the system until cleared, and would open the page again. */
      N.clearLastNotificationResponse();
    } catch {
      /* Already handled once above. */
    }
    const page = reminderPage(id);
    if (page) open(page);
  };
  try {
    const sub = N.addNotificationResponseReceivedListener(take);
    take(N.getLastNotificationResponse());
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

/*
  Cancels the reminders and lays down the new set, rather than a diff:
  reconciling two lists is how a reminder ends up scheduled twice. Two are left
  alone, since this runs every time Durus leaves the screen: the away nudge laid
  down in the same moment, and a test on its way, which leaving to look for it
  used to wipe (found by the Android walk, 28 Dec).

  These are REPEATING triggers, so this does not need to be called again on a
  schedule - only when the settings themselves change.
*/
export async function applyReminders(plans: SlotPlan[], dated: DatedPlan[] = []): Promise<boolean> {
  const N = load();
  if (!N) return false;

  try {
    for (const r of await N.getAllScheduledNotificationsAsync())
      if (!r.identifier.startsWith(AWAY) && !r.identifier.startsWith(PRAYER) && !r.identifier.endsWith(TEST)) await N.cancelScheduledNotificationAsync(r.identifier);
    if (plans.length === 0 && dated.length === 0) return true;

    await ensureChannel(N);

    for (const plan of plans) {
      await N.scheduleNotificationAsync({
        identifier: `${PREFIX}${plan.kind ?? ""}${plan.weekday ?? "d"}-${plan.hour}`,
        content: {
          title: "Durus",
          body: plan.body,
          /* No sound - this is a nudge, not an alarm. */
          sound: false,
        },
        trigger:
          plan.weekday === undefined
            ? {
                type: N.SchedulableTriggerInputTypes.DAILY,
                hour: plan.hour,
                minute: 0,
                channelId: Platform.OS === "android" ? CHANNEL : undefined,
              }
            : {
                type: N.SchedulableTriggerInputTypes.WEEKLY,
                /* expo-notifications counts weekdays from 1 = Sunday, while
                   Date#getDay counts from 0. WEDNESDAY is the getDay value. */
                weekday: plan.weekday + 1,
                hour: plan.hour,
                minute: 0,
                channelId: Platform.OS === "android" ? CHANNEL : undefined,
              },
      });
    }
    for (const plan of dated) {
      await N.scheduleNotificationAsync({
        identifier: `${PREFIX}again-${plan.at}`,
        content: { title: "Durus", body: plan.body, sound: false },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: plan.at, channelId: Platform.OS === "android" ? CHANNEL : undefined },
      });
    }
    return true;
  } catch {
    return false;
  }
}

/* The adhan's file, in the App Store build (app.json, expo-notifications). Older builds have only the phone's own sound. */
const ADHAN = "adhan.wav";
export const adhanAvailable = nextBuild;

/* Android keeps a sound with its channel for good, so each sound has its own. */
async function prayerChannel(N: NotificationsModule, sound: AlertSound): Promise<string | undefined> {
  if (Platform.OS !== "android") return undefined;
  const id = `prayer-${sound}`;
  await N.setNotificationChannelAsync(id, {
    name: sound === "adhan" ? "Prayer times, adhan" : sound === "phone" ? "Prayer times" : "Prayer times, silent",
    importance: sound === "none" ? N.AndroidImportance.DEFAULT : N.AndroidImportance.HIGH,
    sound: sound === "adhan" && adhanAvailable() ? ADHAN : sound === "none" ? null : "default",
  });
  return id;
}

function prayerRequest(N: NotificationsModule, a: PrayerAlert, channelId: string | undefined, seconds?: number): import("expo-notifications").NotificationRequestInput {
  return {
    identifier: `${PRAYER}${a.prayer}-${a.at}-${a.sound}`,
    content: {
      ...alertWords(a.prayer),
      sound: a.sound === "none" ? false : a.sound === "adhan" && adhanAvailable() ? ADHAN : "default",
      /* Comes through a Focus, where the build may ask for that; anyone can turn it off in iOS Settings. */
      ...(nextBuild() ? { interruptionLevel: "timeSensitive" as const } : {}),
    },
    trigger: seconds
      ? { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId }
      : { type: N.SchedulableTriggerInputTypes.DATE, date: a.at, channelId },
  };
}

let laying: Promise<boolean> = Promise.resolve(true);
/* The prayer alerts that should be waiting, and no others. One at a time: two at once could each take off what the other laid. */
export function applyPrayerAlerts(alerts: PrayerAlert[]): Promise<boolean> {
  return (laying = laying.then(() => layAlerts(alerts)));
}
async function layAlerts(alerts: PrayerAlert[]): Promise<boolean> {
  const N = load();
  if (!N) return false;
  try {
    const waiting = new Set((await N.getAllScheduledNotificationsAsync()).map((r) => r.identifier).filter((id) => id.startsWith(PRAYER) && !id.endsWith(TEST)));
    const wanted = new Map(alerts.map((a) => [`${PRAYER}${a.prayer}-${a.at}-${a.sound}`, a]));
    for (const id of waiting) if (!wanted.has(id)) await N.cancelScheduledNotificationAsync(id);
    const fresh = [...wanted].filter(([id]) => !waiting.has(id));
    if (fresh.length === 0) return true;
    ensureHandler(N);
    const channel = await prayerChannel(N, alerts[0].sound);
    for (const [, a] of fresh) await N.scheduleNotificationAsync(prayerRequest(N, a, channel));
    return true;
  } catch {
    return false;
  }
}

/* Settings: hear it, five seconds on. */
export async function sendTestAlert(sound: AlertSound, prayer = 3): Promise<boolean> {
  const N = load();
  if (!N || !(await requestPermission())) return false;
  try {
    ensureHandler(N);
    const channel = await prayerChannel(N, sound);
    const r = prayerRequest(N, { at: 0, prayer, sound }, channel, 5);
    await N.scheduleNotificationAsync({ ...r, identifier: `${PRAYER}${prayer}-0-${sound}${TEST}` });
    return true;
  } catch {
    return false;
  }
}

export async function cancelAllReminders(): Promise<void> {
  const N = load();
  if (!N) return;
  try {
    await N.cancelAllScheduledNotificationsAsync();
  } catch {
    /* Nothing useful to do; the next successful reschedule clears these. */
  }
}

/*
  Settings' "Send a test reminder", five seconds out. More useful than the web's
  "Test push" button, which only proved the server could reach you.

  Five seconds rather than immediately: a notification that arrives while the
  thumb is still on the button is easy to miss, and the delay also demonstrates
  that these are scheduled rather than sent.
*/
export async function sendTestReminder(kind?: "adhkar"): Promise<boolean> {
  const N = load();
  if (!N) return false;
  if (!(await requestPermission())) return false;
  try {
    await ensureChannel(N);
    await N.scheduleNotificationAsync({
      /* The adhkar one (Preview prompts) opens the adhkar when tapped, as the morning one does. */
      identifier: `${PREFIX}${kind ?? ""}${TEST}`,
      content: { title: "Durus", body: kind ? "Morning adhkar." : "This is what a reminder looks like.", sound: false },
      trigger: {
        type: N.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        channelId: Platform.OS === "android" ? CHANNEL : undefined,
      },
    });
    return true;
  } catch {
    return false;
  }
}
