/* clean.mts <tag> <part> <of> <voice> [cap]: every fetched ayah, as recorded, recited to the app's checker. */
import { have, pcm, recite } from "./lib.mts";
const [tag, part, of, voice, cap = "99999"] = process.argv.slice(2);
const all = [...have].sort((x, y) => (x[2] * 7919 + x[0] * 31 + x[1]) % 1009 - (y[2] * 7919 + y[0] * 31 + y[1]) % 1009).slice(0, Number(cap));
await recite(`${tag}-${part}`, all.filter((_, i) => i % Number(of) === Number(part)).map(([r, s, a]) => ({ id: `${r}:${s}:${a}`, r, s, a })), (c: any) => pcm(c.r, c.s, c.a), [voice]);
process.exit(0);
