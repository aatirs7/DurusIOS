import type { AskAnswer } from "./remote";
import SEED from "./askSeed.json";

/*
  Common searches answered on the phone itself: the checked answers from the
  server's book (server/app-seed.ts), so the first try opens at once, even
  offline. Exact words first, then the words without pure framing, the same
  rule the server uses ("verses about hope" is "hope").
*/

/* A copy of server/ask.ts canonicalQuery; askSeed.node.test.ts keeps them the same. */
const FRAME_START = /^(?:please |can you |could you )?(?:(?:tell me |show me )?(?:what|where) (?:does|do|did) (?:the )?(?:quran|quraan|koran|allah|god|islam) (?:say|says|talk|speak|mention)(?: anything)? (?:about|on|regarding) |(?:what|where) (?:the )?(?:quran|allah) (?:says|said) (?:about|on) |where (?:in|does) the quran (?:talk about|mention|speak about) |where in the quran (?:is|are) |(?:show me |give me |find |is there |are there )?(?:a |an |any |some )?(?:quran |quranic )?(?:verses|verse|ayahs|ayat|ayaat|ayah|passages|passage) (?:about|on|for|regarding|that talks? about|that mentions?|mentioning) |(?:the )?quran on |tell me about )/;
const FRAME_END = / (?:in the quran|in quran|in the quraan|according to the quran)$/;
export function canonicalQuery(q: string): string {
  const c = q.replace(FRAME_START, "").replace(FRAME_END, "").trim();
  return c.length >= 3 ? c : q;
}

const seed = SEED as Record<string, AskAnswer>;

/* The ready answer for an askKey, or null. */
export function seedAnswer(key: string): AskAnswer | null {
  const c = canonicalQuery(key);
  return seed[key] ?? seed[c] ?? seed[c.startsWith("the ") ? c.slice(4) : `the ${c}`] ?? null;
}
