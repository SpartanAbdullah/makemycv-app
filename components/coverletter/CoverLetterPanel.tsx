"use client";

import BuildCheckPair from "../ui/BuildCheckPair";
import { useUiStore } from "../../lib/store/uiStore";
import {
  STANDALONE_DISCLOSURE,
  STANDALONE_MIN_CHARS,
  aboutIsUsable,
  applyStandaloneStart,
  buildStandaloneRequest,
  cleanAbout,
} from "../../lib/coverLetter/standalone";
import { useEffect, useMemo, useState } from "react";
import { KARAK_CREDITS_ON } from "../../lib/config/karakCredits";
import { UseCredits } from "../credits/UseCredits";
import { CreditsPill } from "../credits/CreditsPill";
import { DashboardLink } from "../nav/DashboardLink";
import { UnlessMember } from "../nav/UnlessMember";
import { FeedbackCard } from "../feedback/FeedbackCard";
import { ProCard } from "../pro/ProCard";
import { ProNavLink } from "../pro/ProNavLink";
import { lendJdCarry } from "../../lib/jdMatch/carry";
import { APPLICATION_PACK_ON } from "../../lib/config/applicationPack";
import { useRouter } from "next/navigation";
import { bindCvStorage, useCvStore } from "../../lib/store/cvStore";
import { useCoverLetter } from "../../hooks/useCoverLetter";
import {
  COVER_LETTER_LIMITS,
  buildCoverLetterRequest,
  buildCvExcerpt,
  excerptIsUsable,
} from "../../lib/coverLetter/payload";
import { exportCoverLetterDocx } from "../../lib/coverLetter/docx";
import { hasPlaceholder } from "../../lib/ai/placeholders";
import { track } from "../../lib/analytics";
import { PLACEHOLDER_HINT, PlaceholderText } from "../ai/PlaceholderText";
import { Field } from "../forms/Field";
import { Icon } from "../builder/Icon";
import { Logo } from "../Logo";

/**
 * Cover letter v1 (2026-10-24, audit WP-9) — product #2 in CLAUDE.md.
 *
 * Flow: job details (company, title, optional hiring manager + job ad) →
 * one click → a 3-paragraph letter written ONLY from an excerpt of the CV →
 * edit in place → copy or download as .docx.
 *
 * Privacy: this is the first feature that sends CV text to a server, so the
 * disclosure is on the page, above the button, in the same words as
 * lib/coverLetter/payload.ts (which decides the excerpt). Keep the two in sync.
 *
 * Truthfulness: {{number}} placeholders come back highlighted; copy and
 * download stay disabled until the user replaces every one.
 */

const SEED_KEY = "makemycv:coverLetterSeed";
type Seed = { v: 1; jobTitle?: string; jobText?: string };

/** JD Match hands the role title + pasted ad across in sessionStorage (tab-local, never the CV). */
export function stashCoverLetterSeed(seed: Omit<Seed, "v">) {
  try {
    window.sessionStorage.setItem(SEED_KEY, JSON.stringify({ v: 1, ...seed }));
  } catch {
    /* storage unavailable — the page simply starts blank */
  }
}

const readSeed = (): Seed | null => {
  try {
    const raw = window.sessionStorage.getItem(SEED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Seed>;
    return parsed?.v === 1 ? (parsed as Seed) : null;
  } catch {
    return null;
  }
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 44,
  padding: "0 14px",
  borderRadius: 12,
  border: "1px solid var(--ff-line)",
  background: "var(--ff-card)",
  fontFamily: "var(--font-body)",
  fontSize: 14,
  color: "var(--ff-ink)",
};

export const CoverLetterPanel = () => {
  const router = useRouter();
  const cv = useCvStore((s) => s.data);
  const hydrated = useCvStore((s) => s.hydrated);
  const jdTarget = useCvStore((s) => s.jdTarget);
  const { letter: generated, isLoading, error, generate } = useCoverLetter();

  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [hiringManager, setHiringManager] = useState("");
  const [jobText, setJobText] = useState("");
  const [showJobText, setShowJobText] = useState(false);
  const [letter, setLetter] = useState("");
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  // 6C: no CV in this browser. The letter can be written from a short
  // summary typed here (lib/coverLetter/standalone.ts). Held in this
  // component only: nothing typed here is stored.
  const [whoName, setWhoName] = useState("");
  const [whoTitle, setWhoTitle] = useState("");
  const [about, setAbout] = useState("");

  useEffect(() => {
    bindCvStorage();
  }, []);

  // Prefill from JD Match (same tab) or the stored JD target. Only fills
  // empty inputs so a user's own typing is never overwritten.
  useEffect(() => {
    if (!hydrated) return;
    const seed = readSeed();
    setJobTitle((v) => v || seed?.jobTitle || jdTarget?.jobTitle || "");
    if (seed?.jobText) {
      setJobText((v) => v || seed.jobText || "");
      setShowJobText(true);
    }
  }, [hydrated, jdTarget?.jobTitle]);

  useEffect(() => {
    if (generated !== null) {
      setLetter(generated);
      setEditing(false);
    }
  }, [generated]);

  const excerpt = useMemo(() => buildCvExcerpt(cv), [cv]);
  const cvUsable = excerptIsUsable(excerpt);
  const standalone = hydrated && !cvUsable;
  const who = { firstName: whoName, currentTitle: whoTitle, about };
  const aboutOk = aboutIsUsable(about);
  const canGenerate = (cvUsable || (standalone && aboutOk)) && company.trim().length > 0 && jobTitle.trim().length > 0 && !isLoading;
  const blocked = hasPlaceholder(letter);
  const placeholderCount = useMemo(() => (letter.match(/\{\{\s*[a-z][a-z _-]*\s*\}\}/gi) ?? []).length, [letter]);

  // The request this page would send right now: from the CV when there is
  // one, from the three typed boxes when there is not (6C). ONE builder, used
  // by the free button and by the credits option, so a paid letter is never
  // written from an empty CV.
  const currentRequest = () => {
    const job = { company, jobTitle, hiringManager, jobText };
    return cvUsable ? buildCoverLetterRequest(cv, job) : buildStandaloneRequest(who, job);
  };

  const handleGenerate = async () => {
    if (!canGenerate) return;
    const req = currentRequest();
    const out = await generate(req);
    track("cover_letter_generate", {
      outcome: out ? "ok" : "error",
      with_job_text: req.jobText.length > 0,
      placeholders: out ? (out.match(/\{\{/g) ?? []).length : 0,
    });
  };

  const handleCopy = async () => {
    if (blocked || !letter.trim()) return;
    try {
      await navigator.clipboard.writeText(letter.trim());
      setCopied(true);
      track("cover_letter_export", { format: "copy" });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — the text is still selectable in edit mode */
      setEditing(true);
    }
  };

  const handleDocx = async () => {
    if (blocked || !letter.trim() || exporting) return;
    setExporting(true);
    try {
      await exportCoverLetterDocx({ letter: letter.trim(), cv, company, jobTitle });
      track("cover_letter_export", { format: "docx" });
    } finally {
      setExporting(false);
    }
  };

  // Every field of the excerpt that is actually sent, first name included —
  // it goes to the server for the sign-off and was missing from this list
  // until 2026-11 (product audit P2).
  const excerptSummary = [
    excerpt.firstName && "your first name",
    excerpt.headline && "your headline",
    excerpt.summary && "your summary",
    excerpt.latestRole && `your latest role (${excerpt.latestRole.title || "untitled"}${excerpt.latestRole.bullets.length ? `, ${excerpt.latestRole.bullets.length} bullet${excerpt.latestRole.bullets.length === 1 ? "" : "s"}` : ""})`,
    excerpt.skills.length && `${excerpt.skills.length} skill${excerpt.skills.length === 1 ? "" : "s"}`,
    (excerpt.visaStatus || excerpt.availability) && "your visa / availability line",
  ].filter(Boolean) as string[];

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          flexWrap: "wrap",
          rowGap: 8,
          padding: "10px 20px",
          flexShrink: 0,
          background: "var(--ff-card)",
          borderBottom: "1px solid var(--ff-line)",
        }}
      >
        <Logo variant="horizontal" height={32} href={null} />
        <button
          type="button"
          onClick={() => router.push("/builder")}
          className="cv-btn-secondary"
          style={{ height: "var(--topbar-control-h)", padding: "0 16px" }}
        >
          <Icon name="chevron-left" size={14} />
          Back to the builder
        </button>
        <span style={{ marginLeft: "auto" }}>
          <ProNavLink compact newTab />
        </span>
        {/* Karak Credits (held, off): the signed-in balance, at the far end. Nothing is drawn for a visitor. */}
        {KARAK_CREDITS_ON && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <UnlessMember>
              <DashboardLink />
            </UnlessMember>
            <CreditsPill />
          </span>
        )}
      </header>

      <div style={{ width: "100%", maxWidth: 820, margin: "0 auto", padding: "24px 16px 48px", display: "flex", flexDirection: "column", gap: 20 }}>
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 700, color: "var(--ff-ink)", margin: 0 }}>
            Cover letter
          </h1>
          <p style={{ fontSize: 14, color: "var(--ff-muted)", marginTop: 6, lineHeight: 1.5 }}>
            Three short paragraphs, written only from what is already in your CV. Nothing is invented: where a
            figure would help, you get a <code style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>{"{{number}}"}</code>{" "}
            to fill in yourself.
          </p>
        </div>

        {/* No CV yet (6A item 2, built with 6B because it is an app change):
            the letter is written from the CV, so the first thing on the page
            is how to get one. Build and import are the same button at the
            same weight; until 2026-12 this was one small button above a form
            that could not be used. */}
        {/* No CV in this browser (6C): the letter can be written from a
            short summary typed here, or from a CV. Neither is a dead end. */}
        {standalone && (
          <div
            data-testid="cover-letter-standalone"
            style={{ padding: 18, borderRadius: 16, background: "var(--ff-accent-soft)", border: "1px solid rgba(14,124,74,0.30)", display: "flex", flexDirection: "column", gap: 12 }}
          >
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 18, color: "var(--ff-ink)" }}>No CV here yet? Tell us about yourself in a few lines</strong>
            <span style={{ fontSize: 14, color: "var(--ff-ink-2)", lineHeight: 1.5 }}>
              The letter is written only from what you type here: what you do, for how long, and what you are good at.
              No contact details are needed.
            </span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
              <Field label="First name" optional>
                <input value={whoName} onChange={(e) => setWhoName(e.target.value)} maxLength={60} placeholder="e.g. Sana" autoComplete="given-name" style={inputStyle} />
              </Field>
              <Field label="Your current or latest job title" optional>
                <input value={whoTitle} onChange={(e) => setWhoTitle(e.target.value)} maxLength={120} placeholder="e.g. Accountant" style={inputStyle} />
              </Field>
            </div>
            <Field
              label="About you"
              required
              hint={
                about.trim().length === 0 || aboutOk
                  ? `A few sentences. ${cleanAbout(about).length} of ${COVER_LETTER_LIMITS.summaryChars} characters.`
                  : `A little more, please: at least ${STANDALONE_MIN_CHARS} characters, so the letter has something to say. ${cleanAbout(about).length} so far.`
              }
            >
              <textarea
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                maxLength={2000}
                rows={5}
                placeholder="e.g. Accountant with six years in trading companies in Sharjah. I do month-end close, VAT returns and bank reconciliation, and I trained two junior colleagues."
                style={{ ...inputStyle, height: "auto", padding: 12, lineHeight: 1.5, resize: "vertical" }}
              />
            </Field>
            <span style={{ fontSize: 13, color: "var(--ff-ink-2)", lineHeight: 1.5 }}>
              A letter written from your whole CV is more specific. If you have one, or want one:
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button
                type="button"
                className="cv-btn-secondary"
                style={{ flex: "1 1 200px" }}
                data-testid="standalone-build"
                onClick={() => {
                  // "Build my CV with this": the three boxes go into EMPTY
                  // fields of the builder only, and the toast says which.
                  const start = applyStandaloneStart(useCvStore.getState().data, who);
                  if (start.added.length > 0) {
                    const before = useCvStore.getState().data.personal;
                    useCvStore.getState().updateSection("personal", start.personal);
                    const wrote = useCvStore.getState().data.personal;
                    useUiStore.getState().pushToast(`Added from your cover letter page: ${start.added.join(", ")}.`, {
                      tone: "success",
                      duration: 9000,
                      actionLabel: "Undo",
                      onAction: () => {
                        const now = useCvStore.getState();
                        if (now.data.personal === wrote) now.updateSection("personal", before);
                      },
                    });
                  }
                  track("cta_click", { cta_id: "cover_letter_standalone_build_cv", cta_location: "cover_letter" });
                  router.push("/builder");
                }}
              >
                {about.trim() || whoName.trim() || whoTitle.trim() ? "Build my CV with this" : "Build my UAE CV — free"}
              </button>
              <button type="button" className="cv-btn-secondary" style={{ flex: "1 1 200px" }} onClick={() => router.push("/builder?import=1")}>
                Import my CV
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleGenerate();
          }}
          style={{ display: "flex", flexDirection: "column", gap: 14, padding: 18, borderRadius: 16, background: "var(--ff-card)", boxShadow: "var(--shadow-float)" }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
            <Field label="Company" required>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                maxLength={COVER_LETTER_LIMITS.company}
                placeholder="e.g. Emirates NBD"
                autoComplete="organization"
                style={inputStyle}
              />
            </Field>
            <Field label="Job title" required>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                maxLength={COVER_LETTER_LIMITS.jobTitle}
                placeholder="e.g. Operations Manager"
                autoComplete="organization-title"
                style={inputStyle}
              />
            </Field>
            <Field label="Hiring manager" optional hint="Leave blank for “Dear Hiring Manager”.">
              <input
                value={hiringManager}
                onChange={(e) => setHiringManager(e.target.value)}
                maxLength={COVER_LETTER_LIMITS.hiringManager}
                placeholder="e.g. Ms. Fatima Al Ali"
                style={inputStyle}
              />
            </Field>
          </div>

          {showJobText ? (
            <Field label="Job ad" optional hint="Used to see what the employer wants — never as a source of facts about you.">
              <textarea
                value={jobText}
                onChange={(e) => setJobText(e.target.value)}
                maxLength={COVER_LETTER_LIMITS.jobTextChars}
                rows={6}
                placeholder="Paste the job description here"
                style={{ ...inputStyle, height: "auto", padding: 12, lineHeight: 1.5, resize: "vertical" }}
              />
            </Field>
          ) : (
            <button
              type="button"
              onClick={() => setShowJobText(true)}
              className="cv-btn-ghost"
              style={{ alignSelf: "flex-start" }}
            >
              <Icon name="plus" size={14} />
              Paste the job ad (optional, makes it sharper)
            </button>
          )}

          {/* Disclosure — the one place CV text leaves the browser. Mirrors
              lib/coverLetter/payload.ts; the privacy policy on www repeats it. */}
          <div
            style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-muted)", padding: "10px 12px", borderRadius: 10, background: "var(--ff-paper)", border: "1px solid var(--ff-line)" }}
          >
            {standalone ? (
              <span data-testid="standalone-disclosure">{STANDALONE_DISCLOSURE}</span>
            ) : (
              <>
                <strong style={{ color: "var(--ff-ink)" }}>What leaves your browser:</strong>{" "}
                {excerptSummary.length ? excerptSummary.join(", ") : "an excerpt of your CV"} and the job details above are sent to our server
                and on to Anthropic (Claude) to write the letter, then discarded. Your surname, contact details, photo and the rest of
                your CV stay on this device.
              </>
            )}
          </div>

          {error && (
            <div role="alert" style={{ fontSize: 13, color: "var(--ff-red)", lineHeight: 1.5 }}>
              {error.message}{" "}
              {error.code === "RATE_LIMITED" && error.supportUrl && (
                <a href={error.supportUrl} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>
                  Support MakeMyCV
                </a>
              )}
            </div>
          )}
          {/* Karak Credits (held, off): the free allowance is used; credits are an extra way on. */}
          {KARAK_CREDITS_ON && error && (error.code === "RATE_LIMITED" || error.code === "CREDITS") && (
            <UseCredits
              action="cover_letter"
              busy={!canGenerate}
              onUse={() => {
                // Same rule as the free button: nothing is asked for, or charged, until the boxes are filled.
                if (canGenerate) void generate(currentRequest(), { useCredits: true });
              }}
            />
          )}

          <button type="submit" className="cv-btn-primary" disabled={!canGenerate} style={{ alignSelf: "flex-start" }}>
            <Icon name="sparkle" size={14} />
            {isLoading ? "Writing…" : letter ? "Write it again" : "Write my cover letter"}
          </button>
        </form>

        {letter && (
          <section aria-label="Your cover letter" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {blocked && (
              <div role="status" style={{ fontSize: 13, color: "var(--ff-warn)", lineHeight: 1.5 }}>
                {placeholderCount} figure{placeholderCount === 1 ? "" : "s"} to fill in. {PLACEHOLDER_HINT}
              </div>
            )}
            {editing ? (
              <textarea
                value={letter}
                onChange={(e) => setLetter(e.target.value)}
                rows={16}
                aria-label="Edit your cover letter"
                style={{ ...inputStyle, height: "auto", padding: 16, lineHeight: 1.6, fontSize: 15, resize: "vertical" }}
              />
            ) : (
              <div
                style={{ whiteSpace: "pre-wrap", padding: 20, borderRadius: 16, background: "var(--ff-card)", boxShadow: "var(--shadow-float)", fontSize: 15, lineHeight: 1.6, color: "var(--ff-ink)" }}
              >
                <PlaceholderText text={letter} />
              </div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button type="button" className="cv-btn-secondary" onClick={() => setEditing((v) => !v)}>
                <Icon name="edit" size={14} />
                {editing ? "Done editing" : "Edit"}
              </button>
              <button type="button" className="cv-btn-secondary" onClick={handleCopy} disabled={blocked} title={blocked ? PLACEHOLDER_HINT : undefined}>
                {copied ? "Copied ✓" : "Copy text"}
              </button>
              <button type="button" className="cv-btn-primary" onClick={handleDocx} disabled={blocked || exporting} title={blocked ? PLACEHOLDER_HINT : undefined}>
                <Icon name="download" size={14} />
                {exporting ? "Preparing…" : "Download as Word"}
              </button>
            </div>
            <p style={{ fontSize: 12, color: "var(--ff-faint)", lineHeight: 1.5 }}>
              Read it once before sending — it is written from {standalone ? "what you typed" : "your CV"}, but you know the role better than any tool does.
            </p>
            {/* 6C: every tool ends with the same two next steps. */}
            <BuildCheckPair
              tool="cover_letter"
              hasCv={cvUsable}
              note={standalone ? "Letter done. A CV in the UAE format goes with it: build one, or check the one you have." : "Letter done. Open your CV, or check it before you send both."}
            />
            {APPLICATION_PACK_ON && <ProCard id="cover_letter_end" newTab onClick={() => lendJdCarry(jobText)} />}
            {!error && !isLoading && <FeedbackCard surface="cover_letter_end" />}
          </section>
        )}
      </div>
    </div>
  );
};
