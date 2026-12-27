import { Platform } from "react-native";

/*
  Where something sits, counted from the window's very top. iPhone's
  `measureInWindow` answers that already. Android's counts from under the
  status bar, although Durus draws beneath it, so everything read one status
  bar too high (the page guide's light sat above its control, 27 Dec 2026).
*/
export function fromTop(y: number, statusBar: number): number {
  return Platform.OS === "android" ? y + statusBar : y;
}
