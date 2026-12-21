"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { track } from "../../lib/analytics";
import { lastExport, subscribeExport } from "../../lib/lastExport";
import {
  COVER_NOTE,
  EMAIL_CV_NOT_AVAILABLE,
  EMAIL_MY_CV_ON,
  RECRUITER_MESSAGE,
  SHARE_SUBJECT,
  canShareFile,
  emailCvToMe,
  mailtoUrl,
  shareMessage,
  whatsappUrl,
  type ShareAction,
} from "../../lib/shareCv";

/**
 * What to do with the CV that was just downloaded (share-first, 2026-12):
 * open it, send it, copy a short note to go with it. Drawn FIRST in the card
 * after a download; the support line and the one ask come after it.
 *
 * Nothing here sends the CV anywhere by itself. "Share file" hands the file
 * to the phone's own share sheet. WhatsApp and Email open with a one-line
 * message that names the file and nothing else; the person attaches it.
 * Every button is a real link or a real button, at least 44px tall.
 */
const count = (id: ShareAction) => track("cta_click", { cta_id: id, cta_location: "post_export" });

const BTN =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--ff-accent-ring)] bg-[var(--ff-card)] px-3 text-[13px] sm:px-3.5 font-semibold text-[var(--ff-accent-dark)] transition-colors hover:border-[var(--ff-accent)]";

export const ShareRow = ({ showTailor = true }: { showTailor?: boolean }) => {
  const file = useSyncExternalStore(subscribeExport, lastExport, () => null);
  const [copied, setCopied] = useState<"recruiter" | "cover" | null>(null);
  // Shown when the clipboard refuses: the text itself, to select by hand.
  const [manual, setManual] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailOptIn, setEmailOptIn] = useState(false);
  const [emailResult, setEmailResult] = useState<string | null>(null);
  if (!file) return null;

  const asFile = new File([file.blob], file.filename, { type: file.blob.type || "application/octet-stream" });
  const nativeShare = canShareFile(asFile);

  const open = () => {
    count("post_export_open");
    const url = URL.createObjectURL(file.blob);
    // No "noopener" here: with it window.open returns null even when the tab
    // opened, and the line below would call a working tab "blocked". The
    // address is a file made in this page, not another site.
    const win = window.open(url, "_blank");
    // A blocked pop-up: say so instead of doing nothing.
    if (!win) setNote("Your browser blocked the new tab. The file is in your Downloads folder.");
    // The tab has the file by then; free the address.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const shareFile = async () => {
    count("post_export_share_file");
    try {
      await navigator.share({ files: [asFile], title: SHARE_SUBJECT, text: shareMessage(file.filename) });
    } catch (err) {
      // Closing the sheet is not a fault.
      if ((err as { name?: string })?.name !== "AbortError") {
        setNote("Sharing did not open. Use WhatsApp or Email below and attach the file from your Downloads.");
      }
    }
  };

  const copy = async (which: "recruiter" | "cover") => {
    const text = which === "recruiter" ? RECRUITER_MESSAGE : COVER_NOTE;
    count(which === "recruiter" ? "post_export_copy_recruiter" : "post_export_copy_cover");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setManual(null);
      window.setTimeout(() => setCopied((c) => (c === which ? null : c)), 2500);
    } catch {
      setCopied(null);
      setManual(text);
    }
  };

  return (
    <div data-testid="share-row" className="flex flex-col gap-1.5 sm:gap-2">
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {file.kind === "pdf" && (
          <button type="button" className={BTN} onClick={open} data-share="open">
            Open CV
          </button>
        )}
        {nativeShare && (
          <button type="button" className={BTN} onClick={shareFile} data-share="file">
            Share file
          </button>
        )}
        <a
          className={BTN}
          href={whatsappUrl(file.filename)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => count("post_export_whatsapp")}
          data-share="whatsapp"
        >
          WhatsApp
        </a>
        <a className={BTN} href={mailtoUrl(file.filename)} onClick={() => count("post_export_email")} data-share="email">
          Email
        </a>
        <button type="button" className={BTN} onClick={() => copy("recruiter")} data-share="copy-recruiter">
          {copied === "recruiter" ? "Copied" : "Copy recruiter message"}
        </button>
        <button type="button" className={BTN} onClick={() => copy("cover")} data-share="copy-cover">
          {copied === "cover" ? "Copied" : "Copy cover note"}
        </button>
        {showTailor && (
          <Link className={BTN} href="/jd-match" onClick={() => count("post_export_tailor")} data-share="tailor">
            Tailor for a job
          </Link>
        )}
      </div>
      {/* Always drawn: what the two links do, and where the file is. */}
      <p className="text-xs leading-snug opacity-90" data-testid="share-help">
        {nativeShare
          ? "Share file sends the CV itself through your phone. WhatsApp and Email open a short message: attach the file from your Downloads."
          : "WhatsApp and Email open a short message that names the file. Attach it from your Downloads folder."}
      </p>
      {/* No role of its own: the card around it is already a status region,
          so this is read out when it appears. */}
      <p className="text-xs leading-snug" data-testid="share-note" hidden={!note}>
        {note}
      </p>
      {manual !== null && (
        <label className="flex flex-col gap-1 text-xs" data-testid="share-manual-copy">
          Copying did not work in this browser. Select the text and copy it:
          <textarea
            readOnly
            rows={3}
            value={manual}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-lg border border-[var(--ff-accent-ring)] bg-[var(--ff-card)] px-3 py-2 text-[13px] text-[var(--ff-ink)]"
          />
        </label>
      )}
      {EMAIL_MY_CV_ON && (
        <div data-testid="email-my-cv" className="text-xs leading-snug">
          {!emailOpen ? (
            <button
              type="button"
              className="min-h-11 font-semibold underline underline-offset-2"
              onClick={() => {
                count("post_export_email_me");
                setEmailOpen(true);
              }}
            >
              Email me this CV
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <label className="inline-flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={emailOptIn}
                  onChange={(e) => setEmailOptIn(e.target.checked)}
                  className="h-4 w-4 accent-[var(--ff-accent)]"
                />
                Yes, send this CV to my own email address, once.
              </label>
              <button
                type="button"
                className={`${BTN} self-start`}
                disabled={!emailOptIn}
                onClick={async () => {
                  const r = await emailCvToMe();
                  setEmailResult(r.ok ? "Sent." : EMAIL_CV_NOT_AVAILABLE);
                }}
              >
                Send it to me
              </button>
              <p hidden={!emailResult} data-testid="email-my-cv-result">
                {emailResult}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
