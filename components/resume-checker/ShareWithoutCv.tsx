"use client";

import { useState } from "react";
import { trackReportShare } from "@/lib/analyticsEvents";
import { sharedMessage, sharedPath } from "@/lib/resumeChecker/sharedSummary";
import { triggerBlobDownload } from "@/lib/utils/download";
import type { ReportPdfProps } from "./ReportPdf";

/**
 * "Share my score, not my CV" and "Download report (PDF)" (checker 3C,
 * 2026-12-21, behind NEXT_PUBLIC_CHECKER_SHARE).
 *
 * With the switch on this card is the ONLY way to share from the report: the
 * header's old "Share report" button, which shared the report itself, CV
 * included, is not drawn. The link carries the score and which checks pass
 * and opens nothing else (lib/resumeChecker/sharedSummary.ts). The card says
 * what the link shows before it is shared, and that the page it opens calls
 * the score self-reported.
 *
 * The PDF is made in this browser from what is on this page. Nothing is sent.
 */
export default function ShareWithoutCv({ encoded, pdf }: { encoded: string; pdf: ReportPdfProps }) {
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);

  const link = () => `${window.location.origin}${sharedPath(encoded)}`;

  const share = async () => {
    const url = link();
    const text = sharedMessage(pdf.total);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "My ATS score", text, url });
        trackReportShare("summary_shared");
        setSaid("");
      } catch {
        /* the share sheet was closed: nothing was shared */
      }
      return;
    }
    await copy();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${sharedMessage(pdf.total)}\n${link()}`);
      trackReportShare("summary_copied");
      setSaid("Copied. The link shows your score and which checks pass, not your CV.");
    } catch {
      setSaid("Your browser did not allow copying. Nothing was shared.");
    }
  };

  const download = async () => {
    if (busy) return;
    setBusy(true);
    setSaid("");
    try {
      const [{ pdf: render }, { ReportPdf }, { createElement }] = await Promise.all([import("@react-pdf/renderer"), import("./ReportPdf"), import("react")]);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const blob = await render(createElement(ReportPdf, pdf) as any).toBlob();
      // A report, not a CV: it is not a CV export and is not counted as one.
      triggerBlobDownload(blob, "ATS-report.pdf");
      trackReportShare("pdf_downloaded");
      setSaid("Downloaded: ATS-report.pdf. It has your score and every check, and no text from your CV.");
    } catch {
      trackReportShare("pdf_failed");
      setSaid("The PDF could not be made in this browser. Your report is still on this page.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section data-testid="share-without-cv" className="rounded-2xl border border-line bg-paper p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">Keep or share this report</h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">
        The share link shows your score and which of the checks pass. It does not show your name, your contact details or any text from your CV, and it
        cannot be used to open your CV. It does show which checks are not met, for example a visa status that is not stated.
      </p>
      <p className="mt-1 text-sm leading-relaxed text-slate-600" data-self-reported-note>
        The page it opens is labelled self-reported: we store nothing about it, so we cannot confirm a score from a link.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={share} className="cv-btn-primary" data-share-summary style={{ minHeight: 44, padding: "0 18px", fontSize: 14, width: "auto" }}>
          Share my score, not my CV
        </button>
        <button type="button" onClick={copy} className="cv-btn-secondary" data-copy-summary style={{ minHeight: 44, padding: "0 16px", fontSize: 14, width: "auto" }}>
          Copy the link
        </button>
        <button type="button" onClick={download} disabled={busy} className="cv-btn-secondary" data-report-pdf style={{ minHeight: 44, padding: "0 16px", fontSize: 14, width: "auto" }}>
          {busy ? "Making the PDF…" : "Download report (PDF)"}
        </button>
      </div>
      <p role="status" className="mt-2 min-h-[1.25rem] text-xs leading-5 text-slate-700" data-share-said>
        {said}
      </p>
    </section>
  );
}

