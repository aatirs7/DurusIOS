import { Redirect } from "expo-router";
import { Platform, Switch } from "react-native";

import { showAlert } from "@/lib/alert";
import { Field, Stepper } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { db } from "@/data/client";
import { syncReminders } from "@/data/reminders";
import { remindersAvailable, sendTestReminder } from "@/lib/notifications";
import { hourLabel, reminderSwitch, SettingsPage, useSettingsConfig, useSwitchColors } from "@/settings/kit";
import { usePrefs } from "@/state/prefs";

/* Settings, Reminders: morning adhkar and the study reminder. */
export default function ReminderSettings() {
  const { profileId, config, patch } = useSettingsConfig();
  const sw = useSwitchColors();
  const adhkarReminder = usePrefs((st) => st.adhkarReminder);
  const setAdhkarReminder = usePrefs((st) => st.setAdhkarReminder);
  /* The web build has no reminders (src/lib/notifications.ts); the hub hides this page there. */
  if (Platform.OS === "web") return <Redirect href="/settings" />;
  if (!config) return null;

  return (
    <SettingsPage title="Reminders" fallback="/settings">
      <Group>
        <Field label="Morning adhkar" hint="Every day at 6:00 AM">
          <Switch
            value={adhkarReminder}
            disabled={!remindersAvailable()}
            onValueChange={reminderSwitch((on) => {
              setAdhkarReminder(on);
              if (profileId !== null) void syncReminders(db, profileId);
            })}
            trackColor={sw}
          />
        </Field>
      </Group>

      <Group>
        <Field label="Study reminder" hint="A time to sit down, once or twice a day">
          <Switch
            value={config.remindersOn}
            disabled={!remindersAvailable()}
            onValueChange={reminderSwitch((remindersOn) => patch({ remindersOn }))}
            trackColor={sw}
          />
        </Field>
        {config.remindersOn ? (
          <>
            <Field label="At">
              <Stepper value={config.reminderHour} min={5} max={22} format={hourLabel} onChange={(reminderHour) => patch({ reminderHour })} />
            </Field>
            <Field label="A second time">
              <Switch value={config.secondReminderOn} onValueChange={(secondReminderOn) => patch({ secondReminderOn })} trackColor={sw} />
            </Field>
            {config.secondReminderOn ? (
              <Field label="Second at">
                <Stepper value={config.reminderHour2} min={5} max={22} format={hourLabel} onChange={(reminderHour2) => patch({ reminderHour2 })} />
              </Field>
            ) : null}
            <Field label="Wednesday reminder" hint="A nudge midweek to add new words">
              <Switch value={config.classDayReminder} onValueChange={(classDayReminder) => patch({ classDayReminder })} trackColor={sw} />
            </Field>
          </>
        ) : null}
      </Group>

      <Group>
        <LinkRow
          label="Try a reminder now"
          chevron={false}
          onPress={async () => {
            const ok = await sendTestReminder();
            showAlert(
              ok ? "On its way" : "Could not schedule",
              ok ? "It will arrive in about five seconds." : "Notifications are not allowed for Durus. Turn them on in iOS Settings.",
            );
          }}
        />
      </Group>
    </SettingsPage>
  );
}
