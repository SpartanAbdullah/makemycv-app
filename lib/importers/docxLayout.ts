/**
 * A Word file's tables and text boxes, read in the order a person reads them
 * (5B, 2026-12-20).
 *
 * mammoth's raw text walks the file as it is stored. That is the reading
 * order for plain paragraphs, and it is not for three things Word CVs are
 * built from:
 *   - a layout table with a sidebar cell on every row: read row by row, the
 *     sidebar's sections cut the main column's sections in pieces;
 *   - a table of "label | value" rows: each cell came out as a line of its
 *     own, so "Nationality" and "Egyptian" were two unrelated lines;
 *   - text boxes: stored in the order they were drawn, and every one of them
 *     twice (Word keeps a copy for old versions in mc:Fallback).
 *
 * This reads word/document.xml itself, and only when the file has a table or
 * a text box: a file with neither is read by mammoth exactly as before.
 *
 *   label | value rows     one line a row: "Nationality: Egyptian"
 *   other one-line rows    one line a row, cells joined with " | "
 *   two-column layout      (two cells on every row, a heading or a contact
 *   table                  line in each column) column by column
 *   any other table        row by row, each cell whole
 *   text boxes             by place on the page: the column with the top
 *                          box first, each column top to bottom
 *
 * A list paragraph gets its "• " back (mammoth drops it), which the parser
 * reads as a bullet.
 *
 * The caller checks the result against mammoth's text and keeps mammoth's
 * when this one lost anything (`coversText`). Pure apart from the XML it is
 * handed; `docxLayout.test.ts` runs it on hand-written XML.
 */

type Token = { open: boolean; close: boolean; name: string; attrs: string; text?: string };

type Block =
  | { kind: "p"; text: string; boxes: Box[] }
  | { kind: "tbl"; rows: Block[][][] };
type Box = { x: number | null; y: number | null; blocks: Block[] };

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescapeXml = (s: string) =>
  s.replace(/&(?:(amp|lt|gt|quot|apos)|#(\d+)|#x([0-9a-f]+));/gi, (_m, n, dec, hex) =>
    n ? ENT[n.toLowerCase()] : String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16)),
  );

function tokenize(xml: string): Token[] {
  const out: Token[] = [];
  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    if (m[5] !== undefined) out.push({ open: false, close: false, name: "#text", attrs: "", text: m[5] });
    else out.push({ open: m[1] !== "/", close: m[1] === "/" || m[4] === "/", name: m[2], attrs: m[3] });
  }
  return out;
}

/** Does the file have anything this module reads differently from mammoth? */
export function hasLayoutParts(documentXml: string): boolean {
  return /<w:tbl[\s>]|<w:txbxContent[\s>]/.test(documentXml);
}

export type DocxLayoutReading = {
  text: string;
  /** True when a layout table or text boxes were put in column order. */
  columnsRead: boolean;
};

export function readDocxLayout(
  documentXml: string,
  /** True for a line that is a section heading or a contact detail. */
  isAnchorLine: (text: string) => boolean,
): DocxLayoutReading {
  const tokens = tokenize(documentXml);
  let at = 0;
  let columnsRead = false;

  const skipTo = (name: string) => {
    let depth = 1;
    while (at < tokens.length && depth > 0) {
      const t = tokens[at++];
      if (t.name !== name) continue;
      if (t.open && !t.close) depth++;
      else if (!t.open) depth--;
    }
  };

  function paragraph(): Block {
    let text = "";
    let listed = false;
    const boxes: Box[] = [];
    let x: number | null = null;
    let y: number | null = null;
    let axis: "h" | "v" | null = null;
    while (at < tokens.length) {
      const t = tokens[at++];
      if (t.name === "w:p" && !t.open) break;
      if (!t.open) {
        if (t.name === "wp:positionH" || t.name === "wp:positionV") axis = null;
        continue;
      }
      switch (t.name) {
        case "mc:Fallback":
          if (!t.close) skipTo("mc:Fallback");
          break;
        case "w:numPr":
          listed = true;
          break;
        case "w:t":
          if (!t.close) {
            while (at < tokens.length && !(tokens[at].name === "w:t" && !tokens[at].open)) {
              if (tokens[at].name === "#text") text += unescapeXml(tokens[at].text ?? "");
              at++;
            }
            at++;
          }
          break;
        case "w:tab":
          text += " ";
          break;
        case "w:br":
        case "w:cr":
          text += "\n";
          break;
        case "wp:positionH":
          axis = "h";
          break;
        case "wp:positionV":
          axis = "v";
          break;
        case "wp:posOffset": {
          const n = Number(tokens[at]?.text);
          if (Number.isFinite(n)) {
            if (axis === "h") x = n;
            else if (axis === "v") y = n;
          }
          break;
        }
        case "w:txbxContent":
          if (!t.close) {
            boxes.push({ x, y, blocks: blocks("w:txbxContent") });
            x = null;
            y = null;
          }
          break;
        default:
      }
    }
    const clean = text
      .split("\n")
      .map((l) => l.replace(/[ \t\u00a0]+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
    return { kind: "p", text: clean && listed ? `• ${clean}` : clean, boxes };
  }

  function table(): Block {
    const rows: Block[][][] = [];
    while (at < tokens.length) {
      const t = tokens[at++];
      if (t.name === "w:tbl" && !t.open) break;
      if (t.name === "w:tr" && t.open && !t.close) {
        const cells: Block[][] = [];
        while (at < tokens.length) {
          const c = tokens[at++];
          if (c.name === "w:tr" && !c.open) break;
          if (c.name === "w:tc" && c.open && !c.close) cells.push(blocks("w:tc"));
        }
        rows.push(cells);
      }
    }
    return { kind: "tbl", rows };
  }

  function blocks(until: string | null): Block[] {
    const out: Block[] = [];
    while (at < tokens.length) {
      const t = tokens[at++];
      if (until && t.name === until && !t.open) break;
      if (!t.open) continue;
      if (t.name === "mc:Fallback" && !t.close) skipTo("mc:Fallback");
      else if (t.name === "w:p" && !t.close) out.push(paragraph());
      else if (t.name === "w:tbl" && !t.close) out.push(table());
    }
    return out;
  }

  /* ── Rendering ───────────────────────────────────────────────────────── */

  const letters = (lines: string[]) => lines.join("").replace(/\s/g, "").length;

  function orderBoxes(boxes: Box[]): Box[] {
    if (boxes.length < 2 || boxes.some((b) => b.x === null || b.y === null)) return boxes;
    const xs = [...new Set(boxes.map((b) => b.x as number))].sort((a, b) => a - b);
    // Columns: the widest step between two left edges, when it is over an inch.
    let cut = -1;
    let step = 914_400;
    for (let i = 1; i < xs.length; i++) {
      if (xs[i] - xs[i - 1] > step) {
        step = xs[i] - xs[i - 1];
        cut = (xs[i] + xs[i - 1]) / 2;
      }
    }
    const byY = (a: Box, b: Box) => (a.y as number) - (b.y as number) || (a.x as number) - (b.x as number);
    if (cut < 0) return [...boxes].sort(byY);
    const left = boxes.filter((b) => (b.x as number) < cut).sort(byY);
    const right = boxes.filter((b) => (b.x as number) >= cut).sort(byY);
    columnsRead = true;
    // The column that starts higher on the page leads; on a tie (within a
    // third of an inch) the one with more text, which is the main column.
    const dy = (left[0].y as number) - (right[0].y as number);
    const size = (col: Box[]) => letters(col.flatMap((b) => render(b.blocks)));
    const leftFirst = Math.abs(dy) > 304_800 ? dy < 0 : size(left) >= size(right);
    return leftFirst ? [...left, ...right] : [...right, ...left];
  }

  function renderTable(rows: Block[][][]): string[] {
    const cellLines = rows.map((cells) => cells.map((c) => render(c)));
    const oneLiners = cellLines.every((cells) => cells.every((c) => c.length <= 1 && !(c[0] ?? "").includes("\n")));
    if (oneLiners) {
      return cellLines
        .map((cells) => cells.map((c) => c[0] ?? "").filter(Boolean))
        .filter((cells) => cells.length > 0)
        .map((cells) => {
          if (cells.length === 2 && cells[0].length <= 32 && !/[:|]/.test(cells[0])) return `${cells[0]}: ${cells[1]}`;
          if (cells.length === 2 && /:$/.test(cells[0])) return `${cells[0]} ${cells[1]}`;
          return cells.join(" | ");
        });
    }
    const twoWide = cellLines.length >= 2 && cellLines.every((cells) => cells.length === 2);
    if (twoWide) {
      const left = cellLines.flatMap((cells) => cells[0]);
      const right = cellLines.flatMap((cells) => cells[1]);
      if (left.some(isAnchorLine) && right.some(isAnchorLine)) {
        columnsRead = true;
        // The main column (more text) first, then the sidebar.
        return letters(left) >= letters(right) ? [...left, ...right] : [...right, ...left];
      }
    }
    return cellLines.flatMap((cells) => cells.flat());
  }

  function render(list: Block[]): string[] {
    const out: string[] = [];
    const boxes = list.flatMap((b) => (b.kind === "p" ? b.boxes : []));
    let boxesOut = false;
    for (const b of list) {
      if (b.kind === "tbl") {
        out.push(...renderTable(b.rows));
        continue;
      }
      if (b.text) out.push(...b.text.split("\n"));
      // Every box of this run of paragraphs, in page order, where the first one is anchored.
      if (b.boxes.length > 0 && !boxesOut) {
        boxesOut = true;
        for (const box of orderBoxes(boxes)) out.push(...render(box.blocks));
      }
    }
    return out;
  }

  // The body only: w:body's children. (Tokens outside it are declarations.)
  while (at < tokens.length && !(tokens[at].name === "w:body" && tokens[at].open)) at++;
  at++;
  const text = render(blocks("w:body")).join("\n");
  return { text, columnsRead };
}

/**
 * True when `ours` holds every line of `theirs` (mammoth's text), spaces
 * aside. The caller keeps mammoth's reading when it does not: reading a
 * table in a better order must never cost a line of the CV.
 */
export function coversText(ours: string, theirs: string): boolean {
  const squash = (s: string) => s.replace(/[\s\u00a0]+/g, "");
  const hay = squash(ours);
  const lines = [...new Set(theirs.split(/\r?\n/).map(squash).filter((l) => l.length >= 2))];
  if (lines.length === 0) return hay.length > 0;
  return lines.every((l) => hay.includes(l));
}
