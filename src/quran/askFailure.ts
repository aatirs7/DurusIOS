/*
  What to say when the AI part of search could not answer (owner, 18 Dec:
  many more people searching at once). Short, honest and calm, in the line
  above the results; the app's own results still show under it. Never
  "Nothing found" for a search that was not actually answered.

    offline  the phone could not reach the server
    busy     the server answered that the models are out or down (503, or any other failure)
    limited  too many searches from this address, this minute or today (429)
    slow     no answer inside the wait
*/
export type AskFailure = "offline" | "busy" | "limited" | "slow";

const LEAD: Record<AskFailure, string> = {
  offline: "No connection.",
  busy: "Search is busy right now.",
  limited: "Too many searches just now.",
  slow: "This is taking longer than usual.",
};
const NEXT: Record<AskFailure, string> = {
  offline: "Surah names and ayahs like 2:255 still work.",
  busy: "Try again in a moment.",
  limited: "Try again in a little while.",
  slow: "Try again in a moment.",
};

/* `found`: the app has results of its own for this search. */
export function askFailureLine(why: AskFailure, found: boolean): string {
  return `${LEAD[why]} ${found ? "Here is what the app has on its own." : NEXT[why]}`;
}

/* How a reply's status reads. Any reply that is not OK is a failure, never an empty answer. */
export function failureForStatus(status: number): AskFailure {
  return status === 429 ? "limited" : "busy";
}

/* Worth one quick second try: a dropped connection or a server hiccup. Not "busy" or "limited", where asking again only adds to the load. */
export function worthRetry(why: AskFailure, status?: number): boolean {
  return why === "offline" || (why === "busy" && status !== undefined && status !== 503 && status >= 500);
}
