import { requireOptionalNativeModule } from "expo-modules-core";

/*
  Keeps the screen from going dark while Durus is listening hands free: a phone
  that locks itself stops hearing. The native part comes with expo itself; a
  build without it only locks as before.
*/
type Native = { activate(tag: string): Promise<unknown>; deactivate(tag: string): Promise<unknown> };
let mod: Native | null | undefined;
export function stayAwake(tag: string): () => void {
  try {
    mod ??= requireOptionalNativeModule<Native>("ExpoKeepAwake");
  } catch {
    mod = null;
  }
  const m = mod;
  if (!m) return () => undefined;
  const on = Promise.resolve()
    .then(() => m.activate(tag))
    .catch(() => undefined);
  return () => void on.then(() => m.deactivate(tag)).catch(() => undefined);
}
