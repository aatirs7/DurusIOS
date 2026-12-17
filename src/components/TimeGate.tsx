import { useTimeSpentClock } from "@/lib/timeSpent";

/* Counts time reading, listening and reciting for the Week page (src/lib/timeSpent.ts). */
export function TimeGate() {
  useTimeSpentClock();
  return null;
}
