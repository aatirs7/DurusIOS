import { useAuth, useClerk } from "@clerk/clerk-expo";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { View } from "react-native";

import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { takeReturn } from "@/lib/webAuth";

/*
  Web only: Google or Apple sends the browser back here. Clerk finishes the
  sign in (or the new account), then the page the learner left from opens
  again: onboarding picks up at its last step, Welcome goes on to Search.
*/
export default function SsoCallback() {
  const clerk = useClerk();
  const { isLoaded } = useAuth();
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (!isLoaded || done.current) return;
    done.current = true;
    const back = takeReturn();
    const go = (to: string) => {
      const u = new URL(to, window.location.origin);
      /* Only ever a page on this site. */
      const path = u.origin === window.location.origin ? u.pathname + u.search : back;
      router.replace(path as never);
      return Promise.resolve();
    };
    clerk
      .handleRedirectCallback(
        {
          signInForceRedirectUrl: back,
          signUpForceRedirectUrl: back,
          signInUrl: back,
          signUpUrl: back,
          continueSignUpUrl: back,
        },
        go,
      )
      .catch(() => go(back));
  }, [isLoaded, clerk, router]);

  return (
    <Screen>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text color="inkSoft">Signing you in…</Text>
      </View>
    </Screen>
  );
}
