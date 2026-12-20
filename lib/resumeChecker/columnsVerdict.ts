// How the checker says a two-column file was read (2026-12-20).
//
// The reader (pdfColumns.ts, docxLayout.ts) gives its own verdict; a file it
// left alone can still come out woven, which `looksInterleaved` sees in the
// text. This is the one place the two become the note the "What the ATS
// sees" panel shows. Kept out of extractionPreview.ts so the report page
// does not load the text parser for it.

import { looksInterleaved } from "../importers/textParser";
import type { ColumnsRead } from "./extractionPreview";

export function columnsVerdict(
  read: "split" | "unsure" | "none",
  text: string,
): ColumnsRead | undefined {
  // "unsure": three zones, or a full-width line between the columns. Read
  // straight across, exactly as before, and said so.
  if (read === "unsure") return "mixed";
  // A split page whose text still looks woven is not called tidy.
  if (looksInterleaved(text.split(/\r?\n/))) return "mixed";
  return read === "split" ? "split" : undefined;
}
