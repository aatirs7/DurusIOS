import { memo, type ReactElement } from "react";

/*
  One row of the reader (an ayah, or a paragraph of the flowing layout),
  drawn again only when its signature changes (performance review, 16 Dec:
  every change, a tap, a word heard while reciting, a new mark, redrew every
  mounted row). The signature is built by the reader from everything the row
  shows; handlers go through a ref there, so a skipped row never holds a
  stale one.
*/
export type RowItem = number | number[];

/* Counted for the render test (src/quran/readerRows.test.tsx). */
export const rowDraws = { n: 0 };

export const ReaderRow = memo(
  function ReaderRow({ item, draw }: { item: RowItem; sig: string; draw: (item: RowItem) => ReactElement }) {
    rowDraws.n++;
    return draw(item);
  },
  (a, b) => a.sig === b.sig && a.item === b.item,
);
