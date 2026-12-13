"use client";

import { useEffect, useRef, useState } from "react";
import { track, trackOncePerSession } from "../../lib/analytics";
import { RATING_LIMITS, chipsFor, tagSideFor, type RatingSurface, type RatingTag, type Stars } from "../../lib/feedback/rating";
import { CONSENT_TEXT, type SubscribeSource } from "../../lib/feedback/subscribe";
import { notifyClientValues, useClientValue } from "../consent/useClientValue";
import { FACE_LABELS, RatingFace } from "./RatingFace";

/**
 * RatingStrip (2026-10-24) — the rating and email asks after a success moment.
 * The post-export card shows one of them per export (`only`, lib/exportAsks.ts);
 * the checker report shows both.
 *
 * The rating is tap, tap, done (2026-12-08; it was five stars and a text box):
 *   1. tap a face. That alone is a saved rating (1 to 5, as before).
 *   2. tap what you liked (after 4 or 5) or what went wrong (after 1 to 3).
 *      Reasons save themselves a moment after the last tap, and when the
 *      card closes or the tab is left, so a person who never presses Done is
 *      still heard.
 *   3. optionally type a line. After a happy rating it can be offered for
 *      quoting (tick, first name, role); after an unhappy one it is a note to
 *      the team and is never shown anywhere.
 * Each step can be ignored; nothing blocks, nothing nags:
 *   - the rating is asked once per 30 days per browser (mmcv_rated_at),
 *   - the email block disappears once an address has been sent (mmcv_subscribed_at),
 *   - both blocks hide when their server side is switched off
 *     (NEXT_PUBLIC_FEEDBACK / NEXT_PUBLIC_EMAIL_SIGNUP), so a half-configured
 *     deploy shows nothing rather than a broken form.
 *
 * Analytics params are enums and counts only — never the line, never the email.
 */

const RATED_KEY = "mmcv_rated_at";
const SUBSCRIBED_KEY = "mmcv_subscribed_at";
const RATE_AGAIN_DAYS = 30;

const FEEDBACK_ON = process.env.NEXT_PUBLIC_FEEDBACK === "1";
const EMAIL_ON = process.env.NEXT_PUBLIC_EMAIL_SIGNUP === "1";

const recent = (key: string, days: number) => {
  try {
    const v = window.localStorage.getItem(key);
    return !!v && Date.now() - Date.parse(v) < days * 86400000;
  } catch {
    return false;
  }
};
/** Whether a row has anything to show right now. Browser only: call it after a click. */
export const canAskAfterExport = (ask: "stars" | "email"): boolean =>
  ask === "stars" ? FEEDBACK_ON && !recent(RATED_KEY, RATE_AGAIN_DAYS) : EMAIL_ON && !recent(SUBSCRIBED_KEY, 3650);

const mark = (key: string) => {
  try {
    window.localStorage.setItem(key, new Date().toISOString());
  } catch {
    /* private mode */
  }
};

type Props = {
  surface: RatingSurface;
  source: SubscribeSource;
  /** Inline on a tinted strip (builder header) or standalone card (report page). */
  variant?: "strip" | "card";
  /**
   * Starting value for the email field, e.g. the address on the user's own CV
   * (2026-11-03). It is only a convenience: nothing leaves the browser until
   * the person presses "Send me tips", and editing or clearing the field wins.
   * Never pass it on a page another person can open (the shared checker
   * report), or the owner's address is shown to whoever has the link.
   */
  prefillEmail?: string;
  /** Show just this block. Omit to show both. */
  only?: "stars" | "email";
};

const btnBase: React.CSSProperties = {
  fontFamily: "var(--font-body)",
  fontSize: 13,
  fontWeight: 600,
  borderRadius: 999,
  padding: "8px 14px",
  cursor: "pointer",
  border: "1px solid var(--ff-accent)",
  background: "var(--ff-accent)",
  color: "#fff",
};
const btnGhost: React.CSSProperties = { ...btnBase, background: "transparent", color: "var(--ff-accent-dark)" };
const STARS: readonly Stars[] = [1, 2, 3, 4, 5];

/** The line above the chips. It answers the face that was tapped. */
const REASON_HEADING: Record<Stars, string> = {
  1: "Sorry we let you down. What went wrong?",
  2: "Sorry about that. What went wrong?",
  3: "Thanks for the honesty. What would make it better?",
  4: "Glad it helped. What did you like most?",
  5: "That made our day. What did you love most?",
};

type Ticket = { id: string; token: string };

/** How long after the last tap the reasons are saved. Long enough that a run of taps is one request. */
const SAVE_AFTER_MS = 2500;

/** Save the tapped reasons. `keepalive` lets it finish while the card is closing. */
const sendReasons = (ticket: Ticket, tags: RatingTag[], keepalive = false) =>
  fetch("/api/rating", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...ticket, tags }),
    keepalive,
  }).catch(() => null);

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ff-accent)]";

const input: React.CSSProperties = {
  fontFamily: "var(--font-body)",
  fontSize: 14,
  padding: "9px 12px",
  borderRadius: 10,
  border: "1px solid var(--ff-line)",
  background: "var(--ff-card)",
  color: "var(--ff-ink)",
  minWidth: 0,
};

export const RatingStrip = ({ surface, source, variant = "strip", prefillEmail = "", only }: Props) => {
  // Browser-only reads, false on the server and the first paint.
  const showStars = useClientValue(() => FEEDBACK_ON && !recent(RATED_KEY, RATE_AGAIN_DAYS), false);
  const showEmail = useClientValue(() => EMAIL_ON && !recent(SUBSCRIBED_KEY, 3650), false);
  const [stars, setStars] = useState<Stars | 0>(0);
  const [hover, setHover] = useState<Stars | 0>(0);
  const [phase, setPhase] = useState<"ask" | "sending" | "reasons" | "done" | "failed">("ask");
  const [picked, setPicked] = useState<RatingTag[]>([]);
  const [writing, setWriting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [quote, setQuote] = useState("");
  const [consent, setConsent] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  // What the server knows, kept out of render: the rating's one-time ticket,
  // the reasons as tapped so far, the reasons last sent, and the pending save.
  const ticketRef = useRef<Ticket | null>(null);
  const pickedRef = useRef<RatingTag[]>([]);
  const sentRef = useRef("");
  const saveTimer = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  // null until the person types: until then the field follows the prefill,
  // so a CV edited after the strip opened still shows the current address.
  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? prefillEmail.trim();
  const [emailPhase, setEmailPhase] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  // Once a block has been answered its client value flips to false (so the
  // NEXT visit stays quiet); keep it mounted now so the thanks line shows.
  const starsVisible = only !== "email" && (showStars || phase !== "ask");
  const emailVisible = only !== "stars" && (showEmail || emailPhase !== "idle");
  const asking = starsVisible && phase === "ask";

  // How many people were actually shown the question (once per tab and
  // screen). On the report page the card sits below the report, so "shown"
  // waits until it has scrolled into view.
  useEffect(() => {
    const node = rootRef.current;
    if (!asking || !node) return;
    const seen = () => trackOncePerSession(`mmcv_rating_view_${surface}`, "rating_view", { surface });
    if (typeof IntersectionObserver === "undefined") {
      seen();
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen();
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(node);
    return () => io.disconnect();
  }, [asking, surface]);

  // Reasons are saved a moment after the last tap (see `toggle`). Closing the
  // card, switching tab or leaving the page before then must not lose them.
  useEffect(() => {
    const flush = () => {
      if (saveTimer.current === null) return;
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
      const ticket = ticketRef.current;
      const key = pickedRef.current.join(",");
      if (!ticket || key === sentRef.current) return;
      sentRef.current = key;
      void sendReasons(ticket, pickedRef.current, true);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, []);

  if (!starsVisible && !emailVisible) return null;

  const rate = async (n: Stars) => {
    if (phase !== "ask") return;
    setStars(n);
    setHover(0);
    setPhase("sending");
    try {
      const res = await fetch("/api/rating", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stars: n, surface }),
      });
      const data = (await res.json().catch(() => null)) as { id?: string; token?: string } | null;
      if (res.ok && data?.id && data.token) {
        ticketRef.current = { id: data.id, token: data.token };
        mark(RATED_KEY);
        track("rating_submit", { stars: n, surface });
        setPhase("reasons");
      } else {
        setPhase("failed");
      }
    } catch {
      setPhase("failed");
    }
  };

  const saveReasons = () => {
    saveTimer.current = null;
    const ticket = ticketRef.current;
    const key = pickedRef.current.join(",");
    if (!ticket || key === sentRef.current) return;
    sentRef.current = key;
    void sendReasons(ticket, pickedRef.current);
  };

  const toggle = (id: RatingTag) => {
    const next = pickedRef.current.includes(id) ? pickedRef.current.filter((t) => t !== id) : [...pickedRef.current, id];
    pickedRef.current = next;
    setPicked(next);
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    // One save for a run of taps, not one per tap.
    saveTimer.current = window.setTimeout(saveReasons, SAVE_AFTER_MS);
  };

  const finish = async () => {
    if (finishing) return;
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const ticket = ticketRef.current;
    const line = quote.trim();
    const quotable = consent && stars >= 4;
    if (ticket && line) {
      // The typed line travels with the reasons and spends the ticket.
      setFinishing(true);
      sentRef.current = pickedRef.current.join(",");
      try {
        await fetch("/api/rating", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...ticket,
            tags: pickedRef.current,
            quote: line,
            quoteConsent: quotable,
            displayName: quotable ? name : "",
            displayRole: quotable ? role : "",
          }),
        });
      } catch {
        /* the rating itself is saved; the thanks still stands */
      }
      ticketRef.current = null;
      track("rating_quote", { surface, consent: quotable });
    } else {
      saveReasons();
    }
    if (pickedRef.current.length > 0) track("rating_reasons", { surface, stars, changes: pickedRef.current.length });
    setFinishing(false);
    setPhase("done");
  };

  const subscribe = async () => {
    if (emailPhase === "sending" || !email.trim()) return;
    setEmailPhase("sending");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source }),
      });
      if (res.ok) {
        mark(SUBSCRIBED_KEY);
        track("email_subscribe", { source });
        setEmailPhase("sent");
        // Other strips on the page (none today) would hide their email block too;
        // this one keeps rendering its "check your inbox" line via emailPhase.
        notifyClientValues();
      } else {
        setEmailPhase("failed");
      }
    } catch {
      setEmailPhase("failed");
    }
  };

  const wrap: React.CSSProperties =
    variant === "card"
      ? { padding: 18, borderRadius: 16, background: "var(--ff-card)", border: "1px solid var(--ff-line)", display: "flex", flexDirection: "column", gap: 12 }
      : { display: "flex", flexDirection: "column", gap: 10 };

  const side = tagSideFor(stars || 5);
  const chips = stars ? chipsFor(surface, stars) : [];
  const shown = hover || stars;

  return (
    <div ref={rootRef} data-rating-strip style={wrap}>
      {starsVisible && (
        <div data-rating-phase={phase} className="max-w-[640px] text-[var(--ff-ink)]">
          {phase === "ask" || phase === "sending" ? (
            <div className="flex flex-col gap-2">
              <p className="m-0 text-[15px] font-semibold leading-snug">How was MakeMyCV for you today?</p>
              <div role="group" aria-label="Rate MakeMyCV" className="flex w-full max-w-[320px] flex-col gap-1" onMouseLeave={() => setHover(0)}>
                <div className="flex justify-between">
                  {STARS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-label={`${FACE_LABELS[n]} (${n} out of 5)`}
                      disabled={phase === "sending"}
                      onClick={() => void rate(n)}
                      onMouseEnter={() => setHover(n)}
                      onFocus={() => setHover(n)}
                      onBlur={() => setHover(0)}
                      className={`rating-face flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 disabled:cursor-default ${focusRing} ${
                        phase === "sending" && n !== stars ? "opacity-40" : ""
                      } ${phase === "sending" && n === stars ? "rating-pop" : ""}`}
                    >
                      <RatingFace stars={n} lit={n === shown} size={40} />
                    </button>
                  ))}
                </div>
                {/* One line under the faces: the two ends until a face is under
                    the pointer or the keyboard, then that face's own word. */}
                <div aria-hidden="true" className="flex h-4 justify-between text-[12px] leading-4 text-[var(--ff-muted)]">
                  {shown ? (
                    <span className="w-full text-center font-semibold text-[var(--ff-ink-2)]">{FACE_LABELS[shown]}</span>
                  ) : (
                    <>
                      <span>{FACE_LABELS[1]}</span>
                      <span>{FACE_LABELS[5]}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : phase === "failed" ? (
            <p className="m-0 text-[13px] text-[var(--ff-muted)]">We couldn&rsquo;t save that just now. No harm done.</p>
          ) : phase === "done" ? (
            <div role="status" className="tip-card-animate flex items-center gap-3">
              {stars !== 0 && (
                <span className="rating-pop shrink-0">
                  <RatingFace stars={stars} lit size={32} />
                </span>
              )}
              <p className="m-0 text-[15px] font-semibold leading-snug">
                {side === "like"
                  ? "Thank you. Good luck with your applications."
                  : "Thank you. This goes straight to the people who build MakeMyCV."}
              </p>
            </div>
          ) : (
            stars !== 0 && (
              <form
                className="tip-card-animate flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void finish();
                }}
              >
                <div className="flex items-center gap-3">
                  <span className="rating-pop shrink-0">
                    <RatingFace stars={stars} lit size={32} />
                  </span>
                  <div>
                    <p role="status" className="m-0 text-[15px] font-semibold leading-snug">{REASON_HEADING[stars]}</p>
                    <p className="m-0 text-[13px] leading-snug text-[var(--ff-muted)]">Tap all that fit. Your rating is already saved.</p>
                  </div>
                </div>

                <div role="group" aria-label={side === "like" ? "What you liked" : "What went wrong"} className="flex flex-wrap gap-2">
                  {chips.map((chip) => {
                    const on = picked.includes(chip.id);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={on}
                        data-rating-chip={chip.id}
                        onClick={() => toggle(chip.id)}
                        className={`rating-chip inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium leading-none ${focusRing} ${
                          on
                            ? side === "like"
                              ? "border-[var(--ff-accent)] bg-[var(--ff-accent)] text-white"
                              : "border-[var(--ff-ink)] bg-[var(--ff-ink)] text-white"
                            : "border-[var(--ff-line-strong)] bg-[var(--ff-card)] text-[var(--ff-ink-2)] hover:border-[var(--ff-ink-2)]"
                        }`}
                      >
                        {on && (
                          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="rating-pop -ml-1">
                            <path d="M3 7.4 5.8 10 11 4.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                {writing && (
                  <div className="tip-card-animate flex max-w-[560px] flex-col gap-2">
                    <label className="text-[13px] font-semibold text-[var(--ff-ink)]">
                      {side === "like" ? "In your own words" : "Anything else we should fix?"}
                      <textarea
                        value={quote}
                        onChange={(e) => setQuote(e.target.value)}
                        maxLength={RATING_LIMITS.quote}
                        rows={2}
                        autoFocus
                        style={{ ...input, display: "block", width: "100%", marginTop: 4, resize: "vertical", fontWeight: 400 }}
                      />
                    </label>
                    {side === "like" ? (
                      <>
                        <label className="flex items-start gap-2 text-[13px] text-[var(--ff-muted)]">
                          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3 }} />
                          <span>You may show this on makemycv.ae. We read it first, and you can add a first name and role if you like.</span>
                        </label>
                        {consent && (
                          <div className="flex flex-wrap gap-2">
                            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={RATING_LIMITS.displayName} placeholder="First name (optional)" aria-label="First name (optional)" style={{ ...input, flex: 1 }} />
                            <input value={role} onChange={(e) => setRole(e.target.value)} maxLength={RATING_LIMITS.displayRole} placeholder="Role, e.g. Nurse (optional)" aria-label="Role (optional)" style={{ ...input, flex: 1 }} />
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="m-0 text-[13px] text-[var(--ff-muted)]">Only the developer of MakeMyCV reads this. It is never shown on the site.</p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" disabled={finishing} style={btnBase} className={focusRing}>
                    {finishing ? "Sending…" : "Done"}
                  </button>
                  {!writing && (
                    <button type="button" style={btnGhost} className={focusRing} onClick={() => setWriting(true)}>
                      Add a few words
                    </button>
                  )}
                </div>
              </form>
            )
          )}
        </div>
      )}

      {emailVisible && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {emailPhase === "sent" ? (
            <span style={{ fontSize: 13, color: "var(--ff-ink)" }}>Check your inbox — one tap to confirm, and you’re in.</span>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void subscribe();
              }}
              style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}
            >
              <label htmlFor={`sub-${source}`} style={{ fontSize: 13, color: "var(--ff-muted)", flexBasis: "100%" }}>
                {CONSENT_TEXT}
              </label>
              <input
                id={`sub-${source}`}
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={{ ...input, flex: "1 1 220px" }}
              />
              <button type="submit" disabled={emailPhase === "sending"} style={btnBase}>
                {emailPhase === "sending" ? "Sending…" : "Send me tips"}
              </button>
              {emailPhase === "failed" && <span style={{ fontSize: 12, color: "var(--ff-muted)" }}>Didn’t go through — try again later.</span>}
            </form>
          )}
        </div>
      )}
    </div>
  );
};
