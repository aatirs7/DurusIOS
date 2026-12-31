import { reportError } from "@/lib/errorReport";

import { ENDING, listenFor, LOOSE, VOCAB, WARM } from "./dhikr";
import { Fbank, MELS, Resampler } from "./fbank";
import { openMic, type Mic } from "./mic";
import { modelPaths } from "./model";

/*
  Counts dhikr said aloud (owner, 31 Dec: "if I'm saying allahuakbar 40 times,
  it should be able to count that"). The recitation model already on the phone
  hears the sounds, and src/recite/dhikr.ts waits for the phrases in them.
  Nothing is recorded and nothing leaves the phone. How well it counts:
  scripts/dhikr-bench.
*/
export type Lines = { id: string; sounds: string[] }[];
/* The short phrases, said over and over, are given some room once repeating. The closing words of one of the adhkar are not: they come once in a while, and are counted once. */
const hearing = (lines: Lines) => (lines.length > 1 ? listenFor(lines, LOOSE, WARM) : listenFor(lines, ENDING));
export type Tally = { expect(lines: Lines): void; stop(): Promise<void> };
export type Why = "interrupted" | "slow" | "failed";

const RATE = 16000;
/* Further behind than this and what it counts is no longer what is being said. */
const BEHIND_S = 12;

type State = { name: string; shape: number[]; dtype: string };
type Shape = { window: number; shift: number; states: State[] };
function shapeOf(): Shape {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const core = require("@tilawa/core") as typeof import("@tilawa/core");
  return core.MODEL_REGISTRY.tiers.find((t) => t.tier === "lite")!.manifest as unknown as Shape;
}

export async function countAloud(lines: Lines, on: { said(id: string): void; level?(l: number): void; trouble(why: Why): void }): Promise<Tally> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ort = require("onnxruntime-react-native") as typeof import("onnxruntime-react-native");
  type T = InstanceType<typeof ort.Tensor>;
  const m = shapeOf();
  const session = await ort.InferenceSession.create(modelPaths().path, { graphOptimizationLevel: "all", executionProviders: ["cpu"], intraOpNumThreads: 2 });
  let state: Record<string, T> = {};
  for (const x of m.states) {
    const n = x.shape.reduce((a, b) => a * b, 1);
    state[x.name] = x.dtype === "int64" ? new ort.Tensor("int64", new BigInt64Array(n), x.shape) : new ort.Tensor("float32", new Float32Array(n), x.shape);
  }
  const bank = new Fbank();
  let resampler: Resampler | null = null;
  let listener = hearing(lines);
  let rows: Float32Array[] = [];
  let over = false;
  let troubled = false;
  const trouble = (why: Why) => {
    if (troubled || over) return;
    troubled = true;
    on.trouble(why);
  };
  let working: Promise<void> | null = null;
  const work = async () => {
    while (rows.length >= m.window) {
      const x = new Float32Array(m.window * MELS);
      for (let i = 0; i < m.window; i++) x.set(rows[i], i * MELS);
      rows = rows.slice(m.shift);
      const out = await session.run({ x: new ort.Tensor("float32", x, [1, m.window, MELS]), ...state });
      const next: Record<string, T> = {};
      for (const s of m.states) next[s.name] = out[`new_${s.name}`] as T;
      state = next;
      const lp = out.log_probs.data as Float32Array;
      for (let t = 0; t + VOCAB <= lp.length; t += VOCAB) for (const id of listener.push(lp, t)) on.said(id);
    }
  };
  const hear = (samples: Float32Array) => {
    for (const r of bank.push(samples)) rows.push(r);
    /* A hundred rows a second. */
    if (rows.length > BEHIND_S * 100) trouble("slow");
    if (rows.length < m.window) return;
    working ??= work()
      .catch((e: unknown) => {
        reportError(e, "recite");
        trouble("failed");
      })
      .finally(() => {
        working = null;
      });
  };
  let mic: Mic;
  try {
    mic = await openMic(
      (samples, rate) => {
        if (over || troubled) return;
        if (rate === RATE) return hear(samples);
        resampler ??= new Resampler(rate);
        hear(resampler.push(samples));
      },
      on.level,
      (e) => {
        if (e.kind === "error") trouble("failed");
        else if (e.kind === "interruption" && /began/i.test(e.type)) trouble("interrupted");
      },
    );
  } catch (e) {
    void session.release();
    throw e;
  }
  let stopping: Promise<void> | null = null;
  return {
    expect(next) {
      listener = hearing(next);
    },
    stop() {
      stopping ??= (async () => {
        await mic.stop();
        /* A moment of quiet, so the last one said is heard to its end. */
        if (!troubled) {
          await working;
          hear(new Float32Array(RATE));
          await working;
        }
        over = true;
        await working;
        await session.release();
      })().catch((e: unknown) => reportError(e, "recite"));
      return stopping;
    },
  };
}
