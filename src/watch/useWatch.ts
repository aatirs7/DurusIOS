import { useEffect } from "react";

import { startWatch } from "./sync";

/* Keeps the Apple Watch app current while Durus is open. Does nothing without the bridge (sync.ts). */
export function useWatch(): void {
  useEffect(() => startWatch(), []);
}
