import type { EngineEvent, ReferenceAssetV3, Tilawa, TilawaSession } from "@tilawa/core";

import { reportError } from "@/lib/errorReport";
import { setReciting } from "@/lib/timeSpent";

import { openMic, type Mic } from "./mic";
import { modelPaths, pathFor, readReference, storedBytes, verifierReady } from "./model";

/*
  The recitation engine: Tilawa (tilawa.dev), on the phone. One model is
  loaded on first use and kept for the session of the app; each listen is a
  new Tilawa session fed from the microphone. Nothing is uploaded.

  Callers check canRecite() and that the model is downloaded first.
*/

let loading: Promise<Tilawa> | null = null;
export let loadMs: number | null = null;

/* Whether the loaded engine hears vowels (Tilawa v5), and how many sessions are using it. */
let vowels = false;
let tried = false;
let inUse = 0;
export const hearsVowels = () => vowels;

export function loadEngine(): Promise<Tilawa> {
  /* Loaded (not still loading) before v5 had arrived: start again with it, once, between sessions. */
  if (loading && loadMs !== null && !vowels && !tried && inUse === 0 && verifierReady()) {
    const old = loading;
    loading = null;
    loadMs = null;
    void old.then((t) => t.dispose()).catch(() => undefined);
  }
  loading ??= (async () => {
    const t0 = Date.now();
    const had = verifierReady();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require("@tilawa/core/react-native") as typeof import("@tilawa/core/react-native");
    const { key } = modelPaths();
    const reference = (await readReference()) as ReferenceAssetV3;
    const tilawa = await rn.createTilawa({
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
  /* Stop the microphone and decide every open mistake. */
  stop(): Promise<void>;
  /* Engine seconds per second of audio so far (under 1 keeps up). */
  realTimeFactor(): number;
};

/*
  Listen from the microphone. Free recitation finds where the reciter is
  anywhere in the Quran; a passage checks it word by word.
*/
export async function listen(passage: Passage | null, onEvent: (e: EngineEvent) => void, onLevel?: (level: number) => void, opts: { vowels?: boolean } = {}): Promise<Listening> {
  const engine = loadEngine();
  /* Counted from here, so the engine is never swapped under a session about to start. */
  inUse++;
  try {
    const live = await begin(await engine, passage, onEvent, onLevel, opts);
    /* Finding an ayah by voice is a search, not reciting. */
    setReciting(passage !== null);
    return live;
  } catch (e) {
    inUse--;
    throw e;
  }
}

async function begin(tilawa: Tilawa, passage: Passage | null, onEvent: (e: EngineEvent) => void, onLevel: ((level: number) => void) | undefined, opts: { vowels?: boolean }): Promise<Listening> {
  /* Vowels: Tilawa's Pronunciation Mode with the v5 verifier, only in a passage. Its other checks (ghunna, heavy letters,
     qalqalah) marked well known reciters wrong when tested, so they stay off (docs/tilawa-v5.md). */
  const session = passage
    ? tilawa.startMemorization(passage, { confirm: { after: "next-word" }, ...(opts.vowels ? { pronunciation: { classes: ["short_vowel"] } } : {}) })
    : tilawa.startFreeRecitation();
  const unsubscribe = session.subscribe(onEvent);
  let busyMs = 0;
  let audioMs = 0;
  let lastDone = Date.now();
  let failed = false;
  const mic: Mic = await openMic((samples, rate) => {
    if (failed) return;
    const called = Date.now();
    audioMs += (samples.length / rate) * 1000;
    session.pushAudio(samples, rate).then(
      () => {
        const now = Date.now();
        busyMs += now - Math.max(called, lastDone);
        lastDone = now;
      },
      (e) => {
        if (!failed) reportError(e, "recite");
        failed = true;
      },
    );
  }, onLevel);
  let stopping: Promise<void> | null = null;
  return {
    session,
    realTimeFactor: () => (audioMs > 0 ? busyMs / audioMs : 0),
    stop() {
      stopping ??= (async () => {
        try {
          await mic.stop();
          await session.end().catch(() => undefined);
          unsubscribe();
        } finally {
          setReciting(false);
          inUse--;
        }
      })();
      return stopping;
    },
  };
}
