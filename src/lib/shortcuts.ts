import { requireOptionalNativeModule } from "expo";
import { AppState } from "react-native";

import { SURAHS } from "@/quran/tanzil";
import { usePrefs } from "@/state/prefs";

/*
  The menu under the app icon when it is held (January build): where they
  left off, the dhikr page, and search. Set from here, so it can change in an
  update. Older builds have no such module, and nothing happens there.
*/
type Actions = typeof import("expo-quick-actions");
type Item = { id: string; title: string; subtitle?: string; icon?: string; params: { to: string } };

function load(): Actions | null {
  try {
    if (!requireOptionalNativeModule("ExpoQuickActions")) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- only where the build has it
    return require("expo-quick-actions") as Actions;
  } catch {
    return null;
  }
}

export function shortcuts(last: { surah: number; ayah: number } | null): Item[] {
  const at = last && SURAHS[last.surah - 1] ? last : null;
  return [
    at
      ? { id: "read", title: "Keep reading", subtitle: `${SURAHS[at.surah - 1].en} ${at.surah}:${at.ayah}`, icon: "symbol:book", params: { to: `/surah/${at.surah}?ayah=${at.ayah}` } }
      : { id: "read", title: "Read the Quran", icon: "symbol:book", params: { to: "/read" } },
    { id: "barakah", title: "Barakah", subtitle: "Prayers and dhikr", icon: "symbol:sparkles", params: { to: "/barakah" } },
    { id: "search", title: "Search the Quran", icon: "symbol:magnifyingglass", params: { to: "/home" } },
  ];
}

/* Tells `open` which page was asked for, also the one that started the app, and keeps the menu right. */
export function onShortcut(open: (page: string) => void): () => void {
  const q = load();
  if (!q) return () => undefined;
  const take = (a: { params?: Record<string, unknown> | null } | undefined) => {
    const to = a?.params?.to;
    if (typeof to === "string" && to.startsWith("/")) open(to);
  };
  const lay = () => void q.setItems(shortcuts(usePrefs.getState().lastRead) as never).catch(() => undefined);
  take(q.initial);
  const sub = q.addListener(take);
  lay();
  /* The menu is only seen from outside the app, so it is set on leaving. */
  const away = AppState.addEventListener("change", (s) => {
    if (s === "background") lay();
  });
  return () => {
    sub.remove();
    away.remove();
  };
}
