/**
 * Two columns read as two columns (5B, 2026-12-20).
 *
 * pdf.js hands back pieces of text with their place on the page. The import
 * used to sort all of them by height and then by left edge, so on a page
 * with a sidebar every line of the sidebar was woven into the main column:
 * a skill became a job title, a phone number sat in the profile. 5A warns
 * about such a file; this reads it in order.
 *
 * How: find an empty vertical band (the gutter) that text on both sides
 * respects for the whole page, split the pieces at it, and hand each side
 * back whole. Lines that run across the band at the very top (the name) or
 * the very bottom stay where they are.
 *
 * The answer is one of three:
 *   "none"    one column, or nothing sure enough: the pieces come back as one
 *             block and the page is read exactly as before.
 *   "split"   one gutter, both sides look like columns of a CV.
 *   "unsure"  the page has columns this cannot read safely: more than one
 *             gutter (three zones), or full-width lines between the two
 *             columns. Read as before, and the caller shows 5A's warning.
 *
 * A wrong split of a one-column CV is the costly error: it would damage a
 * file that is read well today. So a split needs all of:
 *   - a band at least as wide as a line is tall (and 9pt), away from the
 *     page's edges;
 *   - at least four lines on each side of it;
 *   - no line across it except in one run at the top or the bottom;
 *   - on EACH side a line that is a section heading or a contact detail.
 * The last one is what keeps right-aligned dates, a label and value table and
 * a skills grid in one column: their second column has no heading.
 *
 * Pure: no pdf.js, no DOM. `pdfColumns.test.ts` runs it on made-up pages.
 */

export type PositionedItem = {
  str: string;
  transform: number[];
  width?: number;
  height?: number;
};

export type ColumnVerdict = "none" | "split" | "unsure";

export type ColumnReading<T extends PositionedItem> = {
  verdict: ColumnVerdict;
  /** The page's pieces in reading order, block by block. One block for "none" and "unsure". */
  blocks: T[][];
};

type Row<T> = { y: number; items: T[]; spans: Array<[number, number]> };

const xOf = (i: PositionedItem) => i.transform?.[4] ?? 0;
const yOf = (i: PositionedItem) => i.transform?.[5] ?? 0;
const hOf = (i: PositionedItem) => i.height || Math.abs(i.transform?.[3] ?? 0) || 10;

const MIN_ROWS = 10;
const MIN_SIDE_ROWS = 4;

export function readColumns<T extends PositionedItem>(
  items: readonly T[],
  /** True for a line that is a section heading or a contact detail. */
  isAnchorLine: (text: string) => boolean,
): ColumnReading<T> {
  const one: ColumnReading<T> = { verdict: "none", blocks: [items as T[]] };
  const real = items.filter((i) => typeof i.str === "string" && i.str.trim().length > 0);
  if (real.length < MIN_ROWS) return one;
  // Text set at an angle (a rotated sidebar label) has no place in this model.
  if (real.some((i) => Math.abs(i.transform?.[1] ?? 0) > 0.01 || Math.abs(i.transform?.[2] ?? 0) > 0.01)) return one;

  const heights = real.map(hOf).sort((a, b) => a - b);
  const median = heights[Math.floor(heights.length / 2)] || 10;
  const tol = Math.max(median * 0.5, 2);
  const widthOf = (i: PositionedItem) => i.width ?? i.str.length * median * 0.5;

  // Lines, top of the page first.
  const sorted = [...real].sort((a, b) => yOf(b) - yOf(a));
  const rows: Row<T>[] = [];
  for (const item of sorted) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - yOf(item)) <= tol) last.items.push(item);
    else rows.push({ y: yOf(item), items: [item], spans: [] });
  }
  if (rows.length < MIN_ROWS) return one;

  const minGutter = Math.max(9, median * 1.0);
  let minX = Infinity;
  let maxX = -Infinity;
  for (const row of rows) {
    // What the line covers: its pieces, with the small gaps between words closed.
    const spans = row.items
      .map((i) => [xOf(i), xOf(i) + widthOf(i)] as [number, number])
      .sort((a, b) => a[0] - b[0]);
    const merged: Array<[number, number]> = [];
    for (const s of spans) {
      const prev = merged[merged.length - 1];
      if (prev && s[0] - prev[1] < minGutter) prev[1] = Math.max(prev[1], s[1]);
      else merged.push([s[0], s[1]]);
    }
    row.spans = merged;
    minX = Math.min(minX, merged[0][0]);
    maxX = Math.max(maxX, merged[merged.length - 1][1]);
  }
  const width = maxX - minX;
  if (!(width > 200)) return one;

  // How many lines cover each 2pt slice of the page's width.
  const BIN = 2;
  const bins = Math.ceil(width / BIN) + 1;
  const cover = new Array<number>(bins).fill(0);
  for (const row of rows) {
    for (const [a, b] of row.spans) {
      const from = Math.max(0, Math.floor((a - minX) / BIN));
      const to = Math.min(bins - 1, Math.ceil((b - minX) / BIN) - 1);
      for (let k = from; k <= to; k++) cover[k]++;
    }
  }
  // A few lines may cross a gutter (the name, a footer); most may not.
  const allowed = Math.max(3, Math.floor(rows.length * 0.08));
  const edge = Math.floor((width * 0.15) / BIN);
  const bands: Array<[number, number]> = [];
  let start = -1;
  for (let k = edge; k <= bins - edge; k++) {
    const open = k < bins - edge && cover[k] <= allowed;
    if (open && start < 0) start = k;
    if (!open && start >= 0) {
      // Inside the run, the gutter is where the fewest lines reach: the
      // widest stretch at the run's lowest count. (The run as a whole also
      // takes in the ends of the few longest lines.)
      let low = Infinity;
      for (let j = start; j < k; j++) low = Math.min(low, cover[j]);
      let best: [number, number] | null = null;
      let from = -1;
      for (let j = start; j <= k; j++) {
        const at = j < k && cover[j] === low;
        if (at && from < 0) from = j;
        if (!at && from >= 0) {
          if (!best || j - from > best[1] - best[0]) best = [from, j];
          from = -1;
        }
      }
      if (best && (best[1] - best[0]) * BIN >= minGutter) bands.push([minX + best[0] * BIN, minX + best[1] * BIN]);
      start = -1;
    }
  }
  if (bands.length === 0) return one;

  type Split = { left: Row<T>[]; right: Row<T>[]; crossing: number[]; mid: number };
  const splitAt = ([a, b]: [number, number]): Split => {
    const mid = (a + b) / 2;
    const left: Row<T>[] = [];
    const right: Row<T>[] = [];
    const crossing: number[] = [];
    rows.forEach((row, index) => {
      if (row.spans.some(([s, e]) => s < mid && e > mid)) {
        crossing.push(index);
        return;
      }
      const l = row.items.filter((i) => xOf(i) < mid);
      const r = row.items.filter((i) => xOf(i) >= mid);
      if (l.length) left.push({ ...row, items: l });
      if (r.length) right.push({ ...row, items: r });
    });
    return { left, right, crossing, mid };
  };
  // The texts of a line's separate stretches: on a page of three columns one
  // side of a gutter still holds two of them ("CONTACT" and "EXPERIENCE" on
  // one baseline are two headings, not the line "CONTACT EXPERIENCE").
  const textsOf = (row: Row<T>): string[] => {
    const sortedItems = [...row.items].sort((p, q) => xOf(p) - xOf(q));
    const texts: string[] = [];
    let end = -Infinity;
    for (const i of sortedItems) {
      if (texts.length > 0 && xOf(i) - end < minGutter) texts[texts.length - 1] += ` ${i.str}`;
      else texts.push(i.str);
      end = Math.max(end, xOf(i) + widthOf(i));
    }
    return texts.map((t) => t.replace(/\s+/g, " ").trim());
  };
  const hasAnchor = (side: Row<T>[]) => side.some((row) => textsOf(row).some(isAnchorLine));

  // Lines across a band: one run at the top, or one at the bottom, or both.
  // Returns where the columns start and end, or null when a line crosses
  // between them.
  const edges = (s: Split): { top: number; bottom: number } | null => {
    const crossing = new Set(s.crossing);
    let top = 0;
    while (crossing.has(top)) top++;
    let bottom = rows.length - 1;
    while (bottom >= top && crossing.has(bottom)) bottom--;
    for (let k = top; k <= bottom; k++) if (crossing.has(k)) return null;
    return { top, bottom };
  };

  // The bands that have a column of a CV on each side, and of those the ones
  // no line crosses in the middle. A band between the role titles and their
  // right-aligned dates is crossed by every long line, so it drops out here.
  const candidates = bands
    .map(splitAt)
    .filter((s) => s.left.length >= MIN_SIDE_ROWS && s.right.length >= MIN_SIDE_ROWS && hasAnchor(s.left) && hasAnchor(s.right));
  if (candidates.length === 0) return one;
  const clean = candidates.filter((s) => edges(s) !== null);
  // Three zones, or two columns with a full-width line between them.
  if (clean.length !== 1) return { verdict: "unsure", blocks: [items as T[]] };

  const split = clean[0];
  const { top, bottom } = edges(split)!;

  const header = rows.slice(0, top).flatMap((r) => r.items);
  const footer = rows.slice(bottom + 1).flatMap((r) => r.items);
  const left = split.left.flatMap((r) => r.items);
  const right = split.right.flatMap((r) => r.items);

  // Which column first. The one with the name: the largest text on the page
  // when no line runs across the top. Under a full-width name, the wider
  // column (the profile and the jobs), then the sidebar. On a right-to-left
  // page the right column leads.
  const rtl = real.filter((i) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(i.str)).length > real.length / 2;
  const tallest = (side: T[]) => side.reduce((m, i) => Math.max(m, hOf(i)), 0);
  const extent = (side: Row<T>[]) => {
    let a = Infinity;
    let b = -Infinity;
    for (const row of side) for (const i of row.items) {
      a = Math.min(a, xOf(i));
      b = Math.max(b, xOf(i) + widthOf(i));
    }
    return b - a;
  };
  let leftFirst: boolean;
  if (rtl) leftFirst = false;
  else if (header.length === 0 && Math.abs(tallest(left) - tallest(right)) > median * 0.3) leftFirst = tallest(left) > tallest(right);
  else leftFirst = extent(split.left) >= extent(split.right);

  const blocks = [header, leftFirst ? left : right, leftFirst ? right : left, footer].filter((b) => b.length > 0);
  return { verdict: "split", blocks };
}
