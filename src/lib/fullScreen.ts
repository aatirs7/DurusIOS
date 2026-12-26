/*
  One full screen at a time (owner, 19 Dec): the widgets
  announcement, the pin announcement and the review ask never land on the same opening. Whoever claims first has
  the screen; the other waits for a later opening (a cold start, or coming
  back to Durus after a while).
*/
const QUIET_MS = 10 * 60_000;
let shownAt = 0;

/* The main tabs, the only places a full screen may come up. */
export const MAIN_TABS = ["/home", "/today", "/read", "/map", "/barakah"];

export function claimFullScreen(now = Date.now()): boolean {
  if (shownAt && now - shownAt < QUIET_MS) return false;
  shownAt = now;
  return true;
}

/* For tests. */
export function resetFullScreen(): void {
  shownAt = 0;
}
