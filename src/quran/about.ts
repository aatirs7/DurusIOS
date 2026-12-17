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

/*
  The same words laid out to be taken in at a glance (owner, 17 Dec: "more
  digestible, it doesn't just have to be paragraphs"): one sentence first, its
  place in the order of revelation, then the story, what is inside ayah by
  ayah, and the name. Only split and sorted; nothing is reworded.
*/
export type AboutPart = { label: string | null; text: string };
export type AboutStep = { head: string | null; text: string; ayahs: string | null; from: number | null; /* Its places in the surah, first and last ayah of each. */ spans: [number, number][] };
export type AboutView = { order: number | null; lead: string; rest: string; story: AboutPart[]; inside: AboutStep[]; name: AboutPart[] };

const WORDS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh"];
const HEADS = /\s*(Context of Revelation|Name and Ayah Count|Surah Overview):$/;

/* Up to where the next sentence begins. */
function firstSentence(text: string): number {
  for (const m of text.matchAll(/[.!?]["”’)\]]*\s+(?=["“‘(]?\p{Lu})/gu)) {
    if (!/\b(no|vv|i\.e|e\.g|ca)\.$/i.test(text.slice(0, m.index + 1))) return m.index + m[0].length;
  }
  return text.length;
}

function step(text: string, last: number): AboutStep {
  const m = /\s*\[(\d[\d\s,–-]*)\][.,]?$/.exec(text);
  const said = m ? text.slice(0, m.index) : text;
  const parts = m ? m[1].replace(/–/g, "-").split(",").map((x) => x.trim()) : [];
  const from = parts.length ? parseInt(parts[0], 10) : 0;
  const head = /^([^:.]{3,48}):\s+(?=\S)/.exec(said);
  return {
    head: head ? head[1] : null,
    text: head ? said.slice(head[0].length) : said,
    ayahs: parts.length ? parts.join(", ") : null,
    from: from >= 1 && from <= last ? from : null,
    spans: parts.flatMap((x): [number, number][] => {
      const [a, b] = x.split("-").map(Number);
      return a >= 1 && a <= last ? [[a, Math.min(last, b >= a ? b : a)]] : [];
    }),
  };
}

/*
  A passage as thoughts short enough for a card each (owner, 17 Dec: not
  "going down like a document"): whole sentences together up to `room`
  letters; a longer sentence is parted at a semicolon or comma. Joined with
  spaces they are the passage again, word for word.
*/
export function thoughts(text: string, room = 190): string[] {
  const out: string[] = [];
  let left = text.trim();
  let card = "";
  const push = (x: string) => {
    if (card && card.length + 1 + x.length <= room) card = `${card} ${x}`;
    else {
      if (card) out.push(card);
      card = x;
    }
  };
  while (left) {
    const at = firstSentence(left);
    let one = left.slice(0, at).trim();
    left = left.slice(at).trim();
    while (one.length > room * 1.35) {
      const part = one.slice(0, room);
      const cut = Math.max(part.lastIndexOf("; "), part.lastIndexOf(", "), part.lastIndexOf(": "));
      const k = cut > room * 0.35 ? cut + 1 : part.lastIndexOf(" ");
      if (k <= 0) break;
      push(one.slice(0, k).trim());
      one = one.slice(k).trim();
    }
    push(one);
  }
  if (card) out.push(card);
  return out;
}

/* Which city a surah's own "where" names first; null when it says the scholars differ or that it is of both. */
export function cityOf(text: string): "makkah" | "madinah" | null {
  if (/\beither\b|difference of opinion|different opinions|\bboth\b|between Makkah|in its beginning|beginning is Makkan/i.test(text)) return null;
  const m = /\b(Makk|Mecc|Madin|Medin)/i.exec(text);
  return m ? (/^m[ae]d/i.test(m[1]) ? "madinah" : "makkah") : null;
}

export function viewAbout(about: SurahAbout, last: number): AboutView {
  /* A few surahs have their headings at the end of the paragraph before. */
  const sections: AboutSection[] = [];
  for (const s of about.sections) {
    sections.push({ title: s.title, items: [] });
    for (const i of s.items) {
      const h = HEADS.exec(i.text);
      const text = h ? i.text.slice(0, h.index) : i.text;
      if (text) sections[sections.length - 1].items.push({ label: i.label, text });
      if (h) sections.push({ title: h[1], items: [] });
    }
  }
  const of = (t: RegExp) => sections.filter((s) => t.test(s.title)).flatMap((s) => s.items);
  const theme = of(/theme/i).map((i) => i.text).join(" ");
  const at = firstSentence(theme);
  /* Four surahs have their name and virtue listed under the context. */
  const naming = /^(name|ayah count|virtue)/i;
  const told = of(/context/i);
  const context = told.filter((i) => !naming.test(i.label ?? ""));
  const when = context.filter((i) => /chron|order|time/i.test(i.label ?? ""));
  const nth = /counted as (?:the )?(?:(\d+)|([a-z]+))(?:st|nd|rd|th)? surah/i.exec(when.map((i) => i.text).join(" "));
  const order = nth ? (nth[1] ? Number(nth[1]) : WORDS.indexOf(nth[2].toLowerCase()) + 1) : 0;
  const asked = (l: string | null) => (l === null ? null : /^era$/i.test(l) ? "Where" : /^context/i.test(l) ? "Why" : /^(chronology|time|order.*)$/i.test(l) ? "When" : l);
  const known = /theme|context|name|overview/i;
  return {
    order: order >= 1 && order <= 114 ? order : null,
    lead: theme.slice(0, at).trim(),
    rest: theme.slice(at).trim(),
    story: context.map((i) => ({ label: asked(i.label), text: i.text })),
    inside: of(/overview/i).map((i) => step(i.text, last)),
    name: [...[...of(/name/i), ...told.filter((i) => naming.test(i.label ?? ""))].map((i) => ({ label: i.label === "Name" ? null : i.label, text: i.text })), ...sections.filter((s) => !known.test(s.title)).flatMap((s) => s.items)],
  };
}
