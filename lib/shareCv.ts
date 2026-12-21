// Sharing a CV that was just downloaded (share-first, 2026-12).
//
// Owner + Muse brief of 20 Dec: after a download the card led with an offer
// and gave no way to open or send the file; 34 shares in 30 days. The card
// now leads with what the person came to do.
//
// Rules, held by shareCv.test.ts:
//  - Nothing of the CV goes into a link or a message except the file's NAME.
//    WhatsApp and email open with a short ready message; the person attaches
//    the file, or shares the file itself through the phone's own share sheet.
//  - No address is filled in for anyone: the recipient is the person's to
//    choose.
//  - The ready-made messages leave blanks ([job title]) and no figure.
//  - Analytics carry one word from a closed list, never the message.

/** The message WhatsApp and email open with. One line, no CV content but the file name. */
export const shareMessage = (filename: string): string =>
  `Hello, please find my CV attached: ${filename}`;

export const SHARE_SUBJECT = "My CV";

/** wa.me with only the text: the person picks the chat and attaches the file. */
export const whatsappUrl = (filename: string): string =>
  `https://wa.me/?text=${encodeURIComponent(shareMessage(filename))}`;

/** A mail draft with no recipient. A mailto: link cannot carry an attachment. */
export const mailtoUrl = (filename: string): string =>
  `mailto:?subject=${encodeURIComponent(SHARE_SUBJECT)}&body=${encodeURIComponent(shareMessage(filename))}`;

/** A short note to a recruiter, to paste beside the CV. Blanks, never a figure. */
export const RECRUITER_MESSAGE =
  "Hello, I would like to apply for the [job title] role. My CV is attached. I am happy to send anything else you need. Thank you.";

/** A short cover note for an application email. The full letter is the cover letter tool's job. */
export const COVER_NOTE =
  "Dear Hiring Manager,\n\nI am applying for the [job title] role at [company]. My CV is attached. I would welcome the chance to talk about how I can help your team.\n\nKind regards,\n[your name]";

/** What a tap on the share row is counted as (`cta_id` on `cta_click`, location `post_export`). */
export const SHARE_ACTIONS = [
  "post_export_open",
  "post_export_share_file",
  "post_export_whatsapp",
  "post_export_email",
  "post_export_copy_recruiter",
  "post_export_copy_cover",
  "post_export_check_cv",
  "post_export_tailor",
  "post_export_email_me",
] as const;
export type ShareAction = (typeof SHARE_ACTIONS)[number];

/** Can this browser hand the file itself to the share sheet? Phones mostly can; laptops mostly cannot. */
export function canShareFile(file: File, nav: Pick<Navigator, "canShare" | "share"> | undefined = typeof navigator === "undefined" ? undefined : navigator): boolean {
  try {
    return Boolean(nav && typeof nav.share === "function" && typeof nav.canShare === "function" && nav.canShare({ files: [file] }));
  } catch {
    return false;
  }
}

/* ── "Email me this CV" ──────────────────────────────────────────────────────
 * Asked for in the brief as optional and opt-in. There is NO backend for it:
 * the server has never received a CV file, and sending one to our mail
 * provider is a privacy decision with a policy change (CLAUDE.md, "Privacy
 * posture"). So the screen exists behind NEXT_PUBLIC_EMAIL_MY_CV (off), and
 * this function is the whole of the "sending": it sends nothing and says so.
 * When a route is built, this is the one place that calls it.
 */
export const EMAIL_MY_CV_ON = process.env.NEXT_PUBLIC_EMAIL_MY_CV === "1";

export type EmailCvResult = { ok: false; reason: "not_available" } | { ok: true };

export async function emailCvToMe(): Promise<EmailCvResult> {
  return { ok: false, reason: "not_available" };
}

export const EMAIL_CV_NOT_AVAILABLE =
  "Emailing a CV is not available yet, so nothing was sent. Your file is in your Downloads folder; the Email button above opens a draft you can attach it to.";
