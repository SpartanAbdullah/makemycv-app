import type { CvData, PlanTier } from "../lib/types/cv";
import { buildCvFilename, triggerBlobDownload } from "../lib/utils/download";
import { rememberExport } from "../lib/lastExport";

// Default plan is "pro": there is no paid tier any more (paywall removed
// 2026-05-31), so no PDF should ever carry the "Free Plan" watermark. The
// orphaned /export route that still passed "free" was deleted in wave 1;
// this default flip closes the last path to a watermarked download (UI-7).
/** The PDF itself, without downloading it: for the checker hand-over and for sharing. */
export async function renderCvPdf(
  data: CvData,
  plan: PlanTier = "pro",
  templateId: string = "classic",
): Promise<Blob> {
  const { pdf } = await import("@react-pdf/renderer");
  const { CVDocument } = await import("../components/pdf/CVDocument");
  const { createElement } = await import("react");
  // Register Inter / Bricolage / Instrument Serif for react-pdf so the PDF
  // uses the same face as the on-screen preview (audit F09). Idempotent;
  // falls back to Helvetica if it ever fails.
  const { registerPdfFonts, warmPdfFonts } = await import("../lib/pdf/fonts");
  const { containsArabic } = await import("../lib/pdf/arabicText");
  registerPdfFonts();
  // Pre-create the glyphs before the first subset (fontkit caches a glyph
  // with the code points of its FIRST creation — see lib/pdf/fonts.ts);
  // the Arabic face is only fetched when the CV contains Arabic.
  await warmPdfFonts(containsArabic(JSON.stringify(data)));

  const doc = createElement(CVDocument, { data, plan, templateId });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return pdf(doc as any).toBlob();
}

export async function downloadCV(
  data: CvData,
  plan: PlanTier = "pro",
  templateId: string = "classic",
): Promise<void> {
  try {
    const blob = await renderCvPdf(data, plan, templateId);
    const filename = buildCvFilename(data, "pdf");
    triggerBlobDownload(blob, filename);
    // Kept in memory so the card after the download can open or share it.
    rememberExport({ blob, filename, kind: "pdf" });
  } catch (err) {
    console.error("PDF download failed:", err);
    throw err;
  }
}
