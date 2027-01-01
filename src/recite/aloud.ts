import { useMayPreview } from "@/wrapped/store";

import { canRecite } from "./native";

/*
  Who sees "listen and count": everyone whose phone can listen (owner, 1 Jan:
  "turn mic on for everyone"). Set `everyone` to false to take it back to the
  owner's account only.
*/
export const aloudGate = { everyone: true };
export function useCountAloud(): boolean {
  const mine = useMayPreview();
  return (aloudGate.everyone || mine) && canRecite();
}
