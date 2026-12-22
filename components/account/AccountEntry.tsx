"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useAccount } from "../../hooks/useAccount";
import { track } from "../../lib/analytics";
import { KARAK_CREDITS_ON } from "../../lib/config/karakCredits";
import { PRO_ACCOUNTS_ON } from "../../lib/config/proAccounts";
import { fetchCredits } from "../../lib/credits/client";
import { deletionCreditsWarning } from "../../lib/credits/policy";
import {
  ACCOUNT_LIMITS,
  SIGN_OUT_PENDING_MESSAGE,
  accountDisclosure,
  accountErrorMessage,
  deleteAccountQuestion,
  parseCode,
  parseEmail,
  type AccountError,
} from "../../lib/account/shared";
import { deleteAccount, requestCode, signOut, verifyCode } from "../../lib/account/store";

/**
 * Sign in, sign out and delete the account (2026-12-07, behind
 * NEXT_PUBLIC_PRO_ACCOUNTS; lib/config/proAccounts.ts).
 *
 * It sits at the foot of "Your applications" on JD Match, or on its own line
 * when this browser has no saved application (someone who signed in on
 * another device has to be able to get to theirs). It is an offer, never a
 * gate: everything on the page works signed out, exactly as before.
 *
 * Signing in is an email address and the code we send to it. There is no
 * password. The sentence above the send button is the notice the person
 * agrees to (accountDisclosure); it is shown before anything is sent.
 *
 * Nothing moves under a pointer that is still down: the form opens after the
 * click that asked for it, and an error line has its room kept for it.
 *
 * With Karak Credits on, the delete question reads the balance itself, on
 * every page that shows it, and says what happens to unused credits before
 * the button can be pressed. It used to be handed in by the page, and the
 * page that did not hand it in deleted paid credits without a word.
 *
 * Analytics carry no address and no code: an id on the click that opens the
 * form, and four plain events (code sent, signed in, signed out, deleted).
 */

type Props = {
  /** Saved applications in this browser, to say what signing in would do. */
  deviceCount: number;
  /** Applications in view (browser and account), for the delete question. */
  totalCount: number;
};

type Step = "closed" | "email" | "code";

const quiet: React.CSSProperties = { fontSize: 12.5, color: "var(--ff-muted)", lineHeight: 1.55, margin: 0 };
const body: React.CSSProperties = { fontSize: 13.5, color: "var(--ff-ink-2)", lineHeight: 1.55, margin: 0 };
const label: React.CSSProperties = { fontSize: 12.5, fontWeight: 600, color: "var(--ff-ink)" };
const row: React.CSSProperties = { display: "flex", gap: 8, flexWrap: "wrap" };
const column: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 8 };
const wrap: React.CSSProperties = column;
const link: React.CSSProperties = {
  color: "var(--ff-accent-dark)",
  fontWeight: 600,
  textDecoration: "underline",
  textUnderlineOffset: 3,
};
const alertLine: React.CSSProperties = { ...quiet, minHeight: 20, color: "var(--severity-error-text)" };

export const AccountEntry = ({ deviceCount, totalCount }: Props) => {
  const account = useAccount();
  const [step, setStep] = useState<Step>("closed");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<AccountError | null>(null);
  const [resent, setResent] = useState(false);
  const [confirming, setConfirming] = useState(false);
  /** What the delete question says about credits. Null while it is being read; "unread" when it could not be. */
  const [creditsNote, setCreditsNote] = useState<string | null>("");
  const emailId = useId();
  const codeId = useId();
  const emailRef = useRef<HTMLInputElement | null>(null);
  const codeRef = useRef<HTMLInputElement | null>(null);
  const signedInRef = useRef<HTMLParagraphElement | null>(null);
  const openRef = useRef<HTMLButtonElement | null>(null);
  const deleteRef = useRef<HTMLButtonElement | null>(null);
  const keepRef = useRef<HTMLButtonElement | null>(null);
  // Where the keyboard goes once the control it was on has left the page.
  // Signing in, signing out and deleting change what is drawn from the account
  // store, before the call that asked for it returns: the target is named
  // BEFORE the call and waits here until its element is on the page.
  const focusNext = useRef<"email" | "code" | "signed_in" | "open" | "delete" | "keep" | null>(null);

  useEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    const el =
      target === "email"
        ? emailRef.current
        : target === "code"
          ? codeRef.current
          : target === "signed_in"
            ? signedInRef.current
            : target === "keep"
              ? keepRef.current
              : target === "delete"
                ? deleteRef.current
                : openRef.current;
    if (!el) return;
    focusNext.current = null;
    el.focus();
  });

  if (!PRO_ACCOUNTS_ON) return null;
  if (account.status === "unknown" || account.status === "unavailable") return null;

  const busy = account.busy !== null;

  const readCreditsNote = async () => {
    if (!KARAK_CREDITS_ON) return;
    setCreditsNote(null);
    const info = await fetchCredits();
    setCreditsNote(info?.signedIn ? deletionCreditsWarning(info.balance ?? 0, info.refundableCredits ?? 0) : "unread");
  };

  const sendCode = async (again: boolean) => {
    const address = parseEmail(email);
    if (!address) {
      setError("bad_request");
      return;
    }
    setError(null);
    setResent(false);
    const failed = await requestCode(address);
    if (failed) {
      setError(failed);
      return;
    }
    track("account_code_sent");
    setEmail(address);
    setCode("");
    if (again) setResent(true);
    else setStep("code");
    focusNext.current = "code";
  };

  const submitCode = async () => {
    const address = parseEmail(email);
    const digits = parseCode(code);
    if (!address || !digits) {
      setError("wrong_code");
      return;
    }
    setError(null);
    setResent(false);
    focusNext.current = "signed_in";
    const failed = await verifyCode(address, digits);
    if (failed) {
      setError(failed);
      // A dead code cannot be tried again: clear the field for the new one.
      if (failed === "expired_code") setCode("");
      focusNext.current = "code";
      return;
    }
    track("account_signed_in");
    setStep("closed");
    setCode("");
  };

  if (account.status === "in") {
    const moved = account.notice?.kind === "moved" ? account.notice.count : 0;
    return (
      <div data-account-entry="in" style={wrap}>
        <p ref={signedInRef} tabIndex={-1} data-account-email style={{ ...quiet, outline: "none" }}>
          Signed in as <strong style={{ color: "var(--ff-ink)", overflowWrap: "anywhere" }}>{account.email}</strong>.
        </p>
        {confirming ? (
          <div
            role="group"
            aria-label="Delete your account?"
            data-account-confirm
            style={column}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setConfirming(false);
                focusNext.current = "delete";
              }
            }}
          >
            <p style={body}>
              {deleteAccountQuestion(totalCount)}
              {creditsNote !== null && creditsNote !== "unread" && creditsNote}
            </p>
            {creditsNote === null && (
              <p style={quiet} role="status">
                Checking your credits…
              </p>
            )}
            {creditsNote === "unread" && (
              <p style={body} role="status" data-credits-unread>
                We could not read your credits. Any unused credits are deleted with the account; a refund that is due under our refund rules is still made.{" "}
                <button type="button" style={{ ...link, background: "none", border: 0, padding: 0, minHeight: 44, cursor: "pointer", font: "inherit" }} onClick={() => void readCreditsNote()}>
                  Try again
                </button>
              </p>
            )}
            <div style={row}>
              <button
                ref={keepRef}
                type="button"
                className="cv-btn-secondary cv-btn--sm"
                style={{ minHeight: 44 }}
                disabled={busy}
                onClick={() => {
                  setConfirming(false);
                  focusNext.current = "delete";
                }}
              >
                Keep my account
              </button>
              <button
                type="button"
                className="cv-btn-secondary cv-btn--sm"
                style={{
                  minHeight: 44,
                  color: "var(--severity-error-text)",
                  borderColor: "var(--severity-error-border)",
                }}
                disabled={busy || creditsNote === null}
                onClick={async () => {
                  setError(null);
                  focusNext.current = "open";
                  const failed = await deleteAccount();
                  if (failed) {
                    focusNext.current = null;
                    setError(failed);
                    return;
                  }
                  track("account_deleted");
                  setConfirming(false);
                }}
              >
                {account.busy === "delete" ? "Deleting…" : "Delete everything"}
              </button>
            </div>
          </div>
        ) : (
          <div style={row}>
            <button
              type="button"
              className="cv-btn-secondary cv-btn--sm"
              style={{ minHeight: 44 }}
              disabled={busy}
              onClick={async () => {
                setError(null);
                focusNext.current = "open";
                await signOut();
                track("account_signed_out");
              }}
            >
              {account.busy === "sign_out" ? "Signing out…" : "Sign out"}
            </button>
            <button
              ref={deleteRef}
              type="button"
              className="cv-btn-secondary cv-btn--sm"
              style={{ minHeight: 44 }}
              disabled={busy}
              onClick={() => {
                setError(null);
                setConfirming(true);
                void readCreditsNote();
                focusNext.current = "keep";
              }}
            >
              Delete account
            </button>
          </div>
        )}
        <p role="status" data-account-status style={{ ...quiet, minHeight: 20 }}>
          {account.notice?.kind === "not_saved"
            ? "We could not reach your account just now. Anything saved in this browser is still here and will be sent the next time this page opens."
            : moved > 0
              ? `${moved} application${moved === 1 ? "" : "s"} from this browser ${moved === 1 ? "is" : "are"} now in your account.`
              : ""}
        </p>
        {error && (
          <p role="alert" data-account-error style={alertLine}>
            {accountErrorMessage(error)}
          </p>
        )}
      </div>
    );
  }

  if (step === "closed") {
    return (
      <div data-account-entry="out" style={wrap}>
        <p style={quiet}>
          {deviceCount > 0
            ? "These are saved in this browser only. Sign in to keep them in your account and open them on any device."
            : "Saved applications on another device? Sign in to see them here."}
        </p>
        <div style={row}>
          <button
            ref={openRef}
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            data-account-open
            onClick={() => {
              track("cta_click", { cta_id: "account_sign_in", cta_location: "applications" });
              setError(null);
              setStep("email");
              focusNext.current = "email";
            }}
          >
            Sign in with email
          </button>
        </div>
        {account.notice?.kind === "sign_out_pending" && (
          <p role="status" data-account-status style={quiet}>
            {SIGN_OUT_PENDING_MESSAGE}
          </p>
        )}
      </div>
    );
  }

  if (step === "email") {
    return (
      <form
        data-account-entry="email"
        style={wrap}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void sendCode(false);
        }}
      >
        <label htmlFor={emailId} style={label}>
          Email address
        </label>
        <input
          ref={emailRef}
          id={emailId}
          type="email"
          className="cv-input"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          value={email}
          aria-invalid={error === "bad_request" || undefined}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          style={{ minHeight: 44 }}
        />
        <p data-account-disclosure style={quiet}>
          We email you a {ACCOUNT_LIMITS.codeLength}-digit code; there is no password. {accountDisclosure(KARAK_CREDITS_ON).text}{" "}
          <a href="https://www.makemycv.ae/privacy" target="_blank" rel="noopener noreferrer" style={link}>
            Privacy page
          </a>
        </p>
        <div style={row}>
          <button type="submit" className="cv-btn-primary cv-btn--sm" style={{ minHeight: 44 }} disabled={busy}>
            {account.busy === "code" ? "Sending…" : "Email me a code"}
          </button>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            disabled={busy}
            onClick={() => {
              setError(null);
              setStep("closed");
              focusNext.current = "open";
            }}
          >
            Cancel
          </button>
        </div>
        <p role="alert" data-account-error style={alertLine}>
          {error ? accountErrorMessage(error) : ""}
        </p>
      </form>
    );
  }

  return (
    <form
      data-account-entry="code"
      style={wrap}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void submitCode();
      }}
    >
      <p style={body}>
        We sent a {ACCOUNT_LIMITS.codeLength}-digit code to{" "}
        <strong style={{ overflowWrap: "anywhere" }}>{email}</strong>. It works for {ACCOUNT_LIMITS.codeMinutes}{" "}
        minutes.
      </p>
      <label htmlFor={codeId} style={label}>
        Code from the email
      </label>
      <input
        ref={codeRef}
        id={codeId}
        type="text"
        className="cv-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        spellCheck={false}
        maxLength={ACCOUNT_LIMITS.codeLength + 2}
        value={code}
        aria-invalid={error === "wrong_code" || error === "expired_code" || undefined}
        onChange={(e) => {
          setCode(e.target.value);
          setError(null);
        }}
        style={{ minHeight: 44, maxWidth: 200, letterSpacing: 3, fontWeight: 600 }}
      />
      <div style={row}>
        <button type="submit" className="cv-btn-primary cv-btn--sm" style={{ minHeight: 44 }} disabled={busy}>
          {account.busy === "verify" ? "Signing in…" : "Sign in"}
        </button>
        <button
          type="button"
          className="cv-btn-secondary cv-btn--sm"
          style={{ minHeight: 44 }}
          disabled={busy}
          onClick={() => void sendCode(true)}
        >
          {account.busy === "code" ? "Sending…" : "Send a new code"}
        </button>
        <button
          type="button"
          className="cv-btn-secondary cv-btn--sm"
          style={{ minHeight: 44 }}
          disabled={busy}
          onClick={() => {
            setError(null);
            setResent(false);
            setCode("");
            setStep("email");
            focusNext.current = "email";
          }}
        >
          Use a different email
        </button>
      </div>
      <p role="status" data-account-status className={resent ? undefined : "sr-only"} style={quiet}>
        {resent ? "A new code is on its way. The old one no longer works." : ""}
      </p>
      <p role="alert" data-account-error style={alertLine}>
        {error ? accountErrorMessage(error) : ""}
      </p>
    </form>
  );
};
