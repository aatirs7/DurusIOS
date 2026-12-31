import { Directory, File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";

import { canRecite } from "./native";

/*
  The recitation model and its Quran reference, kept on the phone.

  About 33 MB in all (the 25 MB v3 lite model, the only tier phones run, and
  the 8.5 MB reference; v3 from @tilawa/core 2.2, moved to on 13 Dec 2026).
  Kept in its own folder per model generation, so a new generation downloads
  beside nothing stale: the v2 files (folder "tilawa") are removed. Downloaded quietly after launch, like the Quran text
  (the owner's call, 4 Dec 2026: recitation should just work), on builds
  that can recite. Downloads resume after a dropped connection (tilawa.dev's host
  drops long transfers; seen on 4 Dec 2026), and each file is checked against
  the sha256 Tilawa publishes before it is used. Credit: Tilawa (tilawa.dev),
  model weights CC BY 4.0.
*/

type Tier = { id: string; version: string; base: string; bytes: number; sha256: string; manifest: { file: string } };
type Ref = { path: string; bytes: number; sha256: string };
type Verifier = { id: string; version: string; base: string; file: string; bytes: number; sha256: string };

/* Loaded lazily: the package pulls in its engine, which older builds never need. */
function registry(): { tier: Tier; ref: Ref; assetBase: string } {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const core = require("@tilawa/core") as typeof import("@tilawa/core");
  const tier = core.MODEL_REGISTRY.tiers.find((t) => t.tier === "lite") as unknown as Tier;
  return { tier, ref: core.REFERENCE as Ref, assetBase: core.DEFAULTS.assetBase };
}

export const tierKey = (t: Tier) => `${t.id}@${t.version}/${t.manifest.file}`;

const FOLDER = "tilawa-v3";
const OLD_FOLDERS = ["tilawa"];

function dir(): Directory {
  const d = new Directory(Paths.document, FOLDER);
  if (!d.exists) d.create({ intermediates: true });
  return d;
}

/* Where the SDK's storage key lives on disk. */
export function fileFor(key: string): File {
  return new File(dir(), ...key.split("/"));
}

export type ModelState =
  | { kind: "none" }
  | { kind: "downloading"; fraction: number }
  | { kind: "ready" }
  | { kind: "error"; message: string };

let state: ModelState | null = null;
const listeners = new Set<() => void>();
function set(s: ModelState) {
  state = s;
  listeners.forEach((f) => f());
}

function onDisk(): boolean {
  /* Older builds never load Tilawa's code just to say no. */
  if (!canRecite()) return false;
  try {
    const { tier, ref } = registry();
    const m = fileFor(tierKey(tier));
    const r = fileFor(ref.path);
    return m.exists && m.size === tier.bytes && r.exists && r.size === ref.bytes;
  } catch {
    return false;
  }
}

export function modelState(): ModelState {
  if (state === null) state = onDisk() ? { kind: "ready" } : { kind: "none" };
  return state;
}

export function useModelState(): ModelState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    modelState,
    modelState,
  );
}

/* Megabytes the download takes, for the opt-in prompt. */
export function downloadMegabytes(): number {
  try {
    const { tier, ref } = registry();
    return Math.round((tier.bytes + ref.bytes) / 1_000_000);
  } catch {
    return 33;
  }
}

async function sha256(file: File): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Crypto = require("expo-crypto") as typeof import("expo-crypto");
  const buf = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, await file.bytes());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const CHUNK = 2_000_000;

/*
  Where else each file is, by its sha256. Tilawa took its v3 files off
  tilawa.dev (found 31 Dec 2026: 404, so nobody new could recite); the license
  allows copies. Each address is pinned to one version, and a file is used only
  if it matches the sha256 Tilawa published, so a copy can be missing but never
  different. The first is our own copy (owner, 31 Dec), a release of this
  repository made by .github/workflows/model-copy.yml: never delete it while a
  version of Durus that asks for it is in use.
*/
const OURS = "https://github.com/aatirs7/DurusIOS/releases/download/tilawa-v3-copy/";
const COPIES: Record<string, readonly string[]> = {
  "532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a": [
    `${OURS}tilawa-v3-lite-c16-l256-int8.onnx`,
    "https://huggingface.co/karreemm/tilawa-v3-assets/resolve/15ed8f50b34d8d53ec2676c888834cc1562dd12b/v3/models/tilawa-v3-lite-c16-l256-int8/1/model.onnx",
    "https://huggingface.co/rayenrgg/tilawa-v3-lite-c16-l256-int8/resolve/edb722341092175cc4fbfd4882f689423c5a3199/model.onnx",
    "https://huggingface.co/hamzabouajila/tilawa-v3-lite-c16-l256-int8/resolve/2154c7008eb9cb1cf5ddd0e7d542977cd41a6a5b/model.onnx",
  ],
  "9e9cdfa8e6cf394306b0980d9a0db33040aa187fbb1ad2c797271eaf555ed077": [
    `${OURS}ref-v3.json`,
    "https://cdn.jsdelivr.net/npm/@tilawa/core@2.5.0/assets/ref-v3.json",
    "https://huggingface.co/karreemm/tilawa-v3-assets/resolve/15ed8f50b34d8d53ec2676c888834cc1562dd12b/v3/reference/ref-v3.json",
  ],
  "419d9d508b8898e015043e64611961d63cbcee956f963f965b62f63827058013": [
    `${OURS}tilawa-v5-word-microscope-int8.onnx`,
    "https://raw.githubusercontent.com/kamel934/lafzya-ios/90ce30ea643e7f90ee6cdb2e410932f5630472cc/Lafzya/Corpus/Voice/tilawa-v5-word-microscope-int8%401/model.onnx",
    "https://cdn.jsdelivr.net/gh/kamel934/lafzya-ios@90ce30ea643e7f90ee6cdb2e410932f5630472cc/Lafzya/Corpus/Voice/tilawa-v5-word-microscope-int8%401/model.onnx",
  ],
};
/* Tries on one address before the next: a dropped connection is not a missing file. */
const TRIES = 4;

/*
  One file, in 2 MB ranges appended in order, each retried on its own, so a
  dropped connection costs one piece rather than the file. A partial file
  from an earlier try is carried on from where it stopped. Then checked.
*/
async function fetchFile(url: string, to: File, bytes: number, hash: string, onBytes: (n: number) => void): Promise<void> {
  if (to.exists && (to.size ?? 0) > bytes) to.delete();
  if (!to.exists) {
    to.parentDirectory.create({ intermediates: true, idempotent: true });
    to.create();
  }
  let have = to.size ?? 0;
  onBytes(have);
  const from = [url, ...(COPIES[hash] ?? [])];
  let at = 0;
  let fails = 0;
  let here = 0;
  /* tilawa.dev cut every transfer at about 147 KB on 4 Dec 2026, ranges
     included: a failed piece halves the next one, down to 128 KB. */
  let chunk = CHUNK;
  while (have < bytes) {
    const end = Math.min(bytes, have + chunk) - 1;
    try {
      const res = await fetch(from[at], { headers: { Range: `bytes=${have}-${end}` } });
      /* Not there at all: no use asking again. */
      if (res.status === 404 || res.status === 410) here = TRIES;
      if (res.status !== 206 && res.status !== 200) throw new Error(`status ${res.status}`);
      const got = new Uint8Array(await res.arrayBuffer());
      /* 200 is the whole file: jsDelivr answers so whenever it compresses. */
      const part = res.status === 200 && got.length === bytes ? got.subarray(have) : got;
      const whole = part !== got;
      if (!whole && part.length !== end - have + 1) throw new Error("short range");
      const h = to.open();
      try {
        h.offset = have;
        h.writeBytes(part);
      } finally {
        h.close();
      }
      have += part.length;
      fails = 0;
      here = 0;
      onBytes(have);
    } catch {
      if (++here >= TRIES && at < from.length - 1) {
        at++;
        here = 0;
      } else chunk = Math.max(128_000, Math.floor(chunk / 2));
      if (++fails > 12) throw new Error("The download kept dropping. Try again on Wi-Fi.");
      await new Promise((r) => setTimeout(r, 300 * fails));
    }
  }
  if ((await sha256(to)) !== hash) {
    to.delete();
    throw new Error("The download was damaged. Try again.");
  }
}

/*
  Tilawa v5's word verifier (SDK 2.5, 17 Dec 2026): 2.2 MB more, which is what
  hears a wrong vowel. Beside the model and not part of "ready": without it
  everything works as before. The SDK uses it only if it is already on the
  phone, and says nothing when it is not, so it is fetched here.
*/
function verifier(): { spec: Verifier; key: string; assetBase: string } | null {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const core = require("@tilawa/core") as typeof import("@tilawa/core");
  const spec = core.MODEL_REGISTRY.verifier as Verifier | undefined;
  return spec ? { spec, key: `${spec.id}@${spec.version}/${spec.file}`, assetBase: core.DEFAULTS.assetBase } : null;
}
let fetching = false;
async function syncVerifier(): Promise<void> {
  const v = verifier();
  if (!v || fetching) return;
  const to = fileFor(v.key);
  if (to.exists && to.size === v.spec.bytes) return;
  fetching = true;
  try {
    await fetchFile(v.assetBase + v.spec.base + v.spec.file, to, v.spec.bytes, v.spec.sha256, () => undefined);
  } finally {
    fetching = false;
  }
}

/* A model file's size on the phone, by the SDK's key, once it is all there. */
export function storedBytes(key: string): number | null {
  const v = verifier();
  const m = modelPaths();
  const want = key === m.key ? m.bytes : v && key === v.key ? v.spec.bytes : null;
  const f = fileFor(key);
  return want !== null && f.exists && f.size === want ? want : null;
}
/* Tilawa v5 is on the phone, for an engine started now to use. */
export function verifierReady(): boolean {
  const v = verifier();
  return !!v && storedBytes(v.key) !== null;
}
export const pathFor = (key: string) => fileFor(key).uri.replace(/^file:\/\//, "");

let running: Promise<void> | null = null;

/* Download the model and reference. Safe to call twice: the second joins the first. */
export function downloadModel(): Promise<void> {
  running ??= (async () => {
    const { tier, ref, assetBase } = registry();
    const total = tier.bytes + ref.bytes;
    let model = 0;
    let reference = 0;
    const tick = () => set({ kind: "downloading", fraction: Math.min(1, (model + reference) / total) });
    tick();
    try {
      await fetchFile(assetBase + ref.path, fileFor(ref.path), ref.bytes, ref.sha256, (n) => ((reference = n), tick()));
      await fetchFile(assetBase + tier.base + tier.manifest.file, fileFor(tierKey(tier)), tier.bytes, tier.sha256, (n) => ((model = n), tick()));
      set({ kind: "ready" });
    } catch (e) {
      set({ kind: "error", message: e instanceof Error ? e.message : "The download failed." });
      throw e;
    } finally {
      running = null;
    }
  })();
  return running;
}

/* Started quietly after launch (src/app/_layout.tsx): fetches the model if it is not on the phone yet. */
export function syncModel() {
  if (!canRecite()) return;
  for (const f of OLD_FOLDERS) {
    try {
      const d = new Directory(Paths.document, f);
      if (d.exists) d.delete();
    } catch {
      /* Tried again next launch. */
    }
  }
  const s = modelState();
  /* The verifier after the model, which is the part that matters. */
  const model = s.kind === "none" || s.kind === "error" ? downloadModel() : (running ?? Promise.resolve());
  void model.then(syncVerifier).catch(() => undefined);
}

export function removeModel() {
  try {
    const d = new Directory(Paths.document, FOLDER);
    if (d.exists) d.delete();
  } catch {
    /* Already gone. */
  }
  set({ kind: "none" });
}

/* The reference, parsed, for createTilawa. */
export async function readReference(): Promise<unknown> {
  const { ref } = registry();
  return JSON.parse(await fileFor(ref.path).text());
}

export function modelPaths(): { key: string; path: string; bytes: number } {
  const { tier } = registry();
  const key = tierKey(tier);
  return { key, path: pathFor(key), bytes: tier.bytes };
}
