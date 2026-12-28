import type { EngineEvent, ReferenceAssetV3, Tilawa, TilawaSession, WordVerifier } from "@tilawa/core";

import { reportError } from "@/lib/errorReport";
import { note, noteError, sessionBeat, sessionEnded, sessionStarted } from "@/lib/problemLog";
import { setReciting } from "@/lib/timeSpent";

import { LENGTH, LETTER, withLetters } from "./letters";
import { openMic, type Mic } from "./mic";
import { modelPaths, pathFor, readReference, storedBytes, verifierReady } from "./model";
import { TIMED_OUT, stallNow, within, type Stall } from "./watchdog";

/* A model that has not loaded by now will not: let go of it, so the next try starts again rather than waiting on it for good. */
const LOAD_MS = 60_000;
/* Ending the engine session settles what it was unsure of; behind a long queue that could take for ever. */
const END_MS = 6000;
/* The microphone's own two waits (src/recite/mic.ts), and a little over. */
const MIC_MS = 7000;

/*
  The recitation engine: Tilawa (tilawa.dev), on the phone. One model is
  loaded on first use and kept for the session of the app; each listen is a
  new Tilawa session fed from the microphone. Nothing is uploaded.

  Callers check canRecite() and that the model is downloaded first.
*/

let loading: Promise<Tilawa> | null = null;
export let loadMs: number | null = null;

/*
  Tilawa's v5 verifier, opened here so it can be asked about letters too
  (src/recite/letters.ts). If it cannot be, Tilawa opens its own.
*/
let letters: WordVerifier | null = null;
async function openVerifier(): Promise<WordVerifier | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ort = require("onnxruntime-react-native") as typeof import("onnxruntime-react-native");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const core = require("@tilawa/core") as typeof import("@tilawa/core");
    const spec = core.MODEL_REGISTRY.verifier!;
    const file = pathFor(`${spec.id}@${spec.version}/${spec.file}`);
    const session = await ort.InferenceSession.create(file, { graphOptimizationLevel: "all", executionProviders: ["cpu"], intraOpNumThreads: 1 });
    return withLetters(core.createWordVerifier, spec, {
      name: "onnxruntime-react-native",
      async run(feeds) {
        const input: Record<string, InstanceType<typeof ort.Tensor>> = {};
        for (const [k, t] of Object.entries(feeds)) input[k] = new ort.Tensor(t.type as "float32", t.data as Float32Array, t.dims as number[]);
        return (await session.run(input)) as never;
      },
      release: async () => void (await session.release()),
    });
  } catch (e) {
    reportError(e, "recite");
    return null;
  }
}

/* Whether the loaded engine hears vowels (Tilawa v5), and how many sessions are using it. */
let vowels = false;
let tried = false;
let inUse = 0;
export const hearsVowels = () => vowels;
export const hearsLetters = () => letters !== null;

export function loadEngine(): Promise<Tilawa> {
  /* Loaded (not still loading) before v5 had arrived: start again with it, once, between sessions. */
  if (loading && loadMs !== null && !vowels && !tried && inUse === 0 && verifierReady()) {
    const old = loading;
    loading = null;
    loadMs = null;
    const own = letters;
    letters = null;
    void old.then((t) => t.dispose()).then(() => own?.release()).catch(() => undefined);
  }
  loading ??= (async () => {
    const t0 = Date.now();
    const had = verifierReady();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require("@tilawa/core/react-native") as typeof import("@tilawa/core/react-native");
    const { key } = modelPaths();
    const reference = (await readReference()) as ReferenceAssetV3;
    letters = had ? await openVerifier() : null;
    const tilawa = await rn.createTilawa({
      ...(letters ? { wordVerifier: letters } : {}),
      tier: "lite",
      reference,
      /* The model is already on disk (src/recite/model.ts): load it from its file. */
      storage: {
        size: async (k) => storedBytes(k),
        get: async () => null,
        put: async () => undefined,
        delete: async () => undefined,
        keys: async () => [key],
      },
      pathOf: pathFor,
      /* Tilawa 2.3 sends anonymous usage counts by default; Durus keeps everything on the phone. */
      telemetry: false,
    });
    loadMs = Date.now() - t0;
    vowels = !!tilawa.model.wordVerifier;
    tried = had;
    /* The SDK goes on without it and says nothing. */
    if (had && !vowels) reportError(new Error("Tilawa v5 did not load"), "recite");
    return tilawa;
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

export type Passage = { surah: number; fromAyah: number; toAyah: number };

export type Listening = {
  session: TilawaSession;
  /* Stop the microphone and decide every open mistake. False when the engine could not settle what it heard (it failed, or never answered): nothing said in that session should be marked memorized. */
  stop(): Promise<boolean>;
  /* Engine seconds per second of audio so far (under 1 keeps up). */
  realTimeFactor(): number;
};

/*
  Listen from the microphone. Free recitation finds where the reciter is
  anywhere in the Quran; a passage checks it word by word.
*/
export type ListenOptions = {
  vowels?: boolean;
  /* Listening cannot go on (src/recite/watchdog.ts). Called once; the caller stops the session. */
  onStall?: (why: Stall) => void;
};

export async function listen(passage: Passage | null, onEvent: (e: EngineEvent) => void, onLevel?: (level: number) => void, opts: ListenOptions = {}): Promise<Listening> {
  const engine = loadEngine();
  /* Counted from here, so the engine is never swapped under a session about to start. */
  inUse++;
  try {
    /* A load that fails throws here as before; only one that never answers is given up on. */
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tilawa = await Promise.race([engine, new Promise<typeof TIMED_OUT>((r) => (timer = setTimeout(() => r(TIMED_OUT), LOAD_MS)))]).finally(() => clearTimeout(timer));
    if (tilawa === TIMED_OUT) {
      if (loading === engine) loading = null;
      note("recite:load-timeout", { ms: LOAD_MS });
      throw new Error("The recitation model did not load. Try again.");
    }
    const live = await begin(tilawa, passage, onEvent, onLevel, opts);
    /* Finding an ayah by voice is a search, not reciting. */
    setReciting(passage !== null);
    return live;
  } catch (e) {
    inUse--;
    throw e;
  }
}

async function begin(tilawa: Tilawa, passage: Passage | null, onEvent: (e: EngineEvent) => void, onLevel: ((level: number) => void) | undefined, opts: ListenOptions): Promise<Listening> {
  /* Vowels and letters: Tilawa's Pronunciation Mode with the v5 verifier, only in a passage. Its other checks (ghunna, heavy letters,
     qalqalah) marked well known reciters wrong when tested, so they stay off (docs/tilawa-v5.md). */
  const session = passage
    ? tilawa.startMemorization(passage, { confirm: { after: "next-word" }, ...(opts.vowels ? { pronunciation: { classes: ["short_vowel", LENGTH, LETTER as "short_vowel"] } } : {}) })
    : tilawa.startFreeRecitation();
  const unsubscribe = session.subscribe(onEvent);
  let busyMs = 0;
  let audioMs = 0;
  let lastDone = Date.now();
  let failed = false;
  /* Buffers handed to the engine and not yet done with, and when the last one came. */
  let pending = 0;
  let lastAudio = Date.now();
  let stopping: Promise<boolean> | null = null;
  const t0 = Date.now();
  const mode = passage ? (opts.vowels ? "along" : "test") : "find";
  const rtf = () => (audioMs > 0 ? busyMs / audioMs : 0);
  /* Said once, and never once stopping has begun. */
  let stalled = false;
  const stall = (why: Stall) => {
    if (stalled || stopping) return;
    stalled = true;
    note("recite:stall", { why, atS: (Date.now() - t0) / 1000, quietS: (Date.now() - lastAudio) / 1000, behind: pending, rtf: rtf() });
    opts.onStall?.(why);
  };
  const mic: Mic = await openMic(
    (samples, rate) => {
      lastAudio = Date.now();
      if (failed) return;
      const called = lastAudio;
      audioMs += (samples.length / rate) * 1000;
      pending++;
      session.pushAudio(samples, rate).then(
        () => {
          pending--;
          const now = Date.now();
          busyMs += now - Math.max(called, lastDone);
          lastDone = now;
        },
        (e) => {
          pending--;
          if (!failed && !stopping) {
            reportError(e, "recite");
            noteError(e, "recite");
          }
          failed = true;
          /* It used to go on "listening" and hear nothing more. */
          stall("failed");
        },
      );
    },
    onLevel,
    (e) => {
      if (e.kind === "route") return note("recite:route", { reason: e.reason, atS: (Date.now() - t0) / 1000 });
      if (e.kind === "error") {
        note("recite:mic-error", { message: e.message });
        return stall("failed");
      }
      note("recite:interruption", { type: e.type, atS: (Date.now() - t0) / 1000 });
      /* A call, Siri or another app has the microphone. */
      if (e.type === "began") stall("interrupted");
    },
  );
  /* Counted from the microphone opening, which over car Bluetooth can itself take seconds. */
  lastAudio = Date.now();
  sessionStarted(passage?.surah ?? 0, mode);
  /* Looked at once a second: no sound arriving, or the engine far behind (src/recite/watchdog.ts). */
  let suspect = false;
  let looks = 0;
  const watch = setInterval(() => {
    const seen = stallNow({ sinceAudioMs: Date.now() - lastAudio, pending, suspect });
    suspect = seen.suspect;
    if (++looks % 5 === 0) sessionBeat(rtf(), pending);
    if (seen.stall) stall(seen.stall);
  }, 1000);
  return {
    session,
    realTimeFactor: rtf,
    stop() {
      stopping ??= (async () => {
        clearInterval(watch);
        const began = Date.now();
        let micLate = false;
        let endLate = false;
        try {
          micLate = (await within(mic.stop(), MIC_MS)) === TIMED_OUT;
          const micMs = Date.now() - began;
          endLate = (await within(session.end().then(() => true, () => true), END_MS)) === TIMED_OUT;
          unsubscribe();
          /* Still working through its queue: drop it, so the next session does not wait behind this one. */
          if (endLate) {
            try {
              session.dispose();
            } catch {
              /* Already gone. */
            }
          }
          note("recite:stop", { mode, ranS: (began - t0) / 1000, rtf: rtf(), behind: pending, micMs, stopMs: Date.now() - began, ...(micLate ? { micLate } : {}), ...(endLate ? { endLate } : {}), ...(stalled ? { stalled } : {}) });
        } finally {
          setReciting(false);
          inUse--;
          sessionEnded();
        }
        return !endLate && !failed;
      })();
      return stopping;
    },
  };
}
