import * as SecureStore from "expo-secure-store";
import { AppState, Platform } from "react-native";

/*
  Clerk's session token cache.

  expo-secure-store is listed under "explicitly not wanted" in spec section 3,
  which was written when there was no account system at all. It comes back for
  this and nothing else: without a token cache Clerk signs the user out on every
  cold launch, which would destroy the offline-launch property section 2 calls
  "the one architectural decision".

  It is the Keychain rather than AsyncStorage because a session token is a
  credential.

  A token that cannot be read is not a token that is gone (2 Jan 2027). iOS
  refuses to read it while the phone is locked, which is when Durus may be
  woken in the background. It used to be deleted then, and answering "none"
  is as bad: Clerk takes the phone for a new one and saves over the token. So
  the answer waits until Durus is open, and nothing here ever deletes.
*/
/* Readable with the phone locked, once it has been unlocked since it started. Its own place, since iOS keeps an old entry's rule for good. */
const OPEN: SecureStore.SecureStoreOptions | undefined =
  Platform.OS === "ios" ? { keychainService: "durus-session", keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK } : undefined;
const TRIES = 4;
const AGAIN_MS = 250;

async function read(key: string): Promise<string | null> {
  if (!OPEN) return SecureStore.getItemAsync(key);
  return (await SecureStore.getItemAsync(key, OPEN)) ?? (await SecureStore.getItemAsync(key));
}

function opened(): Promise<void> {
  return new Promise((done) => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      sub.remove();
      done();
    });
  });
}

export const tokenCache = {
  async getToken(key: string): Promise<string | null> {
    for (let failed = 0; ; ) {
      try {
        return await read(key);
      } catch {
        if (AppState.currentState !== "active") {
          await opened();
          continue;
        }
        /* Open and still unreadable: signed out rather than stuck; the next sign in writes over it. */
        if (++failed >= TRIES) return null;
        await new Promise((r) => setTimeout(r, AGAIN_MS));
      }
    }
  },

  async saveToken(key: string, value: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(key, value, OPEN);
    } catch {
      /* Worst case the user signs in again next launch. */
    }
  },
};
