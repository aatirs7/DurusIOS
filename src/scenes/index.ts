import type { PrivateKey } from "@/theme/tokens";

import { andalus } from "./andalus";
import { cherry } from "./cherry";
import { moonlit } from "./moonlit";
import { princess } from "./princess";
import { rose } from "./rose";
import type { Scene } from "./types";
import { winter } from "./winter";

export const SCENES: Readonly<Record<PrivateKey, Scene>> = { princess, moonlit, andalus, rose, cherry, winter };
export type { Scene } from "./types";
