import { applyReminders, planReminders, planRevisions } from "@/lib/notifications";
import { comingDue } from "@/quran/credit";
import { SURAHS } from "@/quran/tanzil";
import { usePrefs } from "@/state/prefs";
import { statusNow, useQuranStatus } from "@/state/quranStatus";

import type { Db } from "./client";
import { highestBookLesson } from "./drills";
import { getSettingsFor } from "./settings";

/* Memorized surahs to be asked for again. These are dated, so they are laid down afresh on every open and on leaving. */
function revisions(hour: number) {
  const now = Date.now();
  const days = comingDue(statusNow(), useQuranStatus.getState().passedAt ?? {}, now).slice(0, 4);
  return planRevisions(days.map((d) => ({ day: d.day, lost: d.lost, names: d.surahs.map((n) => SURAHS[n - 1].en) })), hour, now);
}

/*
  Lays down the repeating reminders described by the current settings.

  Called when the settings change, and on foreground as a cheap way of healing
  a device whose scheduled set was cleared by the OS. It no longer consults the
  schedule: a reminder is a time the user picked to study, not a report on the
  queue, so there is nothing to ask the database and the triggers repeat on
  their own. See planReminders for why that condition went away.
*/
export async function syncReminders(db: Db, profileId: number) {
  const config = getSettingsFor(db, profileId);

  return applyReminders(
    planReminders({
      remindersOn: config.remindersOn,
      reminderHour: config.reminderHour,
      secondReminderOn: config.secondReminderOn,
      reminderHour2: config.reminderHour2,
      classDayReminder: config.classDayReminder,
      currentLesson: config.currentLesson,
      highestLesson: highestBookLesson(db),
      adhkarReminder: usePrefs.getState().adhkarReminder,
    }),
    config.remindersOn ? revisions(config.reminderHour) : [],
  );
}
