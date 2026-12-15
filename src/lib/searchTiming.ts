/*
  How long each search takes to show, for the first month (owner, 15 Dec):
  from the last keystroke to the results on screen, and whether the phone
  had the answer already ("phone") or asked the server ("server"). Sent to
  durus-web /api/v1/search-timing with the search words (which the search
  itself already sends) and nothing about the person. Never waits, never
  throws, stops on its own after TIMING_UNTIL.
*/
const API = process.env.EXPO_PUBLIC_QURAN_API ?? "";
const KEY = process.env.EXPO_PUBLIC_DURUS_KEY ?? "";
export const TIMING_UNTIL = Date.parse("2027-01-15T00:00:00Z");

export function reportSearchTiming(q: string, ms: number, source: "phone" | "server" | "none" | "slow"): void {
  if (!API || Date.now() >= TIMING_UNTIL || (typeof __DEV__ !== "undefined" && __DEV__)) return;
  try {
    void fetch(`${API.replace(/\/$/, "")}/search-timing`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(KEY ? { "x-durus-key": KEY } : {}) },
      body: JSON.stringify({ q: q.slice(0, 200), ms: Math.round(ms), source }),
    }).catch(() => {});
  } catch {
    /* Timing must never break a search. */
  }
}
