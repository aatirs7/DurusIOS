import type { PrivateKey } from "@/theme/tokens";

import { andalus } from "./andalus";
import { cherry } from "./cherry";
import { moonlit } from "./moonlit";
import { princess } from "./princess";
import { rose } from "./rose";
import type { Scene } from "./types";
import { winter } from "./winter";
import { mughal } from "./mughal";
import { dubai } from "./dubai";
import { desert } from "./desert";
import { jade } from "./jade";
import { tulips } from "./tulips";
import { jasmine } from "./jasmine";
import { lanterns } from "./lanterns";
import { chicago } from "./chicago";

export const SCENES: Readonly<Record<PrivateKey, Scene>> = { princess, moonlit, andalus, rose, cherry, winter, mughal, dubai, desert, jade, tulips, jasmine, lanterns, chicago };
export type { Scene } from "./types";
