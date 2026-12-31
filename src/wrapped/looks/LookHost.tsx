import { useEffect, useState } from "react";
import { Modal } from "react-native";

import { useLookOpen, type LookName } from "../store";

import { glass } from "./Glass";
import { glow } from "./Glow";
import type { Look } from "./kit";
import { marble } from "./Marble";
import { paper } from "./Paper";
import { silk } from "./Silk";
import { lightTale, myTale, sampleTale, type Page } from "./tale";
import { Teller } from "./Teller";

export const LOOKS: Record<LookName, Look> = { paper, silk, marble, glass, glow };
const close = () => useLookOpen.setState({ look: null });

/* Opens a new look over the app when its preview asks for it. */
export function LookHost() {
  const look = useLookOpen((s) => s.look);
  const whose = useLookOpen((s) => s.whose);
  const [pages, setPages] = useState<Page[] | null>(null);
  useEffect(() => {
    if (!look) return setPages(null);
    let on = true;
    if (whose === "mine") void myTale().then((p) => on && setPages(p));
    else setPages(whose === "light" ? lightTale() : sampleTale());
    return () => {
      on = false;
    };
  }, [look, whose]);
  if (!look || !pages) return null;
  return (
    <Modal visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Teller look={LOOKS[look]} pages={pages} onDone={close} />
    </Modal>
  );
}
