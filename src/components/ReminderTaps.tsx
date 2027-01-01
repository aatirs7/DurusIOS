import { usePathname, useRouter, type Href } from "expo-router";
import { useEffect, useState } from "react";

import { onReminderTap } from "@/lib/notifications";
import { onShortcut } from "@/lib/shortcuts";
import { useSession } from "@/state/session";

/*
  A tapped reminder opens what it is about (Samir, 17 Dec: the morning adhkar
  reminder only opened the app). Held until the first page is in place: on a
  cold start the app is still deciding between Home and setup, and a page
  opened before that would be replaced by it.
*/
export function ReminderTaps() {
  const router = useRouter();
  const path = usePathname() ?? "/";
  const onboarded = useSession((st) => st.onboardedAt) !== null;
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => onReminderTap(setTo), []);
  /* And the shortcuts under the app icon, which wait in the same way. */
  useEffect(() => onShortcut(setTo), []);
  useEffect(() => {
    if (!to || !onboarded || path === "/" || path.startsWith("/onboarding") || path.startsWith("/welcome")) return;
    setTo(null);
    if (path !== to) router.push(to as Href);
  }, [to, path, onboarded, router]);
  return null;
}
