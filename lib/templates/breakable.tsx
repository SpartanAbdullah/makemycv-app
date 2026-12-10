import { Fragment, type CSSProperties } from "react";
import { separatorPieces } from "../pdf/lineBreaks";

/**
 * A long email or link in a narrow column of the PREVIEW (detail sweep F34).
 *
 * The sidebars used `word-break: break-all`, which ends a line wherever it
 * is full: "rajesh.subramaniam.krishna" / "murthy@example.com", or one
 * letter of ".com" alone on the next line. The PDF has ended such a line
 * after `.` `/` `-` `_` or before `@` since 2026-12 (`SidebarLine`), so the
 * same address read differently on screen and on paper.
 *
 * `Breakable` offers the browser the PDF's own break points
 * (`separatorPieces`, short pieces joined to a neighbour) as `<wbr>`, and
 * `breakAtSeparators` lets a piece with no separator that is still wider
 * than the column be cut, so nothing can run out of the band. A string that
 * fits is left whole. The text itself is unchanged: `<wbr>` adds no
 * character, so copying the address gives the address.
 */
export const breakAtSeparators: CSSProperties = {
  wordBreak: "normal",
  overflowWrap: "anywhere",
};

export const Breakable = ({ text }: { text: string }) => {
  // Runs of text between two break points. Words with no separator stay in
  // one run with their neighbours ("+971 50 000 0202" is a single text node).
  const runs: string[] = [];
  let current = "";
  text.split(" ").forEach((word, w) => {
    if (w > 0) current += " ";
    separatorPieces(word).forEach((piece, i) => {
      if (i > 0) {
        runs.push(current);
        current = "";
      }
      current += piece;
    });
  });
  runs.push(current);
  return (
    <>
      {runs.map((run, i) => (
        <Fragment key={i}>
          {i > 0 ? <wbr /> : null}
          {run}
        </Fragment>
      ))}
    </>
  );
};
