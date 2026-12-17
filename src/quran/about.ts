/*
  A surah's background: when and why it was revealed, what it is about, its
  names (owner, 17 Dec: "is this from Mecca or Medina, context"). The words
  are Quran Foundation's chapter info, adapted from a named tafsir, shown as
  written and never AI text. The server turns their markup into these parts
  (parseAbout); the app shows them (src/components/AboutSurah.tsx).
*/
export type AboutItem = { label: string | null; text: string };
export type AboutSection = { title: string; items: AboutItem[] };
export type SurahAbout = { surah: number; source: string; sections: AboutSection[] };

const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/* Paragraphs and list items, under the headings ("Context of Revelation:") they follow. */
export function parseAbout(html: string): AboutSection[] {
  const out: AboutSection[] = [];
  let waiting: string | null = null;
  for (const m of html.matchAll(/<(p|li|h\d)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const text = plain(m[2]);
    if (!text) continue;
    const head = m[1] !== "li" && text.length < 60 && text.endsWith(":") ? text.slice(0, -1).trim() : null;
    if (head) {
      /* A label left alone on its line belongs to the paragraph after it. */
      if (/^(context|era|chronology|name)$/i.test(head)) waiting = head;
      else out.push({ title: head, items: [] });
      continue;
    }
    if (out.length === 0) out.push({ title: "", items: [] });
    const strong = m[1] === "li" ? null : /^\s*(?:<(?!strong)[^>]+>\s*)*<strong>([\s\S]*?)<\/strong>/i.exec(m[2]);
    const label = strong ? /^([^:]{2,50}):$/.exec(plain(strong[1]))?.[1] ?? null : null;
    out[out.length - 1].items.push({ label: label ?? waiting, text: label ? text.slice(label.length + 1).trim() : text });
    waiting = null;
  }
  return out.filter((s) => s.items.length > 0);
}
