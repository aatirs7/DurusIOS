import { useAuth } from "@clerk/clerk-expo";
import { File, Paths } from "expo-file-system";
import { useRouter } from "expo-router";
import { deleteDatabaseSync } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Alert, Platform, Share } from "react-native";

import { Switch } from "@/components/Switch";
import { Field } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { bootOnce, resetBootCache } from "@/data/boot";
import { DB_NAME, db, sqlite } from "@/data/client";
import { exportAll } from "@/data/export";
import { syncReminders } from "@/data/reminders";
import { getSettingsFor } from "@/data/settings";
import { refreshWordsKnown } from "@/data/words";
import { wipeAllTables } from "@/data/wipe";
import { setHapticsEnabled } from "@/lib/haptics";
import { backupLine } from "@/lib/platformWords";
import { saveCopy } from "@/lib/saveCopy";
import { noteSignedOutByHand } from "@/lib/signBack";
import { ago } from "@/quran/progress";
import { SettingsPage, syncLine, useSwitchColors } from "@/settings/kit";
import { clearDeviceStores } from "@/state/clear";
import { usePrefs } from "@/state/prefs";
import { useSession } from "@/state/session";
import { deleteAccount } from "@/sync/deleteAccount";
import { syncNow } from "@/sync/engine";
import { backupProgress, deleteBackup, useLastBackup } from "@/sync/progressBackup";

/* Settings, Account and backup: sync, sign out, backup, usage counts, export, and deleting the account. */
export default function AccountSettings() {
  const router = useRouter();
  const profileId = useSession((st) => st.activeProfileId);
  const resetSession = useSession((st) => st.reset);
  const setActiveProfile = useSession((st) => st.setActiveProfile);
  const sw = useSwitchColors();
  const backupOff = usePrefs((st) => st.backupOff);
  const setBackupOff = usePrefs((st) => st.setBackupOff);
  const lastBackup = useLastBackup();
  const usageOff = usePrefs((st) => st.usageOff) === true;
  const setUsageOffPref = usePrefs((st) => st.setUsageOff);
  const { isSignedIn, getToken, signOut } = useAuth();
  const token = isSignedIn ? getToken : undefined;
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [syncTick, setSyncTick] = useState(0);

  /*
    Server first, device second.

    If the request fails the local data is left exactly where it was and the
    user is told, because wiping the phone before the server agrees would leave
    someone whose signal dropped with nothing here and an account that still
    exists - the worst of both outcomes.

    Every table is emptied in place (src/data/wipe.ts) rather than the file
    deleted: "delete everything" that misses a table is worse than not
    offering it, and the open connection means no restart. Boot's own steps
    then run again (seed, device id, a fresh local profile), exactly as on a
    new install, and the app fades to the sign in screen (the owner, 14 Dec
    2026: the restart was a jolt).
  */
  const removeAccount = useCallback(async () => {
    setDeleting(true);
    try {
      const gone = await deleteAccount(getToken);
      if (!gone) {
        Alert.alert(
          "Could not delete your account",
          "Nothing has been removed. Check your connection and try again.",
        );
        return;
      }

      await signOut();
      let fresh: number | null = null;
      try {
        wipeAllTables({
          all: (q) => sqlite.getAllSync<{ name: string }>(q),
          exec: (q) => sqlite.execSync(q),
        });
        resetBootCache();
        const boot = bootOnce();
        if (boot.ok) fresh = boot.profileId;
      } catch {
        /* Fall through to the old way below. */
      }
      resetSession();
      clearDeviceStores();

      if (fresh !== null) {
        setActiveProfile(fresh);
        /* What launch does for a profile, done now for the new one: the old
           account's reminders are cancelled, the words-known cache and the
           haptics switch follow the fresh settings. */
        void syncReminders(db, fresh);
        try {
          refreshWordsKnown(db, fresh);
        } catch {
          /* Learn refreshes it on focus. */
        }
        setHapticsEnabled(getSettingsFor(db, fresh).hapticsEnabled);
        /* Nothing of the old app is left underneath: the sign in screen is the whole stack. */
        router.dismissAll();
        router.replace("/welcome?fade=1");
        return;
      }

      /* The in place wipe failed. The account is already gone from the server,
         which is the part that matters, so delete the file and start again. */
      try {
        sqlite.closeSync();
        deleteDatabaseSync(DB_NAME);
      } catch {
        /* Cleaned up by the migration path on the next launch. */
      }
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const Updates: typeof import("expo-updates") = require("expo-updates");
        await Updates.reloadAsync();
      } catch {
        router.dismissAll();
        router.replace("/onboarding");
      }
    } finally {
      setDeleting(false);
    }
  }, [getToken, signOut, router, resetSession, setActiveProfile]);

  if (profileId === null) return null;

  return (
    <SettingsPage title="Account and backup" fallback="/settings">
      <Group footer={isSignedIn ? syncLine(profileId, syncTick) : "Without an account, your progress can come back only on this phone. Sign in to take it to a new one."}>
        {isSignedIn ? (
          <>
            <LinkRow
              label={syncing ? "Syncing…" : "Sync now"}
              chevron={false}
              disabled={syncing}
              onPress={async () => {
                setSyncing(true);
                try {
                  await syncNow(getToken);
                } finally {
                  setSyncing(false);
                  setSyncTick((n) => n + 1);
                }
              }}
            />
            {/*
              AWAIT the sign out before navigating: navigating while it was in
              flight landed on a welcome screen that still saw a session and
              bounced straight back into the app.
            */}
            <LinkRow
              label="Sign out"
              tone="clay"
              chevron={false}
              onPress={() =>
                Alert.alert("Sign out?", "Your progress stays on this phone and syncs again when you sign back in.", [
                  { text: "Stay", style: "cancel" },
                  {
                    text: "Sign out",
                    style: "destructive",
                    onPress: () => {
                      void (async () => {
                        await noteSignedOutByHand();
                        await signOut();
                        /* Off this page first, so Welcome replaces Settings as it did
                           when sign out lived there, and a back swipe does not land
                           on a signed out Settings. */
                        if (router.canDismiss()) router.dismiss();
                        router.replace("/welcome");
                      })();
                    },
                  },
                ])
              }
            />
          </>
        ) : (
          <LinkRow label="Sign in" onPress={() => router.push("/sign-in")} />
        )}
      </Group>

      <Group title="Your data">
        {/* Progress backup (src/sync/progressBackup.ts). */}
        <Field
          label="Back up my progress"
          hint={
            backupOff
              ? "Off. Your marks are only on this phone."
              : `${backupLine(!!isSignedIn)}${lastBackup ? ` Backed up ${ago(lastBackup, Date.now())}.` : ""}`
          }
        >
          <Switch
            value={!backupOff}
            onValueChange={(on) => {
              if (on) {
                setBackupOff(false);
                void backupProgress(token);
                return;
              }
              Alert.alert("Turn off backup?", "The copy on the Durus server is deleted. Your marks stay on this phone.", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Turn off",
                  style: "destructive",
                  onPress: () => {
                    setBackupOff(true);
                    void deleteBackup(token).then((ok) => {
                      if (!ok) Alert.alert("Not deleted yet", "Durus could not reach its server. Turn backup on and off again when you are online.");
                    });
                  },
                },
              ]);
            }}
            trackColor={sw}
          />
        </Field>
        <Field label="Share usage counts" hint="How often each screen is opened, added up over every phone. No account, no device, nothing you type.">
          <Switch value={!usageOff} onValueChange={(on) => setUsageOffPref(!on)} trackColor={sw} />
        </Field>
        <LinkRow
          label={busy ? "Preparing…" : "Export my data"}
          hint="Every answer you have given, as a file"
          chevron={false}
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            try {
              const data = exportAll(db, profileId);
              /* A real .json file in cache (a copy on its way somewhere else), shared by file:// url. */
              const name = `durus-${new Date().toISOString().slice(0, 10)}.json`;
              const file = new File(Paths.cache, name);
              if (file.exists) file.delete();
              file.create();
              file.write(JSON.stringify(data, null, 2));
              /* Android's share sheet cannot carry a file: there it is saved to a folder the reader picks. */
              if (Platform.OS === "android") await saveCopy(file, "application/json");
              else await Share.share({ url: file.uri, title: name });
            } finally {
              setBusy(false);
            }
          }}
        />
      </Group>

      {/*
        Deleting the account (App Store 5.1.1(v)). Two confirmations, the second
        naming what goes, because it cannot be undone.
      */}
      {isSignedIn ? (
        <Group>
          <LinkRow
            label={deleting ? "Deleting…" : "Delete account"}
            tone="clay"
            chevron={false}
            disabled={deleting}
            onPress={() =>
              Alert.alert(
                "Delete your account?",
                "Your account and every answer you have given are removed from the server and from this phone. This cannot be undone.",
                [
                  { text: "Keep my account", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () =>
                      Alert.alert("Delete everything?", "There is no way to get this back. Export your data first if you want a copy.", [
                        { text: "Cancel", style: "cancel" },
                        { text: "Delete for good", style: "destructive", onPress: () => void removeAccount() },
                      ]),
                  },
                ],
              )
            }
          />
        </Group>
      ) : null}
    </SettingsPage>
  );
}
