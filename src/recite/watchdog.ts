/*
  Keeping a recitation from hanging (owner, 18 Dec: a friend's froze while
  driving). Two small tools, no microphone or engine in here.

  within: a wait that gives up. Stopping the recorder, closing the audio
  session and ending the engine session are all waited for, and any of them
  never answering used to leave the screen on "stopping" with its button
  off, until the app was closed.

  stallNow: asked once a second while listening. No sound from the
  microphone for a few seconds (a call, Siri, the car taking the audio
  route, the recorder stopping by itself), or the engine far behind the
  reciter, is a stall: the session is ended cleanly and the screen says so.
*/

export const TIMED_OUT = Symbol("timed out");

export function within<T>(p: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  return new Promise((resolve) => {
    const id = setTimeout(() => resolve(TIMED_OUT), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      () => {
        clearTimeout(id);
        resolve(TIMED_OUT);
      },
    );
  });
}

export type Stall = "silent" | "behind" | "failed" | "interrupted";

/* What the screens say when listening ends by itself. */
export const STALL_LINE = "Listening stopped. Tap to carry on.";

/* No buffer for this long (they come ten times a second). */
export const SILENT_MS = 5000;
/* Buffers waiting on the engine: about eight seconds behind the reciter. */
export const BEHIND = 80;

/*
  `suspect`: the last look already found it silent. Two looks in a row are
  needed, since a busy moment can hold back the buffers and the look alike.
*/
export function stallNow(s: { sinceAudioMs: number; pending: number; suspect: boolean }): { stall: Stall | null; suspect: boolean } {
  if (s.pending > BEHIND) return { stall: "behind", suspect: s.suspect };
  if (s.sinceAudioMs <= SILENT_MS) return { stall: null, suspect: false };
  return s.suspect ? { stall: "silent", suspect: true } : { stall: null, suspect: true };
}
