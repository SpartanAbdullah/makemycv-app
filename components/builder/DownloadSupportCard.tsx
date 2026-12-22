"use client";

import { useEffect } from "react";
import Link from "next/link";
import { DashboardLink } from "../nav/DashboardLink";
import { ProCard } from "../pro/ProCard";
import { KOFI_URL } from "../../lib/config/support";
import { HUMAN_REVIEW_URL } from "../../lib/config/humanReview";
import { track, trackOncePerSession } from "../../lib/analytics";
import { FOLLOW_PROFILES } from "../../lib/config/social";
import { APPLICATION_PACK_ON } from "../../lib/config/applicationPack";
import { builderNextLinks } from "../../lib/exportNextSteps";
import type { ExportAsk, ExportSentence } from "../../lib/exportAsks";
import { useCvStore } from "../../lib/store/cvStore";
import { RatingStrip } from "../feedback/RatingStrip";
import { ShareRow } from "./ShareRow";

/**
 * DownloadSupportCard — the post-export support ask, inline.
 *
 * Replaces DownloadTipModal (deleted 2026-09-18). Same trigger, same
 * moment, far less cost to the user: this is an in-flow strip in the
 * builder's header stack, not a fixed overlay. It never covers the
 * Download button (which lives in the sticky TopBar *above* this slot),
 * never locks body scroll, and never has to be dismissed to keep working.
 *
 * Deliberately NOT bottom-anchored: the bottom band below `xl` is already
 * owned by the fixed Edit|Preview pill (bottom:20) and the Toaster
 * (bottom:96). A card there would collide with both.
 *
 * One sentence and one row per export (2026-11-07). The parent picks the row
 * through `ask` (lib/exportAsks.ts), so a person is never handed the karak
 * line, a follow row, stars and an email form all at once. The first export's
 * row is the next useful step, not an ask (2026-11-21): links to JD Match and
 * the cover letter — or whatever `nextLinks` the surface passes (JD Match
 * shows the card too and must not link to itself).
 *
 * Frequency is the PARENT's business — this component has no localStorage,
 * no timers and no suppression. BuilderShell re-opens it on every
 * successful non-JSON export by design (2026-09-18 decision; supersedes
 * the 90-day + once-per-session suppression the modal carried).
 *
 * One link, not two, and it goes straight to Ko-fi (2026-11-21). It used to
 * open www.makemycv.ae/support first; that page was a second click between
 * the ask and the tip. Ko-fi cannot be pre-filled with an amount, so the
 * copy names none.
 *
 * It does NOT write `mmcv_tipped_at`. Clicking through to /support is not
 * proof of a tip, and that key also suppresses TipJarModal on the
 * resume-checker for 90 days — writing it here would silently disable an
 * unrelated surface.
 *
 * Tokens are the ff-accent trio, matching the Banner in
 * ImportFromReportBanner.tsx: info and success share one green, not two.
 */

export type NextStepLink = {
  /** Enum for analytics (`cta_id`), never free text. */
  id: string;
  href: string;
  label: string;
  /** One sentence beside a featured link: what the person gets. */
  detail?: string;
  /** Drawn as the row's one button instead of a text link. */
  featured?: boolean;
  onClick?: () => void;
};

type Props = {
  open: boolean;
  ask: ExportAsk;
  sentence: ExportSentence;
  /**
   * "Your PDF downloaded…": said here, ahead of the sentence, by a surface
   * that has no other in-flow place for it (the builder). JD Match prints
   * its own line under its buttons and passes none.
   */
  confirmation?: string;
  onDismiss: () => void;
  /** The "next step" row's links. Defaults to the builder's pair. */
  nextLinks?: NextStepLink[];
  /** The few words before those links. */
  nextLabel?: string;
  /** "Tailor for a job" in the share row. Off on JD Match, which is that page. */
  shareTailor?: boolean;
};

// With the application pack on, the row leads to it (lib/exportNextSteps.ts
// says why and pins both versions in a test).
const BUILDER_NEXT_LINKS: NextStepLink[] = builderNextLinks(APPLICATION_PACK_ON);

/* The first export's row: what to do with the CV next. Offered the way a
   peer would (CLAUDE.md, "friendly in-flow discovery") — two plain links, no
   badge, no "new". Each link is a 44px-tall target; the row wraps on a
   phone instead of shrinking the text. */
const NextStepRow = ({ links, label }: { links: NextStepLink[]; label: string }) => {
  const featured = links.length === 1 && links[0].featured ? links[0] : null;
  if (featured) return <FeaturedNextStep link={featured} label={label} />;
  return (
    <div data-next-step-row className="flex flex-wrap items-center gap-x-4 gap-y-0">
      <span className="font-medium">{label}</span>
      {links.map(({ id, href, label, onClick }) => (
        <Link
          key={id}
          href={href}
          onClick={() => {
            onClick?.();
            track("cta_click", { cta_id: id, cta_location: "post_export" });
          }}
          // Hover thickens the underline. It used to fade the link to 80%, which
          // drops it to 4.47:1 on the card's green (axe, 2026-12-07).
          className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-2 hover:decoration-2"
        >
          {label}
        </Link>
      ))}
    </div>
  );
};

/* One next step, drawn as an offer (2026-12-07): the question, one sentence
   on what the person gets, and a real button. The application pack is the
   only row that uses it. As a text link beside the review sentence it drew
   no clicks from the first 50 people who downloaded a CV. Still in-flow and
   still a peer's suggestion: no badge, no "new", no price, and the card's
   Dismiss closes it like any other row. The button is 44px tall and takes
   the full width on a phone, so the sentence never squeezes it. */
const FeaturedNextStep = ({ link, label }: { link: NextStepLink; label: string }) => (
  <div
    data-next-step-row
    data-next-step-featured
    className="flex flex-col gap-2 rounded-xl border border-[var(--ff-accent-ring)] bg-white px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-3.5 sm:py-3"
  >
    <p className="min-w-0">
      <span className="font-semibold">{label}</span>
      {link.detail && <> {link.detail}</>}
    </p>
    <Link
      href={link.href}
      onClick={() => {
        link.onClick?.();
        track("cta_click", { cta_id: link.id, cta_location: "post_export" });
      }}
      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--ff-accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--ff-accent-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ff-accent-dark)]"
    >
      {link.label}
      <span aria-hidden="true">→</span>
    </Link>
  </div>
);

/* Same paths as the site's components/SocialIcons.tsx. Decorative: the link
   carries the aria-label. */
const GLYPHS: Record<(typeof FOLLOW_PROFILES)[number]["id"], React.ReactNode> = {
  linkedin: (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45Z" />
    </svg>
  ),
  instagram: (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  ),
};

/* Only ever rendered once the release gate is open. Same length budget as the
   karak line. `human_review_view` is the exposure count for the Day 30 gate. */
const ServiceLine = ({ lead }: { lead?: React.ReactNode }) => {
  useEffect(() => {
    trackOncePerSession("mmcv_hr_view_pe", "human_review_view", { surface: "post_export" });
  }, []);
  return (
    <p className="min-w-0">
      {lead}
      Want a person to read it too?{" "}
      <a
        href={`${HUMAN_REVIEW_URL}?from=pe`}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold underline underline-offset-2 hover:opacity-80"
        onClick={() => track("cta_click", { cta_id: "human_review_post_export", cta_location: "post_export" })}
      >
        Human review from AED 79
      </a>
      <span aria-hidden="true"> →</span>
    </p>
  );
};

const FollowRow = () => (
  <div data-follow-row className="flex items-center gap-1">
    <span className="mr-1 font-medium">Follow us for UAE job tips</span>
    {FOLLOW_PROFILES.map(({ id, label, url }) => (
      <a
        key={id}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`MakeMyCV on ${label}`}
        onClick={() => track("cta_click", { cta_id: `social_${id}`, cta_location: "post_export" })}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-black/5"
      >
        {GLYPHS[id]}
      </a>
    ))}
  </div>
);

/* A small karak cup after the link text (2026-11-03). Same palette as the
   CSS cups on www/support (KarakPicker: gold body, foam top, gold handle);
   the steam takes the link colour. Decorative, so aria-hidden. */
const KarakCup = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 20 20"
    className="ml-1 inline-block align-[-3px]"
  >
    <path d="M7 2.5c-1 1 1 2 0 3.5M11 2.5c-1 1 1 2 0 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
    <path d="M14 9.5h1.5a2.25 2.25 0 0 1 0 4.5H14" fill="none" stroke="#C49A48" strokeWidth="1.6" />
    <path d="M3.5 8h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" fill="#D4A95A" />
    <path d="M3.5 8h11v1.6h-11z" fill="#F6EFE0" />
  </svg>
);

export const DownloadSupportCard = ({
  open,
  ask,
  sentence,
  confirmation,
  onDismiss,
  nextLinks = BUILDER_NEXT_LINKS,
  nextLabel = "Applying for a job with it?",
  shareTailor = true,
}: Props) => {
  // The address on the CV just downloaded, offered as the tips field's
  // starting value. It stays in the browser unless the person presses
  // "Send me tips" (see RatingStrip's prefillEmail).
  const cvEmail = useCvStore((s) => s.data.personal.email);
  if (!open) return null;

  // Share-first (2026-12): the card opens with "it downloaded" and what to
  // do with the file (open, send, copy a note). The support line and the
  // one ask for this export come after, where they used to come first. The
  // card is role="status", so a screen reader hears the confirmation where
  // it used to hear the toast.
  const lead = null;

  return (
    <div
      role="status"
      data-download-support-card
      // Tighter on a phone (2026-12-21): with the share actions and the
      // dashboard row the card took more than half of a 390px screen. Only
      // the space between things is less; every control keeps its 44px.
      className="flex shrink-0 flex-col gap-1.5 border-b border-[var(--ff-accent-ring)] bg-[var(--ff-accent-soft)] px-4 py-2 text-sm leading-snug text-[var(--ff-accent-dark)] sm:gap-2 sm:px-6 sm:py-2.5"
    >
      <div className="flex items-start justify-between gap-3" data-share-first>
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-2">
          {confirmation ? (
            <p data-download-confirmation className="font-semibold">
              {confirmation}
            </p>
          ) : null}
          <ShareRow showTailor={shareTailor} />
          {/* Directly under the share actions, and only for a signed-in
              person when there is a dashboard: the way to it. A plain link
              with no balance and no credits code behind it
              (components/nav/DashboardLink.tsx). It is not part of the
              rotation below: that still shows exactly one row per export.
              Nothing is drawn for a visitor or while the dashboard is
              switched off, so the free card is what it was. */}
          <DashboardLink variant="row" />
          {/* MakeMyCV Pro, one line (22 Dec 2026): after the share actions and
              outside the rotation below, like the row above. Words and a
              link, no price and no credits code. Not after a download from
              JD Match: that CV has just been tailored. */}
          {shareTailor && APPLICATION_PACK_ON && <ProCard id="post_download" variant="row" />}
        </div>
        {/* 32px visual + .ff-hit-target's 8px bleed = 48px touch target. */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="ff-hit-target flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-current opacity-60 transition-opacity hover:bg-black/5 hover:opacity-100"
        >
          ✕
        </button>
      </div>
      <div className="flex items-center justify-between gap-3" data-support-line>
      {/* The 64px budget this line once had (two lines at 320px) belonged to
          a card that pushed the page down by its height. Since 2026-12-10
          the button just pressed no longer moves when the card opens (see
          BuilderShell) and the confirmation is said here instead of in a
          toast that landed on the Review step's buttons (detail sweep F13).
          Still: keep it short, the card takes the top of a phone's screen. */}
      {sentence === "service" ? (
        <ServiceLine lead={lead} />
      ) : (
      <p className="min-w-0">
        {lead}
        The builder stays free — if it helped,{" "}
        <a
          href={KOFI_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline underline-offset-2 hover:opacity-80"
          onClick={() => track("tip_click", { rail: "kofi", context: "post_export" })}
        >
          buy us a karak
          <KarakCup />
        </a>
        <span aria-hidden="true"> →</span>
      </p>
      )}
      </div>
      {/* The one row for this export, in flow: it never covers anything. */}
      {ask === "next" ? (
        <NextStepRow links={nextLinks} label={nextLabel} />
      ) : ask === "follow" ? (
        <FollowRow />
      ) : (
        <RatingStrip surface="post_export" source="post_export" prefillEmail={cvEmail} only={ask} />
      )}
    </div>
  );
};

export default DownloadSupportCard;
