/*
  Searches that may come from someone thinking about ending their life or
  hurting themselves. Search still shows its ayahs; this only adds a card
  above them pointing to people who can help now (components/CrisisCard.tsx).

  Matched on the phone, before any answer comes back, so the card is there
  offline and at once. Phrases rather than single words, so "suicide in
  Islam" or "kill" alone do not trip it; "suicide" and "suicidal" on their
  own do, since a short search like that is worth the card.
*/
const PHRASES = [
  /\bsuicid(e|al)\b/,
  /\b(want|wanna|going|wish|ready) (to )?die\b/,
  /\bwish i (was|were) dead\b/,
  /\bkill(ing)? my ?self\b/,
  /\bend(ing)? (my|it all|my own) ?(life)?\b.*\b(life|all)\b/,
  /\bend it all\b/,
  /\btake my (own )?life\b/,
  /\b(dont|don't|do not) want to (live|be alive|exist)\b/,
  /\bno (reason|point) (to|in) (live|living)\b/,
  /\bbetter off dead\b/,
  /\b(hurt|harm|cut)(ing)? my ?self\b/,
  /\bself[- ]?harm\b/,
];

export function soundsLikeCrisis(query: string): boolean {
  const q = query.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  if (q.length < 4) return false;
  return PHRASES.some((p) => p.test(q));
}
