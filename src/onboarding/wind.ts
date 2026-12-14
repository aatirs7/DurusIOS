import { makeMutable } from "react-native-reanimated";

/*
  A soft rustle through the meadow (owner, 14 Dec: the first version followed
  the finger left and right and felt stiff, fast and uniform; it should be a
  gentle, blurred stir). Where the finger is across the screen (windX), how
  stirred the flowers are, 0 to 1 (windStir: rises slowly while a finger
  moves, fades over a couple of seconds after), and a slow clock (windT) the
  stems sway on, each at its own pace and phase. Plain shared values, so
  worklets capture only these.
*/
export const windX = makeMutable(-1000);
export const windStir = makeMutable(0);
export const windT = makeMutable(0);
