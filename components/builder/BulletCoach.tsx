"use client";

import { useEffect, useState } from "react";
import { NUMBER_CHIPS, bulletNudge, cleanNumber, withNumber, type NumberChipId } from "@/lib/bulletCoach";
import { hasPlaceholder, resolvePlaceholders } from "@/lib/ai/placeholders";
import { NumberFills, WithoutNumberNote } from "@/components/ai/NumberFills";
import { useFixRewrite } from "@/hooks/useFixRewrite";
import { FIX_CREDITS_ON } from "@/lib/config/fixCredits";
import { FixSessionOffer } from "@/components/credits/FixSessionOffer";
import { FIX_CONSENT_KEY, FIX_DISCLOSURE, FIX_LIMITS } from "@/lib/fixRewrite/shared";
import { AI_FIXES_ON } from "@/lib/config/aiFixes";
import { trackBulletCoach } from "@/lib/analyticsEvents";

/**
 * Coaching under one bullet of the Experience step (4B, 2026-12-20).
 *
 * It follows the VALUE in the box, never blur, so nothing moves during a
 * click on Continue. It is one quiet line: what could be better about this
 * bullet, with a way to act on it and a way to close it. It never blocks,
 * never turns the field red and never writes to the CV without a press.
 *
 *   - "Add your number": chips that take the person's own number and add a
 *     short phrase with it to the line (nothing is added without a number);
 *   - "Improve this bullet" (behind NEXT_PUBLIC_AI_FIXES): the 3B rewrite of
 *     this one bullet, with the same consent, the same guards on the server,
 *     "How many?" boxes, Accept (replaces the line, never blocked), Edit,
 *     Skip, and Undo back to the exact line.
 */

type Stage =
  | { at: "idle" }
  | { at: "consent" }
  | { at: "loading" }
  | { at: "proposal"; text: string; fills: string[]; editing: boolean; draft: string; original: string }
  | { at: "said"; tone: "plain" | "warn"; message: string; limit?: boolean }
  | { at: "replaced"; before: string; after: string };

const hasConsent = () => {
  try {
    return window.localStorage.getItem(FIX_CONSENT_KEY) === "1";
  } catch {
    return false;
  }
};
const saveConsent = () => {
  try {
    window.localStorage.setItem(FIX_CONSENT_KEY, "1");
  } catch {
    /* asked again next time */
  }
};

/** `nudge_shown` is counted once per page load, not once per bullet. */
let shownCounted = false;

const small: React.CSSProperties = { minHeight: 36, padding: "0 12px", fontSize: 12.5, width: "auto", whiteSpace: "nowrap" };
const link: React.CSSProperties = {
  minHeight: 32,
  padding: "0 2px",
  fontSize: 12,
  fontWeight: 600,
  color: "var(--ff-accent-dark)",
  background: "none",
  border: "none",
  cursor: "pointer",
  textDecoration: "underline",
  textUnderlineOffset: 2,
};

export default function BulletCoach({
  text,
  role,
  label,
  onReplace,
}: {
  /** The bullet as it stands in the box. */
  text: string;
  /** The job title of its role (sent with the bullet to the rewrite). */
  role: string;
  /** "Achievement 2": names the bullet for a screen reader. */
  label: string;
  /** Put this text in the box (the form writes it to the CV as if typed). */
  onReplace: (next: string) => void;
}) {
  const rewrite = useFixRewrite();
  const [stage, setStage] = useState<Stage>({ at: "idle" });
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const [chip, setChip] = useState<NumberChipId | null>(null);
  const [number, setNumber] = useState("");

  const current = text.trim();
  const nudge = bulletNudge(current);

  // A suggestion is about the line it was asked for. Once the person types
  // something else in the box, the suggestion is out of date and is dropped;
  // a replaced line keeps its Undo only while it still reads as accepted.
  if (stage.at === "proposal" && stage.original !== current) setStage({ at: "idle" });
  if (stage.at === "replaced" && stage.after !== current) setStage({ at: "idle" });

  const showing = Boolean(nudge);
  useEffect(() => {
    if (!showing || shownCounted) return;
    shownCounted = true;
    trackBulletCoach("nudge_shown", "none");
  }, [showing]);

  const run = async () => {
    if (!nudge) return;
    const original = current;
    setStage({ at: "loading" });
    trackBulletCoach("requested", nudge.fix);
    const out = await rewrite({ kind: nudge.fix, role: role.trim().slice(0, FIX_LIMITS.roleChars), bullet: original.slice(0, FIX_LIMITS.bulletChars) });
    if (out.kind === "rewrite") setStage({ at: "proposal", text: out.text, fills: [], editing: false, draft: out.text, original });
    else {
      trackBulletCoach(out.kind === "nothing" ? "nothing" : out.kind === "rate_limited" ? "rate_limited" : "error", nudge.fix);
      setStage({ at: "said", tone: out.kind === "nothing" ? "plain" : "warn", message: out.message, limit: out.kind === "rate_limited" });
    }
  };

  const start = () => {
    setChip(null);
    if (!hasConsent()) {
      setStage({ at: "consent" });
      return;
    }
    void run();
  };

  const accept = () => {
    if (stage.at !== "proposal") return;
    const after = resolvePlaceholders(stage.editing ? stage.draft : stage.text, stage.editing ? [] : stage.fills).trim();
    if (!after) return;
    trackBulletCoach(stage.editing ? "accepted_edited" : "accepted", nudge?.fix ?? "none");
    onReplace(after);
    setStage({ at: "replaced", before: stage.original, after });
  };

  const addNumber = () => {
    if (!chip) return;
    const next = withNumber(current, chip, number);
    if (next === current) return;
    trackBulletCoach("number_inserted", "metrics");
    onReplace(next);
    setChip(null);
    setNumber("");
  };

  if (stage.at === "replaced") {
    return (
      <div className="ff-bullet-coach" data-bullet-coach="replaced" role="status">
        <span>Replaced. Your line before: “{stage.before}”</span>{" "}
        <button
          type="button"
          style={link}
          data-coach-undo
          onClick={() => {
            trackBulletCoach("undone", "none");
            onReplace(stage.before);
            setStage({ at: "idle" });
          }}
        >
          Undo
        </button>
      </div>
    );
  }

  if (!nudge) return null;
  if (stage.at === "idle" && dismissedFor === nudge.kind) return null;

  return (
    <div className="ff-bullet-coach" data-bullet-coach={nudge.kind} aria-label={`Tip for ${label}`} role="group">
      <p className="ff-bullet-coach-line">
        <span data-coach-message>{nudge.message}</span>
        {stage.at === "idle" && (
          <button
            type="button"
            style={{ ...link, color: "var(--ff-muted)", marginLeft: 6 }}
            data-coach-dismiss
            aria-label={`Hide this tip for ${label}`}
            onClick={() => {
              trackBulletCoach("nudge_dismissed", nudge.fix);
              setDismissedFor(nudge.kind);
              setChip(null);
            }}
          >
            Hide tip
          </button>
        )}
      </p>

      {stage.at === "idle" && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6, alignItems: "center" }}>
          {AI_FIXES_ON && (
            <button type="button" className="cv-btn-accent-outline" style={small} data-coach-improve onClick={start}>
              Improve this bullet
            </button>
          )}
          {nudge.kind === "no_figure" &&
            NUMBER_CHIPS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="ff-chip-quiet"
                aria-pressed={chip === c.id}
                data-coach-chip={c.id}
                onClick={() => {
                  setChip(chip === c.id ? null : c.id);
                  setNumber("");
                }}
              >
                {c.label}
              </button>
            ))}
        </div>
      )}

      {stage.at === "idle" && chip && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, alignItems: "center" }} data-coach-number>
          <label style={{ fontSize: 12.5, color: "var(--ff-ink-2)" }}>
            Your number{" "}
            <input
              className="ff-number-fill"
              inputMode="decimal"
              autoFocus
              value={number}
              maxLength={12}
              placeholder="e.g. 40"
              aria-label={`Your number for ${label}`}
              onChange={(e) => setNumber(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addNumber();
                }
              }}
            />
          </label>
          <button type="button" className="cv-btn-secondary" style={small} data-coach-add-number onClick={addNumber}>
            Add to the line
          </button>
          <span className="ff-bullet-coach-preview" aria-live="polite">
            {cleanNumber(number) ? `It will read: “${withNumber(current, chip, number)}”` : "Type a number you can stand behind. Nothing is added without one."}
          </span>
        </div>
      )}

      {stage.at === "consent" && (
        <div className="ff-bullet-coach-card" data-coach-consent>
          <p style={{ margin: 0 }}>{FIX_DISCLOSURE.bullet}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            <button
              type="button"
              className="cv-btn-primary"
              style={small}
              onClick={() => {
                saveConsent();
                trackBulletCoach("consented", nudge.fix);
                void run();
              }}
            >
              Send it and rewrite
            </button>
            <button type="button" className="cv-btn-secondary" style={small} onClick={() => setStage({ at: "idle" })}>
              Not now
            </button>
          </div>
        </div>
      )}

      {stage.at === "loading" && (
        <p className="ff-bullet-coach-line" role="status" style={{ marginTop: 6 }}>
          Rewriting…
        </p>
      )}

      {stage.at === "said" && (
        <p className="ff-bullet-coach-line" role="status" style={{ marginTop: 6, color: stage.tone === "plain" ? "var(--ff-ink-2)" : "var(--ff-warn-ink, #8a5a00)" }} data-coach-said={stage.tone}>
          {stage.message}{" "}
          <button type="button" style={link} onClick={start}>
            Try again
          </button>
        </p>
      )}
      {/* The free rewrites are used up: a paid session, as an extra (both switches on only). */}
      {FIX_CREDITS_ON && stage.at === "said" && stage.limit && <FixSessionOffer busy={false} onStarted={start} />}

      {stage.at === "proposal" && (
        <div className="ff-bullet-coach-card" data-coach-proposal>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ff-accent-dark)" }}>Suggested</p>
          {stage.editing ? (
            <textarea
              className="cv-input cv-textarea"
              style={{ marginTop: 4 }}
              rows={3}
              aria-label="Edit the suggestion"
              value={stage.draft}
              onChange={(e) => setStage({ ...stage, draft: e.target.value })}
            />
          ) : (
            <>
              <p style={{ margin: "2px 0 0", fontSize: 14, lineHeight: 1.55, color: "var(--ff-ink)" }}>
                <NumberFills text={stage.text} fills={stage.fills} onChange={(fills) => setStage({ ...stage, fills })} />
              </p>
              {hasPlaceholder(stage.text) && <WithoutNumberNote text={stage.text} fills={stage.fills} />}
            </>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            <button type="button" className="cv-btn-primary" style={small} data-coach-accept onClick={accept}>
              Accept: replace my bullet
            </button>
            <button
              type="button"
              className="cv-btn-secondary"
              style={small}
              data-coach-edit
              onClick={() => setStage({ ...stage, editing: !stage.editing, draft: stage.editing ? stage.draft : resolvePlaceholders(stage.text, stage.fills) })}
            >
              {stage.editing ? "Back to the suggestion" : "Edit"}
            </button>
            <button
              type="button"
              className="cv-btn-secondary"
              style={small}
              data-coach-skip
              onClick={() => {
                trackBulletCoach("skipped", nudge.fix);
                setStage({ at: "idle" });
              }}
            >
              Skip
            </button>
          </div>
          <p className="ff-bullet-coach-preview" style={{ marginTop: 6 }}>
            Your line stays as it is until you press Accept. The AI may only reword what you wrote.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Examples for a first job (4B). Shown on the first role while it has a job
 * title and no bullet yet. Each is a sentence to edit, with "__" where a
 * figure would go: an example never states a figure.
 */
export function StarterBullets({ examples, roleLabel, onUse }: { examples: string[]; roleLabel: string; onUse: (text: string) => void }) {
  const [hidden, setHidden] = useState(false);
  if (hidden || examples.length === 0) return null;
  return (
    <div className="ff-bullet-coach-card" data-starter-bullets style={{ marginBottom: 10 }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--ff-ink)" }}>Not sure how to start? Examples for {roleLabel}</p>
      <p className="ff-bullet-coach-preview" style={{ margin: "2px 0 8px" }}>
        These are examples, not facts about you. Pick one, then change it to what you did and put your own number where it says “__”.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {examples.map((e) => (
          <button
            key={e}
            type="button"
            className="ff-quiet-row"
            data-starter
            onClick={() => {
              trackBulletCoach("starter_inserted", "none");
              onUse(e);
            }}
            style={{ textAlign: "left" }}
          >
            {e}
          </button>
        ))}
      </div>
      <button type="button" style={{ ...link, color: "var(--ff-muted)", marginTop: 6 }} data-starter-hide onClick={() => setHidden(true)}>
        Hide examples
      </button>
    </div>
  );
}
