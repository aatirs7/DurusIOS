import { useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";

/*
  One Durus at a time, on Android only.

  Closing with Back and opening again straight away starts the new window
  before the old one has gone, both in the same JavaScript. Two of the
  account provider at once is an error, and Durus stayed on "Something went
  wrong" (seen on the emulator, 27 Dec 2026). So the newest window waits for
  the one before it to leave, and an older one steps aside at once.

  iPhone has a single window: its children are drawn as they always were.
*/
type Root = { look: () => void };
const roots: Root[] = [];
let holder: Root | null = null;
const lookAgain = () => [...roots].forEach((r) => r.look());

export function OneRoot({ children }: { children: ReactNode }) {
  return Platform.OS === "android" ? <Turn>{children}</Turn> : children;
}

function Turn({ children }: { children: ReactNode }) {
  const [me] = useState<Root>(() => ({ look: () => undefined }));
  const [mine, setMine] = useState(false);
  useEffect(() => {
    me.look = () => setMine(roots[roots.length - 1] === me && (holder === null || holder === me));
    roots.push(me);
    lookAgain();
    return () => {
      roots.splice(roots.indexOf(me), 1);
      lookAgain();
    };
  }, [me]);
  return mine ? <Held by={me}>{children}</Held> : null;
}

/* Holds the place for as long as the app inside is really there. */
function Held({ by, children }: { by: Root; children: ReactNode }) {
  useEffect(() => {
    holder = by;
    return () => {
      if (holder === by) holder = null;
      lookAgain();
    };
  }, [by]);
  return children;
}
