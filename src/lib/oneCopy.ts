import { Platform } from "react-native";

/*
  One copy of each page at most (owner, 13 Dec 2026). On iPhone the router
  does it alone: opening a page that is already further back brings it to the
  front. On Android that reorders the whole stack, and the screens library
  there cannot take it: the pages come apart and Durus closes (seen on the
  emulator, 27 Dec 2026). So on Android a page is only matched when it is the
  one in front, which is all a double tap needs; otherwise it opens anew.
*/
type Route = { name: string; params?: object; state?: State };
type State = { index?: number; routes: readonly Route[] };

const idOf = (name: string, params: object | undefined) => (name === "surah/[n]" ? `${name} ${String((params as { n?: unknown } | undefined)?.n ?? "")}` : name);

/* The page in front, in the app's own stack (the router keeps that inside one route of its own). */
export function inFront(root: State | undefined): string | undefined {
  let s = root;
  if (s?.routes.length === 1 && s.routes[0].name === "__root") s = s.routes[0].state;
  const r = s?.routes[s.index ?? s.routes.length - 1];
  return r ? idOf(r.name, r.params) : undefined;
}

export function androidCopy(name: string, params: object | undefined, root: State | undefined): string | undefined {
  const id = idOf(name, params);
  return inFront(root) === id ? id : undefined;
}

/* For `dangerouslySingular`: the router's own rule on iPhone, the one above on Android. */
export function oneCopy(rootState: () => unknown): true | ((name: string, params: object) => string | undefined) {
  return Platform.OS === "android" ? (name, params) => androidCopy(name, params, rootState() as State | undefined) : true;
}
