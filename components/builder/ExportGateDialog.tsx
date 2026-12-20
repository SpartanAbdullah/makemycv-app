"use client";

import { useEffect, useRef, useState } from "react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import type { MissingItem } from "../../lib/validation/cvRequirements";
import { fieldValidators } from "../../lib/validation/cvRequirements";
import { sanitizeEmail } from "../../lib/sanitize";
import { Icon } from "./Icon";

/**
 * Export-time confirm — THE ONLY blocking dialog in the guided-feedback
 * system (2026-06). Shown when the user triggers an export (PDF or DOCX)
 * while required content is missing, or (2026-11) while a line still carries
 * an unfilled blank from a ready-made suggestion. Lists exactly what's
 * missing (from the shared cvRequirements module — the same list the field
 * badges and stepper read) and which lines have blanks, with two honest
 * exits:
 *
 *   - "Go back and fix" → navigate to the first incomplete section
 *   - "Export anyway"   → proceed normally; never a hard block
 *
 * The email question (Step 1 experiment 1B, 2026-12-18): with `emailPrompt`
 * the dialog opens with one field for the email address and the reason for
 * it, above whatever else is missing. "Save and download" writes the address
 * and downloads; "Download anyway" is always there. The caller decides when
 * to pass it (lib/emailPrompt.ts: once per CV in this browser).
 *
 * A11y: role=dialog + aria-modal, labelled by its heading, focus moves
 * into the dialog on open and is trapped (Tab wraps), Escape and backdrop
 * close it, and focus returns to the previously-focused element on close.
 */
export const ExportGateDialog = ({
  open,
  missing,
  blanks = [],
  onClose,
  onGoFix,
  onExportAnyway,
  emailPrompt,
}: {
  open: boolean;
  missing: MissingItem[];
  /** Lines that still carry an unfilled blank ("__", "[your industry]") from
   *  a ready-made bullet or summary starter. Unlike `missing`, these are not
   *  left out of the export — they are printed as they stand, which is why
   *  the dialog says so in its own words (audit 2026-11 A1). */
  blanks?: MissingItem[];
  onClose: () => void;
  onGoFix: () => void;
  onExportAnyway: () => void;
  /** Ask for the email address in this dialog. `onSave` gets a usable address. */
  emailPrompt?: { onSave: (email: string) => void };
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const asksEmail = Boolean(emailPrompt);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = (document.activeElement as HTMLElement) ?? null;
    // With the email question the field takes the focus itself (EmailAsk).
    if (!asksEmail) primaryRef.current?.focus();
    return () => {
      restoreFocusRef.current?.focus?.();
    };
  }, [open, asksEmail]);

  // Lock body scroll while open — reference-counted (shared hook) so
  // overlapping lock-holders release in any order.
  useBodyScrollLock(open);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !dialogRef.current) return;
    // :not([disabled]) — disabled controls can't hold focus; counting one as
    // first/last lets Tab escape the trap (same fix as MappingReview).
    const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Group items by section, preserving builder-step order.
  const groupBySection = (items: MissingItem[]) =>
    items.reduce<Array<{ title: string; items: MissingItem[] }>>((acc, m) => {
      const bucket = acc.find((g) => g.title === m.sectionTitle);
      if (bucket) bucket.items.push(m);
      else acc.push({ title: m.sectionTitle, items: [m] });
      return acc;
    }, []);
  const grouped = groupBySection(missing);
  const groupedBlanks = groupBySection(blanks);
  const onlyBlanks = !asksEmail && missing.length === 0 && blanks.length > 0;
  const onlyEmail = asksEmail && missing.length === 0 && blanks.length === 0;

  const renderGroups = (groups: Array<{ title: string; items: MissingItem[] }>) =>
    groups.map((g) => (
      <div key={g.title}>
        <p
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "var(--ff-warn)",
          }}
        >
          {g.title}
        </p>
        <ul style={{ marginTop: 4 }}>
          {g.items.map((m, i) => (
            <li
              key={i}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "3px 0",
                fontSize: 13,
                lineHeight: 1.5,
                color: "var(--ff-ink-2)",
              }}
            >
              <span
                aria-hidden
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "var(--ff-warn)",
                  flexShrink: 0,
                  marginTop: 7,
                }}
              />
              {m.label}
            </li>
          ))}
        </ul>
      </div>
    ));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-gate-title"
      onKeyDown={handleKeyDown}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 95,
        background: "var(--surface-overlay)",
        display: "grid",
        placeItems: "center",
        padding: 16,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        style={{
          width: "100%",
          maxWidth: 440,
          maxHeight: "85vh",
          display: "flex",
          flexDirection: "column",
          background: "var(--ff-card)",
          borderRadius: "var(--radius-2xl)",
          border: "1px solid var(--ff-line)",
          padding: 24,
          boxShadow: "0 24px 60px rgba(11,15,12,0.25)",
        }}
      >
        <h2
          id="export-gate-title"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 17,
            fontWeight: 600,
            color: "var(--ff-ink)",
          }}
        >
          {onlyEmail
            ? "Add your email before you download?"
            : onlyBlanks
              ? "Some blanks are still unfilled"
              : "A few things are still missing"}
        </h2>
        {emailPrompt && <EmailAsk onSave={emailPrompt.onSave} />}
        {!onlyBlanks && !onlyEmail && (
          <p
            style={{
              marginTop: 6,
              fontSize: 13,
              lineHeight: 1.55,
              color: "var(--ff-muted)",
            }}
          >
            {asksEmail ? "Also: your" : "Your"} CV will export without these — fill them in for the strongest
            first impression, or export as-is.
          </p>
        )}

        <div
          style={{
            marginTop: 14,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 12,
            paddingRight: 4,
          }}
        >
          {renderGroups(grouped)}

          {groupedBlanks.length > 0 && (
            <>
              {/* Said separately because the consequence is the opposite of
                  the list above: a missing section is left out of the CV, an
                  unfilled blank is printed on it. */}
              <p
                style={{
                  marginTop: grouped.length > 0 ? 4 : 0,
                  fontSize: 13,
                  lineHeight: 1.55,
                  color: "var(--ff-muted)",
                }}
              >
                {grouped.length > 0 ? "Also: these" : "These"} lines came from a
                ready-made suggestion and still have a blank (
                <span style={{ fontFamily: "var(--font-mono)" }}>__</span> or
                square brackets) where your own detail goes. A blank is printed
                on your CV exactly as it is.
              </p>
              {renderGroups(groupedBlanks)}
            </>
          )}
        </div>

        <div
          style={{
            marginTop: 18,
            display: "flex",
            gap: 8,
            justifyContent: "flex-end",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="cv-btn-secondary"
            onClick={onExportAnyway}
          >
            {asksEmail ? "Download anyway" : "Export anyway"}
          </button>
          {!onlyEmail && (
            <button
              ref={primaryRef}
              type="button"
              className={asksEmail ? "cv-btn-secondary" : "cv-btn-primary"}
              onClick={onGoFix}
            >
              <Icon name="edit" size={13} />
              Go back and fix
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * The email question. A component of its own so that its field starts empty
 * each time the dialog opens (the dialog renders nothing while closed).
 */
const EmailAsk = ({ onSave }: { onSave: (email: string) => void }) => {
  const emailRef = useRef<HTMLInputElement | null>(null);
  const [email, setEmail] = useState("");
  // Said only after "Save and download" was pressed with an address that
  // cannot be one: never while typing, and it does not stop "Download anyway".
  const [emailNote, setEmailNote] = useState(false);
  useEffect(() => {
    emailRef.current?.focus();
  }, []);
  const saveEmail = () => {
    const typed = sanitizeEmail(email);
    if (!fieldValidators.email(typed)) {
      setEmailNote(true);
      emailRef.current?.focus();
      return;
    }
    onSave(typed);
  };
  return (
    <form
      data-testid="export-email-prompt"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        saveEmail();
      }}
      style={{ marginTop: 8 }}
    >
      <p style={{ fontSize: 13, lineHeight: 1.55, color: "var(--ff-muted)" }}>
        Your CV has no email address yet. Recruiters use it to contact you. It
        is saved in this browser with the rest of your CV, and you can change
        it at any time.
      </p>
      <label
        htmlFor="export-gate-email"
        style={{
          display: "block",
          marginTop: 12,
          marginBottom: 6,
          fontFamily: "var(--font-body)",
          fontSize: 13,
          fontWeight: 500,
          color: "var(--ff-ink-2)",
        }}
      >
        Email
      </label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          id="export-gate-email"
          ref={emailRef}
          className="cv-input"
          style={{ flex: "1 1 200px", minWidth: 0 }}
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          placeholder="e.g. yourname@email.com"
          value={email}
          aria-describedby="export-gate-email-note"
          onChange={(e) => {
            const next = sanitizeEmail(e.target.value);
            setEmail(next);
            if (emailNote && fieldValidators.email(next)) setEmailNote(false);
          }}
        />
        <button type="submit" className="cv-btn-primary" style={{ flexShrink: 0 }}>
          Save and download
        </button>
      </div>
      {/* The line's room is always there, so the buttons below never move. */}
      <p
        id="export-gate-email-note"
        aria-live="polite"
        style={{ minHeight: 20, marginTop: 6, fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-warn)" }}
      >
        {emailNote ? "This email doesn't look complete yet. Check it, or download without it." : ""}
      </p>
    </form>
  );
};
