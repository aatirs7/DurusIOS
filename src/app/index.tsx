import { Redirect } from "expo-router";
import { useEffect, useMemo } from "react";

import { db } from "@/data/client";
import { activeAccount } from "@/data/session";
import { useSession } from "@/state/session";

/*
  A real index route that redirects, rather than conditional rendering in the
  layout. Keeps deep links working and keeps the layout tree stable across the
  onboarding boundary.

  The gate reads the LOCAL account table, not Clerk.

  Clerk's isLoaded can require a network round trip, and spec section 2 calls
  launching without one "the one architectural decision". The account row is
  written when a Clerk user is bound and cleared on sign out, so it answers the
  same question from disk: a cold launch in airplane mode by someone who signed
  in last week goes straight to Today, while a signed out app goes to the
  sign in screen without waiting to be told it is offline.

  Guest mode (App Store 5.1.1(v)): an account is optional. Everything runs on
  the local profile that boot creates, and signing in later binds that same
  profile, so nothing is lost. So the gate only asks whether setup was done:
  without onboardedAt the flow was never finished and starts from the top.
*/
export default function Boot() {
  const onboardedAt = useSession((s) => s.onboardedAt);
  const completeOnboarding = useSession((s) => s.completeOnboarding);
  /*
    A signed in account on this phone has been set up, whatever the flag
    says. Until 13 Dec 2026 "Run setup again" cleared the flag first, so
    closing the app midway sent a signed in learner back to the start, which
    looked like being signed out. This lets them straight back in.
  */
  const rescued = useMemo(() => {
    if (onboardedAt !== null) return false;
    try {
      return activeAccount(db) !== null;
    } catch {
      return false;
    }
  }, [onboardedAt]);
  useEffect(() => {
    if (rescued) completeOnboarding();
  }, [rescued, completeOnboarding]);

  if (onboardedAt === null && !rescued) return <Redirect href="/onboarding" />;
  return <Redirect href="/home" />;
}
