import { makeMutable } from "react-native-reanimated";

/*
  The wind through the meadow (owner, 14 Dec: rustle the flowers when a finger
  runs through them on Search). Where the finger is, across the screen, and
  how hard it pushes, -1 to 1. Every meadow stem leans by these, more the
  nearer it stands, and springs back when the finger lifts. Two plain shared
  values, so worklets capture only these.
*/
export const windX = makeMutable(-1000);
export const windPush = makeMutable(0);
