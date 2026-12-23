"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CreditsLink } from "../credits/CreditsLink";
import { Icon } from "../builder/Icon";
import { TAILOR_DISCLOSURE } from "../../lib/tailor/disclosure";
import { NOTHING_TO_CHANGE_MESSAGE } from "../../lib/tailor/outcome";
import type { PackItem } from "../../lib/tailor/staged";
import type { TailorPlanError } from "../../hooks/useTailorPlan";
import type { JdCategory } from "../../lib/jdMatch/types";
import { APPLICATIONS_HEADING_ID, ApplicationTitleField } from "./SavedApplications";
import { KARAK_CREDITS_ON } from "../../lib/config/karakCredits";
import { ACCEPT_COPY, acceptTarget } from "../../lib/jdMatch/jobVersion";
import { TailorCost } from "../credits/TailorCost";

/**
 * The application pack on JD Match (2026-12-05, behind
 * NEXT_PUBLIC_APPLICATION_PACK — the panel does not render this at all with
 * the flag off).
 *
 * One card that walks through four states in the same place on the page:
 *
 *   idle     "Prepare my application for this job": what it does, what it
 *            sends (the sentence from lib/tailor/disclosure.ts, directly above
 *            the button), and the button.
 *   plan     every proposed change with its text before and after and a
 *            Keep / Skip pair. The changes are already STAGED in the panel's
 *            own pending list, so the CV preview, "Hide changes", "Accept all"
 *            and "Discard all" work on them as they do on any other fix.
 *            Nothing is written to the saved CV until the user accepts.
 *   nothing  the honest "nothing to change", in normal ink, with what the ad
 *            asks for that the CV does not show.
 *   done     "Your application pack": the tailored download (the page's own
 *            download path — gate, export record, file name), the cover
 *            letter and the recruiter message. Since 2026-12-06 it also says
 *            the application was saved on this device, with its name in a
 *            field (lib/applications.ts; the list is SavedApplications.tsx),
 *            and since 2026-12-07 with a link down to that list, which sits
 *            below the whole result block.
 *
 * The idle card has one more face, behind NEXT_PUBLIC_PACK_PRICE_TEST: when
 * the panel hands it `priceQuestion`, that question stands INSTEAD of the
 * offer, so there is no button to press and no request can be made before an
 * answer. After an answer the offer is back, with `notice` above it.
 *
 * Truthfulness: the list of things the ad also asks for is never applied. The
 * user ticks what is true and each tick goes through the page's own add path,
 * licence guard included. A row that is skipped stays on screen, so skipping
 * never moves the next row under the pointer.
 *
 * This component owns no data: the panel holds the plan, the staged list and
 * the CV. It moves the keyboard to the new heading when the state changes,
 * because the control that was just pressed is gone.
 */

export type PackPhase = "idle" | "plan" | "nothing" | "done";

export type PackMissingTerm = {
  term: string;
  category: JdCategory;
  /**
   * open    not on the CV: a tick stages it
   * staged  ticked in this visit, waiting for "Accept all"
   * onCv    already on the saved CV
   * field   a UAE Essentials field (availability), set in the builder instead
   * choice  alternatives in one phrase ("ACCA, CPA or CA"): not one claim, so
   *         there is nothing to tick; the user adds the true one themselves
   */
  status: "open" | "staged" | "onCv" | "field" | "choice";
};

type Props = {
  phase: PackPhase;
  loading: boolean;
  error: TailorPlanError | null;
  onStart: () => void;
  items: PackItem[];
  /** Ids of the items still staged. */
  keptIds: ReadonlySet<string>;
  onKeep: (item: PackItem) => void;
  onSkip: (item: PackItem) => void;
  /** Everything staged on the page, pack or not: what "Accept all" saves. */
  pendingCount: number;
  onAcceptAll: () => void;
  onDiscardAll: () => void;
  missing: PackMissingTerm[];
  /** Something was taken for the last answer (Karak Credits). */
  charged: boolean;
  onToggleMissing: (term: PackMissingTerm, next: boolean) => void;
  acceptedCount: number;
  onDownload: () => void;
  downloading: boolean;
  downloadDone: boolean;
  downloadError: string | null;
  onCoverLetter: () => void;
  onRecruiterMessage: () => void;
  /** The page's post-download card, when the download started here. */
  afterDownload?: React.ReactNode;
  /** The saved application this pack became, while it is still in the list. */
  saved?: { title: string } | null;
  /** Where the saved application is kept. "account" for a signed-in person. */
  savedIn?: "device" | "account";
  /** The browser could not store the application (full, or storage blocked). */
  saveFailed?: boolean;
  onRenameSaved?: (title: string) => void;
  /** The link to "Your applications" was followed (the panel counts it). */
  onSeeApplications?: () => void;
  /** Shown INSTEAD of the offer in the idle state (the pack price question). */
  priceQuestion?: React.ReactNode;
  /** One line above the offer (the thanks after the price question). */
  notice?: React.ReactNode;
};

// What accepting a plan does, in words (lib/jdMatch/jobVersion.ts): the builder's CV with Karak Credits off, a CV for this job with them on.
const COPY = ACCEPT_COPY[acceptTarget(KARAK_CREDITS_ON)];

const card: React.CSSProperties = {
  padding: 18,
  borderRadius: 16,
  background: "var(--ff-card)",
  boxShadow: "var(--shadow-float)",
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const heading: React.CSSProperties = {
  fontFamily: "var(--font-display)",
  fontSize: 17,
  fontWeight: 700,
  color: "var(--ff-ink)",
  margin: 0,
  outline: "none",
};

const body: React.CSSProperties = { fontSize: 13.5, color: "var(--ff-ink-2)", lineHeight: 1.55, margin: 0 };
const quiet: React.CSSProperties = { fontSize: 12.5, color: "var(--ff-muted)", lineHeight: 1.55, margin: 0 };

const smallLabel: React.CSSProperties = {
  fontFamily: "var(--font-body)",
  fontSize: 10,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "var(--ff-muted)",
};

// Keep reads as the accent when chosen; a chosen Skip is neutral, so a skipped
// change never looks confirmed.
const choice = (on: boolean, tone: "keep" | "skip"): React.CSSProperties => ({
  minHeight: 44,
  minWidth: 76,
  padding: "0 16px",
  borderRadius: 10,
  border: !on
    ? "1px solid var(--ff-line-strong)"
    : tone === "keep"
      ? "1px solid var(--ff-accent)"
      : "1px solid var(--ff-ink-2)",
  background: !on ? "var(--ff-card)" : tone === "keep" ? "var(--ff-accent-soft)" : "var(--ff-sunken)",
  color: on && tone === "keep" ? "var(--ff-accent-dark)" : "var(--ff-ink-2)",
  fontFamily: "var(--font-body)",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
});

const actionLink: React.CSSProperties = { minHeight: 44, textDecoration: "none" };

// A text link with a full-height touch target, beside the "Saved" line.
const listLink: React.CSSProperties = {
  minHeight: 44,
  display: "inline-flex",
  alignItems: "center",
  fontSize: 12.5,
  fontWeight: 600,
  color: "var(--ff-accent-dark)",
  textDecoration: "underline",
  textUnderlineOffset: 3,
};

/**
 * Take the person to "Your applications" without changing the address: bring
 * the list into view and put the keyboard on its heading. If the heading is
 * not on the page the click is left to the browser.
 *
 * The scroll is the smallest one that shows the whole list ("nearest" on the
 * list's section). Aligning the heading with the top also scrolled the window
 * on a desktop, which pushed the page's top bar out of view.
 */
function goToApplications(event: React.MouseEvent<HTMLAnchorElement>): boolean {
  const target = document.getElementById(APPLICATIONS_HEADING_ID);
  if (!target) return false;
  event.preventDefault();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  (target.closest("section") ?? target).scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
  target.focus({ preventScroll: true });
  return true;
}

const KIND_LABEL: Record<PackItem["kind"], string> = {
  summary: "Summary",
  bullet: "Bullet",
  skillOrder: "Skills order",
};

/* ─── What the ad also asks for: a list to tick, never applied for the user ── */
const MissingList = ({
  missing,
  onToggle,
}: {
  missing: PackMissingTerm[];
  onToggle: (term: PackMissingTerm, next: boolean) => void;
}) => {
  if (missing.length === 0) return null;
  return (
    <fieldset
      data-pack-missing
      style={{ border: "none", padding: 0, margin: 0, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}
    >
      <legend style={{ ...body, fontWeight: 600, color: "var(--ff-ink)", padding: 0, marginBottom: 4 }}>
        The ad also asks for these. Tick only what is true for you.
      </legend>
      <p style={{ ...quiet, marginBottom: 4 }}>
        We did not add any of them. A tick stages it on your CV as a skill or a certification, and nothing is
        saved until you accept.
      </p>
      {missing.map((m) =>
        m.status === "field" || m.status === "choice" ? (
          <p key={m.term} style={{ ...body, minHeight: 44, display: "flex", alignItems: "center", gap: 10 }}>
            <span aria-hidden="true" style={{ width: 18, flexShrink: 0, textAlign: "center", color: "var(--ff-muted)" }}>
              ·
            </span>
            <span>
              {m.term}
              <span style={{ color: "var(--ff-muted)" }}>
                {m.status === "field"
                  ? " — set this in the builder’s UAE Essentials step."
                  : " — if one of these is true for you, add that one in the builder."}
              </span>
            </span>
          </p>
        ) : (
          <label
            key={m.term}
            style={{
              ...body,
              minHeight: 44,
              display: "flex",
              alignItems: "center",
              gap: 10,
              cursor: m.status === "onCv" ? "default" : "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={m.status !== "open"}
              disabled={m.status === "onCv"}
              onChange={(e) => onToggle(m, e.target.checked)}
              style={{ width: 18, height: 18, flexShrink: 0, accentColor: "var(--ff-accent)" }}
            />
            <span>
              {m.term}
              {m.status === "onCv" && <span style={{ color: "var(--ff-muted)" }}> — on your CV</span>}
              {m.status === "staged" && <span style={{ color: "var(--ff-muted)" }}> — staged</span>}
            </span>
          </label>
        ),
      )}
    </fieldset>
  );
};

/* ─── One proposed change: where, before, after, keep or skip ─────────────── */
const ChangeRow = ({
  item,
  position,
  total,
  kept,
  onKeep,
  onSkip,
}: {
  item: PackItem;
  position: number;
  total: number;
  kept: boolean;
  onKeep: () => void;
  onSkip: () => void;
}) => {
  const where = item.kind === "bullet" ? `${KIND_LABEL.bullet} · ${item.where}` : KIND_LABEL[item.kind];
  return (
    <li
      data-pack-change={item.kind}
      data-kept={kept ? "true" : "false"}
      style={{
        listStyle: "none",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        padding: 12,
        borderRadius: 12,
        border: "1px solid var(--ff-line)",
        background: "var(--ff-paper)",
      }}
    >
      <span style={smallLabel}>
        {position} of {total} · {where}
      </span>
      <div>
        <span style={smallLabel}>Before</span>
        <p data-pack-before style={{ ...body, marginTop: 2 }}>
          {item.before}
        </p>
      </div>
      <div
        style={{
          padding: "8px 10px",
          borderRadius: 8,
          background: kept ? "var(--ff-accent-soft)" : "var(--ff-sunken)",
        }}
      >
        <span style={{ ...smallLabel, color: kept ? "var(--ff-accent-dark)" : "var(--ff-muted)" }}>After</span>
        <p
          data-pack-after
          style={{
            ...body,
            marginTop: 2,
            color: kept ? "var(--ff-ink)" : "var(--ff-muted)",
            textDecoration: kept ? "none" : "line-through",
          }}
        >
          {item.after}
        </p>
      </div>
      <div
        role="group"
        aria-label={`Change ${position} of ${total}: ${where}`}
        style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}
      >
        <button type="button" aria-pressed={kept} onClick={onKeep} style={choice(kept, "keep")}>
          {kept && <Icon name="check" size={12} />}
          Keep
        </button>
        <button type="button" aria-pressed={!kept} onClick={onSkip} style={choice(!kept, "skip")}>
          Skip
        </button>
        {/* Always rendered, so choosing never changes the row's height. */}
        <span aria-live="polite" style={{ ...quiet, minHeight: 20 }}>
          {kept ? "Staged on your CV preview." : "Skipped. Your CV keeps the original."}
        </span>
      </div>
    </li>
  );
};

export const ApplicationPack = (props: Props) => {
  const { phase, loading, error } = props;
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const lastPhase = useRef<PackPhase>(phase);

  // The button that was pressed is gone once the state changes; put the
  // keyboard on the heading that replaced it. Not on first render: the card
  // must not steal focus from the page when the results arrive.
  useEffect(() => {
    if (lastPhase.current === phase) return;
    lastPhase.current = phase;
    headingRef.current?.focus({ preventScroll: false });
  }, [phase]);

  // Each state is its own keyed section, so React builds it fresh: a button
  // reused across states would carry the last one's disabled look through its
  // CSS transition, and its focus with it.
  if (phase === "plan") {
    const keptHere = props.items.filter((i) => props.keptIds.has(i.id)).length;
    return (
      <section key="plan" data-application-pack="plan" aria-labelledby="pack-heading" style={card}>
        <h2 id="pack-heading" ref={headingRef} tabIndex={-1} style={heading}>
          Here is what we would change
        </h2>
        <p style={body}>
          {props.items.length} change{props.items.length === 1 ? "" : "s"}, staged on your CV preview. Each one
          re-words or re-orders what is already in your CV. Read them and keep or skip each one. Nothing is saved
          until you accept. {COPY.packAccepting}
        </p>
        <ol style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {props.items.map((item, i) => (
            <ChangeRow
              key={item.id}
              item={item}
              position={i + 1}
              total={props.items.length}
              kept={props.keptIds.has(item.id)}
              onKeep={() => props.onKeep(item)}
              onSkip={() => props.onSkip(item)}
            />
          ))}
        </ol>
        <MissingList missing={props.missing} onToggle={props.onToggleMissing} />
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cv-btn-primary"
            style={{ minHeight: 44 }}
            disabled={props.pendingCount === 0}
            onClick={props.onAcceptAll}
          >
            <Icon name="check" size={14} />
            Accept all{props.pendingCount > 0 ? ` (${props.pendingCount})` : ""}
          </button>
          <button type="button" className="cv-btn-secondary" style={{ minHeight: 44 }} onClick={props.onDiscardAll}>
            Discard all
          </button>
          <span style={quiet}>
            {keptHere} of {props.items.length} kept.
          </span>
        </div>
      </section>
    );
  }

  if (phase === "nothing") {
    return (
      <section key="nothing" data-application-pack="nothing" aria-labelledby="pack-heading" style={card}>
        <h2 id="pack-heading" ref={headingRef} tabIndex={-1} style={heading}>
          Nothing to change
        </h2>
        <p data-pack-nothing-note style={body}>
          {NOTHING_TO_CHANGE_MESSAGE}
        </p>
        {KARAK_CREDITS_ON && !props.charged && (
          <p data-pack-not-charged style={body}>
            This check used no credits. If you had a free tailoring left, you still have it.
          </p>
        )}
        <MissingList missing={props.missing} onToggle={props.onToggleMissing} />
        {KARAK_CREDITS_ON && <TailorCost />}
        <div>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            disabled={loading}
            onClick={props.onStart}
          >
            {loading ? "Checking again…" : "Check again"}
          </button>
        </div>
        {error && <PackError error={error} />}
      </section>
    );
  }

  if (phase === "done") {
    return (
      <section key="done" data-application-pack="done" aria-labelledby="pack-heading" style={card}>
        <h2 id="pack-heading" ref={headingRef} tabIndex={-1} style={heading}>
          Your application pack
        </h2>
        <p style={body}>
          {props.acceptedCount} change{props.acceptedCount === 1 ? "" : "s"} {COPY.packDone} Here is everything
          for this job in one place.
        </p>
        {props.saved ? (
          <div data-pack-saved style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 12 }}>
              <p style={quiet}>
                {props.savedIn === "account"
                  ? "Saved to your applications in your account."
                  : "Saved to your applications on this device."}
              </p>
              <a
                href={`#${APPLICATIONS_HEADING_ID}`}
                data-pack-applications-link
                style={listLink}
                onClick={(event) => {
                  if (goToApplications(event)) props.onSeeApplications?.();
                }}
              >
                See your applications
              </a>
            </div>
            <ApplicationTitleField
              title={props.saved.title}
              label="Name of this application"
              onRename={(title) => props.onRenameSaved?.(title)}
            />
          </div>
        ) : props.saveFailed ? (
          <p data-pack-save-failed style={quiet}>
            This application could not be saved on this device. Your CV changes are saved, and you can still
            download it here.
          </p>
        ) : null}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cv-btn-primary"
            style={{ minHeight: 44 }}
            disabled={props.downloading}
            onClick={props.onDownload}
          >
            <Icon name="download" size={14} />
            {props.downloading ? "Preparing your CV…" : "Download the tailored CV"}
          </button>
          <Link href="/cover-letter" onClick={props.onCoverLetter} className="cv-btn-secondary" style={actionLink}>
            Write the cover letter
          </Link>
          <Link
            href="/linkedin-message"
            onClick={props.onRecruiterMessage}
            className="cv-btn-secondary"
            style={actionLink}
          >
            Write the recruiter message
          </Link>
        </div>
        <p role="status" style={{ ...quiet, minHeight: 20 }}>
          {props.downloadError ? (
            <span style={{ color: "var(--ff-red)" }}>{props.downloadError}</span>
          ) : props.downloadDone ? (
            "Downloaded. It is the CV shown in the preview."
          ) : (
            "The download is a PDF of the CV shown in the preview."
          )}
        </p>
        {props.afterDownload}
        <MissingList missing={props.missing} onToggle={props.onToggleMissing} />
      </section>
    );
  }

  // The pack price question (flag off: never handed in). It replaces the
  // whole offer, button included, until it is answered.
  if (props.priceQuestion) {
    return (
      <section key="price" data-application-pack="price" aria-labelledby="pack-heading" style={card}>
        {props.priceQuestion}
      </section>
    );
  }

  return (
    <section key="idle" data-application-pack="idle" aria-labelledby="pack-heading" style={card}>
      {props.notice}
      <h2 id="pack-heading" ref={headingRef} tabIndex={-1} style={heading}>
        Prepare my application for this job
      </h2>
      <p style={body}>
        We can re-word and re-order what is already in your CV so it speaks to this ad: it is built not to add a fact, and
        you review every change before anything is saved. {COPY.packAccepting}
      </p>
      <p data-pack-disclosure style={quiet}>
        {TAILOR_DISCLOSURE}
      </p>
      {/* Karak Credits (held, off): what pressing the button will cost. */}
      {KARAK_CREDITS_ON && <TailorCost />}
      <div>
        <button
          type="button"
          className="cv-btn-primary"
          style={{ minHeight: 44 }}
          disabled={loading}
          aria-busy={loading}
          onClick={props.onStart}
        >
          {loading ? (
            <span
              aria-hidden="true"
              style={{
                width: 14,
                height: 14,
                border: "2px solid rgba(255,255,255,0.45)",
                borderTopColor: "#fff",
                borderRadius: "50%",
                display: "inline-block",
                animation: "spin 0.8s linear infinite",
              }}
            />
          ) : (
            <Icon name="sparkle" size={14} />
          )}
          {loading ? "Reading your CV against the ad…" : "Tailor my CV"}
        </button>
      </div>
      {/* Reserved line: the answer arrives here without moving the button. */}
      <p role="status" style={{ ...quiet, minHeight: 20 }}>
        {loading ? "This usually takes a few seconds." : ""}
      </p>
      {error && <PackError error={error} />}
    </section>
  );
};

const PackError = ({ error }: { error: TailorPlanError }) => (
  <div
    role="alert"
    style={{ padding: "10px 12px", borderRadius: 10, background: "#FBEFED", border: "1px solid #F2D2CE" }}
  >
    <p style={{ fontSize: 12.5, color: "var(--ff-red)", fontWeight: 500, margin: 0 }}>{error.message}</p>
    {error.code === "CREDITS" && (
      <span style={{ fontSize: 12 }}>
        <CreditsLink data-pack-credits-link>See credits</CreditsLink>
      </span>
    )}
    {error.code === "RATE_LIMITED" && error.supportUrl && (
      <a
        href={error.supportUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{ fontSize: 12, fontWeight: 600, color: "var(--ff-accent-dark)", textDecoration: "underline" }}
      >
        Support MakeMyCV
      </a>
    )}
  </div>
);
