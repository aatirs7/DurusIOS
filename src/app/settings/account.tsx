import { useAuth, useUser } from "@clerk/clerk-expo";
import { File, Paths } from "@/lib/fs";
import { useRouter } from "expo-router";
import { deleteDatabaseSync } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Platform, Share } from "react-native";

import { showAlert } from "@/lib/alert";
import { Field } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { Text } from "@/components/Text";
import { bootOnce, resetBootCache } from "@/data/boot";
import { DB_NAME, db, sqlite } from "@/data/client";
import { exportAll } from "@/data/export";
import { syncReminders } from "@/data/reminders";
import { getSettingsFor } from "@/data/settings";
import { refreshWordsKnown } from "@/data/words";
import { wipeAllTables } from "@/data/wipe";
import { setHapticsEnabled } from "@/lib/haptics";
import { SettingsPage, syncLine } from "@/settings/kit";
import { clearDeviceStores } from "@/state/clear";
import { usePrefs } from "@/state/prefs";
import { useSession } from "@/state/session";
import { deleteAccount } from "@/sync/deleteAccount";
import { syncNow } from "@/sync/engine";

const WEB = Platform.OS === "web";
const HERE = WEB ? "in this browser" : "on this phone";

/* Web only: the export as a file the browser downloads. */
function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/* Settings, Account and data: sync, sign out, export, and deleting the account. */
export default function AccountSettings() {
  const router = useRouter();
  const profileId = useSession((st) => st.activeProfileId);
  const resetSession = useSession((st) => st.reset);
  const setActiveProfile = useSession((st) => st.setActiveProfile);
  const devTools = usePrefs((st) => st.devTools);
  const { isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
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
        showAlert(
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
    <SettingsPage title="Account and data" fallback="/settings">
      <Group title="Account" footer={isSignedIn ? syncLine(profileId, syncTick) : `Without an account your progress lives only ${HERE}.`}>
        {isSignedIn ? (
          <>
            <Field label="Signed in">
              <Text variant="label" color="inkSoft" numberOfLines={1} style={{ flexShrink: 1 }}>
                {user?.primaryEmailAddress?.emailAddress ?? ""}
              </Text>
            </Field>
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
                showAlert("Sign out?", `Your progress stays ${HERE} and syncs again when you sign back in.`, [
                  { text: "Stay", style: "cancel" },
                  {
                    text: "Sign out",
                    style: "destructive",
                    onPress: () => {
                      void (async () => {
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

      <Group title="Your data" footer="The export is everything this profile has answered, as a JSON file.">
        <LinkRow
          label={busy ? "Preparing…" : "Export all data"}
          chevron={false}
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            try {
              const data = exportAll(db, profileId);
              const name = `durus-${new Date().toISOString().slice(0, 10)}.json`;
              if (WEB) {
                downloadJson(name, data);
                return;
              }
              /* A real .json file in cache (a copy on its way somewhere else), shared by file:// url. */
              const file = new File(Paths.cache, name);
              if (file.exists) file.delete();
              file.create();
              file.write(JSON.stringify(data, null, 2));
              await Share.share({ url: file.uri, title: name });
            } finally {
              setBusy(false);
            }
          }}
        />
        {devTools ? <LinkRow label="Add cards from a pasted block" onPress={() => router.push("/paste")} /> : null}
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
              showAlert(
                "Delete your account?",
                `Your account and every answer you have given are removed from the server and from ${WEB ? "this browser" : "this phone"}. This cannot be undone.`,
                [
                  { text: "Keep my account", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () =>
                      showAlert("Delete everything?", "There is no way to get this back. Export your data first if you want a copy.", [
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
