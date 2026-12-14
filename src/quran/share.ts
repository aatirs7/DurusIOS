import type { TranslationPart } from "./qf";

/*
  The text an ayah share sends (the owner, 14 Dec 2026: share should carry
  the Arabic and the translation, not just the reference).

  Pure, so it is tested on its own, and the share sheet's preview draws from
  the same parts it joins, so what is previewed is what is sent.

  The Arabic is the reader's Tanzil Uthmani text, verbatim. The translation is
  the learner's chosen Quran Foundation translation, as delivered, never AI
  text; when it is in, its name goes with it as attribution.
*/

export type ShareParts = { arabic: boolean; translation: boolean; reference: boolean };
export const DEFAULT_SHARE_PARTS: ShareParts = { arabic: true, translation: true, reference: true };
export const SHARE_LINK = "durus.space";

export type ShareBlock = { kind: "arabic" | "translation" | "reference" | "link"; text: string };

export type ShareInput = {
  surahName: string;
  surah: number;
  from: number;
  to: number;
  /* One Arabic line per ayah, from `from` to `to`. */
  arabic: string[];
  /* One plain translation per ayah, or null where there is none. */
  translation: (string | null)[] | null;
  translationName: string | null;
  parts: ShareParts;
};

const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

/* A translation's text parts only: footnote marks dropped, spacing tidied. */
export function plainTranslation(parts: TranslationPart[] | null | undefined): string | null {
  if (!parts) return null;
  const t = parts
    .map((p) => ("text" in p ? p.text : ""))
    .join("")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return t || null;
}

export function shareReference(i: Pick<ShareInput, "surahName" | "surah" | "from" | "to">): string {
  return `${i.surahName} ${i.surah}:${i.from}${i.to > i.from ? `-${i.to}` : ""}`;
}

/* Whether every ayah in the range has a translation to send. */
export function hasTranslation(i: Pick<ShareInput, "translation" | "from" | "to">): boolean {
  const n = i.to - i.from + 1;
  return !!i.translation && i.translation.length >= n && i.translation.slice(0, n).every((t) => !!t && t.trim().length > 0);
}

/*
  The parts that will really go: a part with nothing to send is left out, and
  if that leaves none, the reference goes, so a share is never empty.
*/
export function effectiveParts(i: Pick<ShareInput, "translation" | "from" | "to">, parts: ShareParts): ShareParts {
  const out = { ...parts, translation: parts.translation && hasTranslation(i) };
  if (!out.arabic && !out.translation && !out.reference) out.reference = true;
  return out;
}

export function composeShare(i: ShareInput): { blocks: ShareBlock[]; message: string } {
  const parts = effectiveParts(i, i.parts);
  const many = i.to > i.from;
  const blocks: ShareBlock[] = [];
  if (parts.arabic) {
    const lines = i.arabic.slice(0, i.to - i.from + 1).map((a, k) => (many ? `${a} (${toArabicDigits(i.from + k)})` : a));
    blocks.push({ kind: "arabic", text: lines.join(" ") });
  }
  if (parts.translation && i.translation) {
    const lines = i.translation.slice(0, i.to - i.from + 1).map((t, k) => (many ? `(${i.from + k}) ${t}` : (t ?? "")));
    blocks.push({ kind: "translation", text: lines.join("\n") });
  }
  const credit = parts.translation && i.translationName ? i.translationName : null;
  const ref = parts.reference ? shareReference(i) : null;
  const foot = ref && credit ? `${ref}, ${credit}` : ref ?? (credit ? `Translation: ${credit}` : null);
  if (foot) blocks.push({ kind: "reference", text: foot });
  blocks.push({ kind: "link", text: SHARE_LINK });

  /* Paragraphs apart, with the link tucked under the reference line. */
  let message = "";
  for (const b of blocks) {
    if (!message) message = b.text;
    else message += (b.kind === "link" && foot ? "\n" : "\n\n") + b.text;
  }
  return { blocks, message };
}
