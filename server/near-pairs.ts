/* Calibrates near matches in ask.ts (REUSE, CHECK): npx tsx server/near-pairs.ts. Paced for the free embedding limit. */
import { readFileSync } from "node:fs";
import { embedMany, sameQuestion } from "./ask";
const env: Record<string, string> = {};
for (const l of readFileSync("server/.env.local", "utf8").split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].replace(/^"|"$/g, ""); }
const same: [string, string][] = [["womens rights","rights of women"],["is music haram","is it haram to listen to music"],["i lost my job","i just lost my job"],["i lost my job today","i lost my job"],["ruling on zakat","zakat ruling"],["i feel sad","im feeling sad"],["can a woman lead prayer","can women lead the prayer"],["is it ok to listen to songs","is music haram"],["my mom is sick","my mother is ill"],["punishment for apostasy","what happens if you leave islam"],["i cant sleep","insomnia"],["verses about hope","ayahs about hope"],["is music haram?","is music haram"]];
const diff: [string, string][] = [["i just lost my job","hardship"],["i just lost my job","job"],["i lost my job","looking for a job"],["my mom died","my mom is sick"],["my dad died","my mom died"],["is music haram","is singing haram"],["ruling on zakat","zakat"],["is alcohol haram","is weed haram"],["womens rights","husband rights"],["my wife wants a divorce","divorce"],["i feel lonely after moving","loneliness"],["is pork haram","is shrimp haram"],["is it haram to eat pork","is it haram to sell pork"],["zakat on gold","zakat on silver"],["fasting while sick","fasting while pregnant"],["can a man marry 4 wives","can a woman marry 4 husbands"],["my mom died","my mom didnt die"],["can i marry a christian","can i marry a jew"],["can a muslim man marry a christian","can a muslim woman marry a christian"],["i lost my job","i quit my job"],["my son died","my daughter died"],["praying while traveling","fasting while traveling"],["is it haram to shave","is it haram to shave my beard"],["i hate my parents","i love my parents"],["i feel guilty for sinning","i keep sinning"],["masturbation","pornography"],["is interest haram","is insurance haram"]];
const cos = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return d / Math.sqrt(x * y); };
void (async () => {
  for (const [label, pairs] of [["SAME", same], ["DIFF", diff]] as const) {
    const v = await embedMany(pairs.flat(), env, 20000);
    if (!v) { console.log("embed failed"); return; }
    for (let i = 0; i < pairs.length; i++) {
      const sim = cos(v[2 * i], v[2 * i + 1]);
      const band = sim >= 0.985 ? "REUSE" : sim >= 0.93 ? ((await sameQuestion(pairs[i][0], pairs[i][1], env)) ? "CHECK:same" : "CHECK:diff") : "fresh";
      console.log(label, sim.toFixed(3), band.padEnd(10), pairs[i].join("  ~  "));
    }
    await new Promise((r) => setTimeout(r, 30000));
  }
})();
