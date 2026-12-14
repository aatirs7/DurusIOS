/*
  The web build's page geometry. Phone-width browsers look like the app; from
  WIDE up, the tabs become a sidebar and every page keeps to a centred column
  COLUMN wide, so nothing written for a phone stretches across a desktop.
*/
export const WIDE = 900;
export const COLUMN = 720;
/* The tabs' sidebar on a wide window. */
export const SIDEBAR = 220;
/* The tabs, by path: beside the sidebar their column sits right of it. */
export const TAB_PATHS = ["/home", "/read", "/map", "/today", "/barakah"];

/* Where the page column sits across a wide window: beside the sidebar, or centred. */
export function columnLeft(winW: number, besideSidebar: boolean): number {
  const from = besideSidebar ? SIDEBAR : 0;
  return from + Math.max(0, (winW - from - COLUMN) / 2);
}

/* The column's left edge for the page in view now (web only: reads the address). */
export function pageColumnLeft(winW: number): number {
  const path = typeof window === "undefined" ? "" : window.location.pathname;
  return columnLeft(winW, TAB_PATHS.includes(path));
}
