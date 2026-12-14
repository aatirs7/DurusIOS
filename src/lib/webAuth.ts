/*
  Web only: Google and Apple sign in by leaving the page for the provider and
  coming back to /sso-callback (the phone's in-app browser sheet cannot work
  in a browser tab: the page's isolation headers cut a popup off from it).
  These remember where to land afterwards, and let a page keep what the
  learner chose before leaving (onboarding does).
*/
const RETURN = "durus-sso-return";

export function rememberReturn(path: string): void {
  try {
    sessionStorage.setItem(RETURN, path);
  } catch {
    /* Lands on Search instead. */
  }
}

/* Where to go after the callback, once. Only a path on this site. */
export function takeReturn(): string {
  try {
    const p = sessionStorage.getItem(RETURN);
    sessionStorage.removeItem(RETURN);
    if (p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/sso-callback")) return p;
  } catch {
    /* Fall through. */
  }
  return "/home";
}

export function stash(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* The page starts fresh instead. */
  }
}

export function peekStash<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function dropStash(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Nothing kept. */
  }
}
