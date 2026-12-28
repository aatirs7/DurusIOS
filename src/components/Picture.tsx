import { File, Paths } from "expo-file-system";
import { useEffect, useRef, type ReactNode } from "react";
import { Platform, Share, View } from "react-native";
import Svg, { ForeignObject, Rect } from "react-native-svg";

import { saveCopy } from "@/lib/saveCopy";

/*
  Any of the app's own views as a picture to share (owner, 17 Dec: share an
  image of the mushaf page). Drawn once out of sight inside an Svg, whose
  toDataURL gives a PNG of it at the screen's sharpness, so it needs no
  connection and no new build. `onDone` hears whether it worked; then this is
  taken away again.
*/

/* Time for the text inside to be laid out, and how long a picture may take. */
const SETTLE_MS = 400;
const GIVE_UP_MS = 6000;

export function Picture({ width, height, ground, name, art, children, onDone }: { width: number; height: number; ground: string; name: string; /* Svg nodes drawn behind the views. */ art?: ReactNode; children: ReactNode; onDone: (ok: boolean) => void }) {
  const svg = useRef<Svg>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const w = Math.round(width);
  const h = Math.round(height);
  useEffect(() => {
    let over = false;
    const end = (ok: boolean) => {
      if (over) return;
      over = true;
      done.current(ok);
    };
    const draw = setTimeout(() => {
      try {
        svg.current?.toDataURL(
          (b64) => {
            /* Too late: it has been given up on. */
            if (over) return;
            try {
              const uri = savePng(b64, name);
              end(!!uri);
              if (!uri) return;
              /* Android's share sheet cannot carry a file: there it is saved to a folder the reader picks. */
              if (Platform.OS === "android") void saveCopy(new File(uri), "image/png");
              else void Share.share({ url: uri }).catch(() => undefined);
            } catch {
              end(false);
            }
          },
          { width: w, height: h },
        );
      } catch {
        end(false);
      }
    }, SETTLE_MS);
    const giveUp = setTimeout(() => end(false), GIVE_UP_MS);
    return () => {
      over = true;
      clearTimeout(draw);
      clearTimeout(giveUp);
    };
  }, [w, h, name]);
  return (
    <View testID="picture" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: -3 * w, top: 0, width: w, height: h }}>
      <Svg ref={svg} width={w} height={h}>
        <Rect x={0} y={0} width={w} height={h} fill={ground} />
        {art}
        <ForeignObject x={0} y={0} width={w} height={h}>
          <View collapsable={false} style={{ width: w, height: h, backgroundColor: art ? "transparent" : ground }}>
            {children}
          </View>
        </ForeignObject>
      </Svg>
    </View>
  );
}

/* The PNG in the phone's cache, for the share sheet to read; null when nothing came back. */
export function savePng(b64: string | undefined, name: string): string | null {
  const raw = atob((b64 ?? "").replace(/^data:[^,]*,/, "").replace(/\s+/g, ""));
  /* Anything this small is not a page. */
  if (raw.length < 1000) return null;
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const f = new File(Paths.cache, `${name}.png`);
  if (f.exists) f.delete();
  f.create();
  f.write(bytes);
  return f.uri;
}
