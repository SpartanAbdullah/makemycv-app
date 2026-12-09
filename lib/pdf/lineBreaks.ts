/**
 * Where a PDF line may break (detail sweep, 2026-12-08: F43, F35, F50).
 *
 * react-pdf's own hyphenator is off (it put real "-" glyphs into names and
 * emails, which corrupts the text an ATS extracts), so textkit breaks a line
 * only at a space. Two things followed from that:
 *
 *   - textkit asks the hyphenation callback about every chunk of a run,
 *     the runs of spaces included, and treats a word followed by anything
 *     other than ONE space as a word that was hyphenated: a row written with
 *     a two-space separator ("Dubai  •  +971…") printed a hyphen nobody typed
 *     where it wrapped ("UAE •-", "Bilingual-"). `wholeWords` answers a run
 *     of spaces one space at a time, which textkit reads as plain gaps.
 *   - a name, an email or a link wider than a narrow sidebar could not wrap
 *     at all and ran out of the band. `breakToFit` lets such a string, and
 *     only such a string, break after `.`, `/`, `-`, `_` and before `@`, with
 *     no hyphen added: an empty piece between two parts is a zero-width gap
 *     to textkit, so the line ends there and nothing is drawn.
 *
 * The callback only sees the word, not the font, so the widths are an
 * estimate: average advance widths per character class, measured with
 * fontkit on public/fonts/pdf/*.ttf, good to about 3%. `slack` is what makes
 * that safe: a string may run up to half the sidebar's padding past the
 * column before it is allowed to break, so a string the estimate gets
 * slightly wrong either stays whole inside the band or wraps, and an email
 * that fits its line is never split because of a rounding error.
 */

export type PdfFace = "sans" | "display" | "serif";

type ClassWidths = {
  narrow: number;
  semi: number;
  wide: number;
  caps: number;
  digits: number;
  lower: number;
  other: number;
};

/* Average advance width in em. Instrument Serif has no bold cut. */
const SERIF: ClassWidths = { narrow: 0.25, semi: 0.31, wide: 0.67, caps: 0.48, digits: 0.39, lower: 0.42, other: 0.53 };
const WIDTHS: Record<PdfFace, { regular: ClassWidths; bold: ClassWidths }> = {
  sans: {
    regular: { narrow: 0.28, semi: 0.36, wide: 0.91, caps: 0.68, digits: 0.59, lower: 0.58, other: 0.6 },
    bold: { narrow: 0.32, semi: 0.38, wide: 0.95, caps: 0.69, digits: 0.62, lower: 0.61, other: 0.62 },
  },
  display: {
    regular: { narrow: 0.21, semi: 0.33, wide: 0.89, caps: 0.63, digits: 0.57, lower: 0.57, other: 0.61 },
    bold: { narrow: 0.25, semi: 0.35, wide: 0.94, caps: 0.66, digits: 0.59, lower: 0.6, other: 0.62 },
  },
  serif: { regular: SERIF, bold: SERIF },
};

const NARROW = new Set("ijlI.,':;|!’");
const SEMI = new Set("frt-()/ ");
const WIDE = new Set("mwMW@");

const classOf = (ch: string): keyof ClassWidths => {
  if (NARROW.has(ch)) return "narrow";
  if (SEMI.has(ch)) return "semi";
  if (WIDE.has(ch)) return "wide";
  if (ch >= "0" && ch <= "9") return "digits";
  const lower = ch.toLowerCase();
  const upper = ch.toUpperCase();
  if (lower === upper) return "other";
  return ch === upper ? "caps" : "lower";
};

/** Estimated width of `text` in em for one of the PDF's faces. */
export function textWidthEm(text: string, face: PdfFace = "sans", bold = false): number {
  const table = WIDTHS[face][bold ? "bold" : "regular"];
  let em = 0;
  for (const ch of text) em += table[classOf(ch)];
  return em;
}

/** A run of two or more spaces, one space at a time; anything else whole. */
export const wholeWords = (word: string): string[] =>
  word.length > 1 && word.trim() === "" ? Array.from(word) : [word];

const BREAK_AFTER = new Set([".", "/", "-", "_"]);
const BREAK_BEFORE = new Set(["@"]);
/** A piece shorter than this stays with its neighbour ("Al-" is not left alone on a line). */
const MIN_PIECE = 4;

/** Split after `.` `/` `-` `_` and before `@`; short pieces join a neighbour. */
export function separatorPieces(word: string): string[] {
  const raw: string[] = [];
  let current = "";
  for (const ch of word) {
    if (BREAK_BEFORE.has(ch) && current) {
      raw.push(current);
      current = "";
    }
    current += ch;
    if (BREAK_AFTER.has(ch)) {
      raw.push(current);
      current = "";
    }
  }
  if (current) raw.push(current);
  const pieces: string[] = [];
  for (const piece of raw) {
    const last = pieces.length - 1;
    if (last >= 0 && pieces[last].length < MIN_PIECE) pieces[last] += piece;
    else pieces.push(piece);
  }
  const tail = pieces.length - 1;
  if (tail > 0 && pieces[tail].length < MIN_PIECE) {
    pieces[tail - 1] += pieces[tail];
    pieces.pop();
  }
  return pieces;
}

export type FitOptions = {
  /** Width of the column in points. */
  width: number;
  /** Font size in points. */
  size: number;
  face?: PdfFace;
  bold?: boolean;
  /** Letter-spacing in points, when the run has any. */
  tracking?: number;
  /**
   * How far past the column a string may run before it is broken or made
   * smaller: half the sidebar's side padding, so it stays inside the band.
   */
  slack?: number;
};

const widthPt = (text: string, o: FitOptions): number =>
  textWidthEm(text, o.face, o.bold) * o.size + (o.tracking ?? 0) * text.length;

/** Cut a piece with no separator in it into parts that each fit the column. */
function chunksThatFit(piece: string, o: FitOptions): string[] {
  if (widthPt(piece, o) <= o.width + (o.slack ?? 0)) return [piece];
  const out: string[] = [];
  let current = "";
  for (const ch of piece) {
    if (current && widthPt(current + ch, o) > o.width) {
      out.push(current);
      current = "";
    }
    current += ch;
  }
  if (current) out.push(current);
  return out;
}

/**
 * A hyphenation callback for a `<Text>` in a narrow column. A word that fits
 * the column (give or take `slack`) is left whole, so nothing that fitted
 * before wraps differently.
 * A word wider than the column may end a line at a separator, and a part
 * with no separator that is still too wide is cut where it fills the line,
 * as `word-break: break-all` does in the preview. No hyphen is ever drawn.
 */
export function breakToFit(o: FitOptions): (word: string) => string[] {
  return (word: string) => {
    if (word.trim() === "") return wholeWords(word);
    if (widthPt(word, o) <= o.width + (o.slack ?? 0)) return [word];
    const parts = separatorPieces(word).flatMap((piece) => chunksThatFit(piece, o));
    const out: string[] = [];
    parts.forEach((part, i) => {
      if (i > 0) out.push("");
      out.push(part);
    });
    return out;
  };
}

/**
 * The size at which every part of `text` that cannot wrap fits the column:
 * `size` itself for nearly every name, smaller for a single word wider than
 * the sidebar ("Balasubramanian" at 16.5pt bold in a 120pt column). Never
 * below `floor` × size; past that the word is cut by `breakToFit`.
 */
export function sizeToFit(text: string, o: FitOptions, floor = 0.7): number {
  let widest = 0;
  for (const word of text.split(/\s+/)) {
    for (const piece of separatorPieces(word)) widest = Math.max(widest, widthPt(piece, o));
  }
  if (widest <= o.width + (o.slack ?? 0)) return o.size;
  return o.size * Math.max(floor, o.width / widest);
}

/**
 * The same rule for the preview, as CSS (numbers in px): the size from
 * `sizeToFit`, and whether a word may be cut mid-word. CSS
 * `overflow-wrap: break-word` knows no slack: set on every name, it cut
 * "Krishnamurth" / "y" in a 160px band where the PDF prints the word whole
 * (1px over, inside the slack). So a word is cut only when it is still wider
 * than the column and its slack at the floor size, which is when the PDF
 * cuts it too.
 */
export function fitNameCss(
  text: string,
  o: FitOptions,
  floor = 0.7,
): { fontSize: string; overflowWrap: "normal" | "break-word" } {
  const size = sizeToFit(text, o, floor);
  const at = { ...o, size, tracking: o.tracking === undefined ? undefined : (o.tracking * size) / o.size };
  let tooWide = false;
  for (const word of text.split(/\s+/)) {
    for (const piece of separatorPieces(word)) {
      if (widthPt(piece, at) > at.width + (at.slack ?? 0)) tooWide = true;
    }
  }
  return { fontSize: `${size}px`, overflowWrap: tooWide ? "break-word" : "normal" };
}
