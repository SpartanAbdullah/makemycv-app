// DOCX import adapter.
// Requires: mammoth (npm install mammoth)
// Uses mammoth.extractRawText for the body, plus our own header/footer pass
// (docxParts.ts — mammoth reads word/document.xml only, and Word CV templates
// put the name and contact line in the header), then the shared heuristic
// parser. Every failure is an ImportParseError with a reason from
// importErrors.ts.

import type { ImportAdapter, ParsedDocument } from "./adapter";
import {
  DOCX_TIMEOUT_COPY,
  DOCX_TIMEOUT_MS,
  ImportParseError,
  MISMATCH_COPY,
  MIN_TEXT_LENGTH,
  classifyDocxError,
  sniffContainer,
  toImportParseError,
  unsupportedTypeMessage,
  withDeadline,
} from "./importErrors";
import { contactLinesOnly, readDocxDocumentXml, readDocxHeaderFooter } from "./docxParts";
import { coversText, hasLayoutParts, readDocxLayout } from "./docxLayout";
import { isColumnAnchorLine, parseTextToDocument } from "./textParser";

/** The slice of mammoth this module uses — structural so the Node fixture
 *  suite can pass the real package and a test can pass a stub. */
export type MammothModule = {
  extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string }>;
};

/**
 * Text of a .docx from its bytes: header lines, then the body, then any
 * footer line that carries contact details. Throws ImportParseError with
 * unsupported_type (a Word 97-2003 .doc renamed), corrupt_docx or
 * parse_exception.
 */
export async function extractDocxText(
  buffer: ArrayBuffer,
  mammoth: MammothModule,
  /**
   * `layout` (5B, docxLayout.ts): read tables and text boxes in reading
   * order. The builder import passes it, and since 2026-12-20 the ATS checker
   * does too (branch checker-columns, held). `onColumns` is told when a layout
   * table or text boxes were put in column order.
   */
  opts: { layout?: boolean; onColumns?: () => void } = {},
): Promise<string> {
  const container = sniffContainer(new Uint8Array(buffer));
  if (container === "ole") {
    throw new ImportParseError("unsupported_type", unsupportedTypeMessage("doc"));
  }
  // D11 (session 5): a PDF renamed .docx used to get "open it in Word and
  // save it again as .docx", which does not fit a PDF. Same reason, the
  // copy says what the file really is.
  if (container === "pdf") {
    throw new ImportParseError("corrupt_docx", MISMATCH_COPY.pdfNamedDocx);
  }
  if (container !== "zip") throw new ImportParseError("corrupt_docx");

  let body: string;
  try {
    body = (await mammoth.extractRawText({ arrayBuffer: buffer })).value;
  } catch (err) {
    const reason = classifyDocxError(err, container);
    // Never log the error object — JSZip quotes file bytes in its messages.
    console.warn(`[docxAdapter] extraction failed: ${reason}`);
    throw new ImportParseError(reason);
  }

  // 5B: a file with a table or a text box is read in reading order. Best
  // effort, and never at the cost of text: mammoth's reading stays unless the
  // new one holds every line of it.
  if (opts.layout) {
    try {
      const xml = await readDocxDocumentXml(buffer);
      if (xml && hasLayoutParts(xml)) {
        const reading = readDocxLayout(xml, isColumnAnchorLine);
        if (coversText(reading.text, body)) {
          body = reading.text;
          if (reading.columnsRead) opts.onColumns?.();
        }
      }
    } catch {
      /* mammoth's text */
    }
  }

  // Best-effort: a header we cannot read must not fail an import whose body
  // was fine.
  let headers: string[] = [];
  let footers: string[] = [];
  try {
    const parts = await readDocxHeaderFooter(buffer);
    headers = parts.headers;
    footers = contactLinesOnly(parts.footers);
  } catch {
    /* body only */
  }

  return [headers.join("\n"), body, footers.join("\n")]
    .filter((s) => s.trim().length > 0)
    .join("\n\n");
}

/**
 * Extract raw text from a DOCX in the browser (mammoth). Shared by the
 * builder import (below) and the ATS checker's dropzone (2026-10-24, WP-2:
 * the checker accepted PDF only although this adapter had existed since
 * June — Word is the most common CV format among UAE job seekers).
 */
export async function extractDocxTextInBrowser(
  input: File,
  /** Passed straight to `extractDocxText` (tables and text boxes in reading
   *  order). The ATS checker passes `layout` since 2026-12-20. */
  opts: { layout?: boolean; onColumns?: () => void } = {},
): Promise<string> {
  const deadlineAt = Date.now() + DOCX_TIMEOUT_MS;
  const mammoth = await loadMammoth(deadlineAt);
  return withDeadline(
    input.arrayBuffer().then((buf) => extractDocxText(buf, mammoth, opts)),
    deadlineAt,
    undefined,
    DOCX_TIMEOUT_COPY,
  );
}

/**
 * The mammoth chunk, inside the read's deadline (session 7). A Word import
 * used to have no deadline at all: on a stalled connection the chunk load
 * kept "Reading your DOCX" up with no end, while a PDF gave up at 45 s
 * (D10). Same budget, same `timeout` reason, Word-specific copy.
 */
async function loadMammoth(deadlineAt: number): Promise<MammothModule> {
  try {
    return (await withDeadline(
      import("mammoth"),
      deadlineAt,
      undefined,
      DOCX_TIMEOUT_COPY,
    )) as unknown as MammothModule;
  } catch (err) {
    if (err instanceof ImportParseError) throw err; // timeout
    throw new ImportParseError("worker_load_failed");
  }
}

/** Bytes → ParsedDocument, shared by the browser adapter and the Node fixture
 *  suite. Throws ImportParseError only. With `deadlineAt` (epoch ms) the read
 *  rejects with `timeout` once it passes. */
export async function parseDocxBytes(
  buffer: ArrayBuffer,
  mammoth: MammothModule,
  opts?: { deadlineAt?: number },
): Promise<ParsedDocument> {
  let columnsRead = false;
  const read = extractDocxText(buffer, mammoth, { layout: true, onColumns: () => (columnsRead = true) });
  const text = opts?.deadlineAt
    ? await withDeadline(read, opts.deadlineAt, undefined, DOCX_TIMEOUT_COPY)
    : await read;
  if (text.trim().length < MIN_TEXT_LENGTH) {
    throw new ImportParseError("empty_text");
  }
  try {
    const parsed = parseTextToDocument(text);
    if (columnsRead) parsed.layout = { interleaved: parsed.layout?.interleaved === true, columns: "split" };
    return parsed;
  } catch (err) {
    throw toImportParseError(err);
  }
}

export const docxAdapter: ImportAdapter = {
  name: "DOCX",

  async parse(input: File, opts?: { deadlineAt?: number }): Promise<ParsedDocument> {
    // Typed failures instead of swallow-to-`{}` — see pdfAdapter (UX-18).
    if (typeof window === "undefined") {
      throw new ImportParseError("parse_exception");
    }
    const deadlineAt = opts?.deadlineAt ?? Date.now() + DOCX_TIMEOUT_MS;
    const mammoth = await loadMammoth(deadlineAt);
    const data = await withDeadline(input.arrayBuffer(), deadlineAt, undefined, DOCX_TIMEOUT_COPY);
    return parseDocxBytes(data, mammoth, { deadlineAt });
  },
};
