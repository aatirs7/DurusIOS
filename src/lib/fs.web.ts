/*
  Web only: the small part of expo-file-system the app uses (File, Directory,
  Paths), which expo-file-system itself does not provide on the web.

  Files are text, held in memory and kept in IndexedDB, so the surahs, verse
  translations and word meanings a person has opened are there on the next
  visit, as the phone keeps them in its documents folder. The calls stay
  synchronous like the native ones: everything stored is read into memory
  once, before the app starts (client.web.ts waits on `fsReady`), and each
  write is saved in the background.

  Not supported here: binary files, streaming writes and downloads to disk
  (the recitation model and offline recitation, which the web build does not
  offer).
*/

type Entry = { data: string; mtime: number };

const files = new Map<string, Entry>();
const DB = "durus-files";
const STORE = "files";

let idb: Promise<IDBDatabase | null> | null = null;
function openIdb(): Promise<IDBDatabase | null> {
  idb ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return idb;
}

function save(path: string, entry: Entry | null) {
  void openIdb().then((d) => {
    if (!d) return;
    try {
      const tx = d.transaction(STORE, "readwrite");
      if (entry) tx.objectStore(STORE).put(entry, path);
      else tx.objectStore(STORE).delete(path);
    } catch {
      /* Kept for this visit only. */
    }
  });
}

/* Everything stored, read into memory. Resolves even if IndexedDB is unavailable. */
export const fsReady: Promise<void> =
  typeof indexedDB === "undefined"
    ? Promise.resolve()
    : openIdb().then(
        (d) =>
          new Promise<void>((resolve) => {
            if (!d) return resolve();
            try {
              const req = d.transaction(STORE, "readonly").objectStore(STORE).openCursor();
              req.onsuccess = () => {
                const c = req.result;
                if (!c) return resolve();
                files.set(String(c.key), c.value as Entry);
                c.continue();
              };
              req.onerror = () => resolve();
            } catch {
              resolve();
            }
          }),
      );

const ROOT = "web://";
const join = (...parts: string[]) =>
  parts
    .map((p, i) => (i === 0 ? p.replace(/\/+$/, "") : p.replace(/^\/+|\/+$/g, "")))
    .filter(Boolean)
    .join("/");
const pathOf = (x: string | File | Directory) => (typeof x === "string" ? x : x.uri);

/* Directories are implied by the files under them; an empty one created explicitly is remembered for exists. */
const madeDirs = new Set<string>();

export class Directory {
  readonly uri: string;
  constructor(base: string | Directory, ...parts: string[]) {
    this.uri = join(pathOf(base), ...parts);
  }
  get name(): string {
    return this.uri.split("/").pop() ?? "";
  }
  get exists(): boolean {
    if (madeDirs.has(this.uri)) return true;
    const prefix = this.uri + "/";
    for (const k of files.keys()) if (k.startsWith(prefix)) return true;
    return false;
  }
  get size(): number {
    let n = 0;
    const prefix = this.uri + "/";
    for (const [k, v] of files) if (k.startsWith(prefix)) n += v.data.length;
    return n;
  }
  create(_opts?: { idempotent?: boolean; intermediates?: boolean }): void {
    madeDirs.add(this.uri);
  }
  delete(): void {
    const prefix = this.uri + "/";
    for (const k of [...files.keys()]) {
      if (k.startsWith(prefix)) {
        files.delete(k);
        save(k, null);
      }
    }
    for (const d of [...madeDirs]) if (d === this.uri || d.startsWith(prefix)) madeDirs.delete(d);
  }
  /* Direct children: files, and folders that hold files. */
  list(): (File | Directory)[] {
    const prefix = this.uri + "/";
    const out = new Map<string, File | Directory>();
    for (const k of files.keys()) {
      if (!k.startsWith(prefix)) continue;
      const rest = k.slice(prefix.length);
      const [head, ...more] = rest.split("/");
      if (!head || out.has(head)) continue;
      out.set(head, more.length ? new Directory(this, head) : new File(this, head));
    }
    return [...out.values()];
  }
}

export class File {
  readonly uri: string;
  constructor(base: string | File | Directory, ...parts: string[]) {
    this.uri = join(pathOf(base), ...parts);
  }
  get name(): string {
    return this.uri.split("/").pop() ?? "";
  }
  get exists(): boolean {
    return files.has(this.uri);
  }
  get size(): number | null {
    return files.get(this.uri)?.data.length ?? null;
  }
  get modificationTime(): number | null {
    return files.get(this.uri)?.mtime ?? null;
  }
  get parentDirectory(): Directory {
    return new Directory(this.uri.slice(0, this.uri.lastIndexOf("/")));
  }
  create(): void {
    if (!files.has(this.uri)) this.write("");
  }
  delete(): void {
    files.delete(this.uri);
    save(this.uri, null);
  }
  write(data: string): void {
    const entry = { data, mtime: Date.now() };
    files.set(this.uri, entry);
    save(this.uri, entry);
  }
  async text(): Promise<string> {
    await fsReady;
    const e = files.get(this.uri);
    if (!e) throw new Error(`No such file: ${this.uri}`);
    return e.data;
  }
  async bytes(): Promise<Uint8Array> {
    return new TextEncoder().encode(await this.text());
  }
  open(): never {
    throw new Error("Streaming writes are not available on the web.");
  }
  static downloadFileAsync(): Promise<never> {
    return Promise.reject(new Error("Downloads to disk are not available on the web."));
  }
}

export const Paths = {
  document: new Directory(ROOT, "document"),
  cache: new Directory(ROOT, "cache"),
};
