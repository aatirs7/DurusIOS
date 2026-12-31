import { useMayPreview } from "@/wrapped/store";

import { canRecite } from "./native";

/*
  Who sees "listen and count". It has been tried on recordings
  (scripts/dhikr-bench) but not yet through a phone's own microphone, so the
  owner has it first. Set `everyone` once they have tried it and said yes.
*/
export const aloudGate = { everyone: false };
export function useCountAloud(): boolean {
  const mine = useMayPreview();
  return (aloudGate.everyone || mine) && canRecite();
}
