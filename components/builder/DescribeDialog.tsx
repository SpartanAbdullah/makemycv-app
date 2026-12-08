"use client";

import { useEffect, useRef } from "react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useDescribeCv } from "../../hooks/useDescribeCv";
import type { ParsedDocument } from "../../lib/importers/adapter";
import { DESCRIBE_DISCLOSURE, DESCRIBE_LIMITS, wordCount } from "../../lib/describe/shared";

/**
 * "Describe yourself in plain words" (2026-12-08, behind
 * NEXT_PUBLIC_DESCRIBE_CV).
 *
 * For the person who has no CV file and finds eight empty steps hard to
 * start: they type what they would tell a friend, and get a draft to check.
 * The draft is never written to the CV from here. `onDraft` hands it to the
 * builder, which opens the same review screen a file import does, so every
 * line is seen, edited or thrown away before it lands.
 *
 * The text belongs to the builder (`text` / `onText`), not to this dialog:
 * closing it, or cancelling the review to add a detail, must not lose what
 * was typed. It is kept in memory only.
 *
 * The sentence above the button is the disclosure (DESCRIBE_DISCLOSURE): the
 * text is sent to our AI provider, with email addresses, phone numbers and
 * links removed first (hooks/useDescribeCv.ts does that before the request).
 *
 * Keyboard contract mirrors StartOverDialog: focus moves in, Escape cancels
 * (except while a draft is being made), Tab is trapped, focus returns to the
 * opener.
 */
export const DescribeDialog = ({
  text,
  onText,
  onCancel,
  onDraft,
  onNothing,
}: {
  text: string;
  onText: (value: string) => void;
  onCancel: () => void;
  onDraft: (parsed: ParsedDocument) => void;
  /** The text held nothing to draft from (counted, never the text itself). */
  onNothing: () => void;
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const describe = useDescribeCv();
  const busy = describe.isLoading;
  // While a draft is being made the dialog cannot be closed: not by the
  // button, not by the backdrop and not by Escape. Closing it would not stop
  // the request, and its draft would then open the review screen on someone
  // who had just left.
  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useBodyScrollLock(true);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    fieldRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!busyRef.current) onCancel();
        return;
      }
      if (e.key === "Tab" && ref.current) {
        const focusables = ref.current.querySelectorAll<HTMLElement>(
          "textarea, button:not([disabled]), a[href]",
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === ref.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onCancel]);

  const words = wordCount(text);
  const ready = words >= DESCRIBE_LIMITS.minWords;

  const submit = async () => {
    if (busy) return;
    const outcome = await describe.run(text);
    if (outcome?.kind === "draft") onDraft(outcome.parsed);
    else if (outcome?.kind === "nothing") onNothing();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "var(--surface-overlay)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
      onClick={busy ? undefined : onCancel}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="describe-title"
        aria-describedby="describe-body"
        tabIndex={-1}
        data-testid="describe-dialog"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--ff-card)",
          borderRadius: "var(--radius-2xl)",
          border: "1px solid var(--ff-line)",
          boxShadow: "0 18px 48px rgba(11,15,12,0.22)",
          padding: 24,
          maxWidth: 560,
          width: "100%",
          maxHeight: "92vh",
          overflowY: "auto",
          outline: "none",
        }}
      >
        <h2
          id="describe-title"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 18,
            fontWeight: 700,
            color: "var(--ff-ink)",
            margin: 0,
          }}
        >
          Describe yourself in your own words
        </h2>
        <p
          id="describe-body"
          style={{ fontSize: 13.5, color: "var(--ff-muted)", lineHeight: 1.55, margin: "8px 0 12px" }}
        >
          Write it the way you would tell a friend: where you worked and when, what you did
          there, what you studied, what you are good at, the languages you speak. Simple
          English is fine. We sort it into a CV for you to check. Nothing is added that you
          did not write.
        </p>

        <label
          htmlFor="describe-text"
          style={{ display: "block", fontSize: 12.5, fontWeight: 600, color: "var(--ff-ink)", marginBottom: 6 }}
        >
          About your work, study and skills
        </label>
        <textarea
          id="describe-text"
          ref={fieldRef}
          data-testid="describe-text"
          value={text}
          onChange={(e) => {
            onText(e.target.value.slice(0, DESCRIBE_LIMITS.maxChars));
            describe.clear();
          }}
          rows={9}
          maxLength={DESCRIBE_LIMITS.maxChars}
          disabled={busy}
          placeholder={
            "Example: I work at a supermarket in Dubai as cashier since March 2021. I handle cash and " +
            "help customers. Before that I was a sales assistant in Sharjah from 2018 to 2020. I finished " +
            "BCom in 2017. I know MS Excel. I speak English and Hindi. I have a UAE driving licence."
          }
          style={{
            width: "100%",
            fontFamily: "var(--font-body)",
            fontSize: 14,
            lineHeight: 1.55,
            color: "var(--ff-ink)",
            background: "var(--ff-paper)",
            border: "1px solid var(--ff-line-strong)",
            borderRadius: 10,
            padding: "10px 12px",
            resize: "vertical",
            minHeight: 150,
          }}
        />
        <p
          style={{
            fontSize: 12,
            color: "var(--ff-muted)",
            margin: "4px 0 0",
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <span>{ready ? "The more you write, the less you fill in afterwards." : "A few sentences are enough to start."}</span>
          <span aria-hidden="true">
            {text.length} / {DESCRIBE_LIMITS.maxChars}
          </span>
        </p>

        {/* One live region for all three outcomes. A fault is red; "nothing
            to draft" and the limit are answers, in plain ink. */}
        <div role="status" aria-live="polite" style={{ minHeight: 20, margin: "10px 0 0" }}>
          {busy && (
            <p data-testid="describe-working" style={{ fontSize: 13, color: "var(--ff-muted)", margin: 0 }}>
              Sorting what you wrote into a CV. This takes a few seconds.
            </p>
          )}
          {!busy && describe.nothing && (
            <p data-testid="describe-nothing" style={{ fontSize: 13, color: "var(--ff-ink)", margin: 0, lineHeight: 1.5 }}>
              {describe.nothing}
            </p>
          )}
          {!busy && describe.error && (
            <p
              data-testid="describe-error"
              style={{
                fontSize: 13,
                margin: 0,
                lineHeight: 1.5,
                color: describe.error.code === "RATE_LIMITED" ? "var(--ff-ink)" : "var(--severity-error-text)",
              }}
            >
              {describe.error.message}{" "}
              {describe.error.supportUrl && (
                <a
                  href={describe.error.supportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "inherit", textDecoration: "underline" }}
                >
                  Support MakeMyCV
                </a>
              )}
            </p>
          )}
        </div>

        <p
          data-testid="describe-disclosure"
          style={{ fontSize: 12, lineHeight: 1.5, color: "var(--ff-muted)", margin: "14px 0 12px" }}
        >
          {DESCRIBE_DISCLOSURE}{" "}
          <a
            href="https://www.makemycv.ae/privacy"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "inherit", textDecoration: "underline" }}
          >
            Privacy
          </a>
        </p>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button type="button" onClick={onCancel} disabled={busy} className="cv-btn-secondary cv-btn--sm">
            Cancel
          </button>
          <button
            type="button"
            data-testid="describe-submit"
            onClick={submit}
            disabled={busy || !ready}
            className="cv-btn-primary cv-btn--sm"
          >
            {busy ? "Drafting…" : "Draft my CV"}
          </button>
        </div>
      </div>
    </div>
  );
};
