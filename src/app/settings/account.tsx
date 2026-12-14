import { useAuth, useUser } from "@clerk/clerk-expo";
import { File, Paths } from "expo-file-system";
import { useRouter } from "expo-router";
import { deleteDatabaseSync } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Alert, Share } from "react-native";

import { Field } from "@/components/Field";
import { Group, LinkRow } from "@/components/Group";
import { Text } from "@/components/Text";
import { DB_NAME, db, sqlite } from "@/data/client";
import { exportAll } from "@/data/export";
import { SettingsPage, syncLine } from "@/settings/kit";
import { clearDeviceStores } from "@/state/clear";
import { usePrefs } from "@/state/prefs";
import { useSession } from "@/state/session";
import { deleteAccount } from "@/sync/deleteAccount";
import { syncNow } from "@/sync/engine";

/* Settings, Account and data: sync, sign out, export, and deleting the account. */
export default function AccountSettings() {
  const router = useRouter();
  const profileId = useSession((st) => st.activeProfileId);
  const resetSession = useSession((st) => st.reset);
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

    The database file is deleted rather than its rows: reviews, card states,
    hearts, suspensions and settings are six tables plus a derived one, and
    "delete everything" that misses a table is worse than not offering it.
    Migrations and the seed run again on the next launch against a clean file.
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
      try {
        sqlite.closeSync();
        deleteDatabaseSync(DB_NAME);
      } catch {
        /* The account is already gone from the server, which is the part that
           matters. A file that would not close is cleaned up by the migration
           path on the next launch. */
      }
      resetSession();
      clearDeviceStores();
      /* The database was closed and deleted above and is only opened at launch,
         so start the app again rather than carry on with no database. */
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const Updates: typeof import("expo-updates") = require("expo-updates");
        await Updates.reloadAsync();
      } catch {
        router.replace("/onboarding");
      }
    } finally {
      setDeleting(false);
    }
  }, [getToken, signOut, router, resetSession]);

  if (profileId === null) return null;

  return (
    <SettingsPage title="Account and data" fallback="/settings">
      <Group title="Account" footer={isSignedIn ? syncLine(profileId, syncTick) : "Without an account your progress lives only on this phone."}>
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
                Alert.alert("Sign out?", "Your progress stays on this phone and syncs again when you sign back in.", [
                  { text: "Stay", style: "cancel" },
                  {
                    text: "Sign out",
                    style: "destructive",
                    onPress: () => {
                      void (async () => {
                        await signOut();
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
              /* A real .json file in cache (a copy on its way somewhere else), shared by file:// url. */
              const name = `durus-${new Date().toISOString().slice(0, 10)}.json`;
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
