"use client";

import { useState } from "react";
import { useCvStore } from "@/lib/store/cvStore";
import { announceWrite } from "@/lib/externalWrite";
import { hasPlaceholder, resolvePlaceholders } from "@/lib/ai/placeholders";
import { NumberFills, WithoutNumberNote } from "@/components/ai/NumberFills";
import { useFixRewrite } from "@/hooks/useFixRewrite";
import { FIX_CREDITS_ON } from "@/lib/config/fixCredits";
import { FixSessionOffer } from "@/components/credits/FixSessionOffer";
import {
  FIX_CONSENT_KEY,
  FIX_DISCLOSURE,
  bulletRequest,
  bulletTargets,
  summaryRequest,
  type BulletTarget,
  type FixKind,
  type FixRequest,
} from "@/lib/fixRewrite/shared";
import { trackFixRewrite } from "@/lib/analyticsEvents";
import type { CvData } from "@/lib/types/cv";

/**
 * AI rewrites for the fix in hand (checker 3B, 2026-12-20). For a finding
 * about wording, the person's own bullets that the finding is about are
 * listed, each with "Rewrite with AI". A rewrite is a PROPOSAL: before and
 * after side by side, then Accept (replaces that line), Edit, or Skip. An
 * accepted line can be put back exactly with Undo.
 *
 * Before the first rewrite in a browser the screen says what is sent and
 * waits for a press. Nothing is sent before that press.
 */
const STORE_WRITE_MS = 350;

type Item = { key: string; original: string; request: FixRequest; label: string; write: (cv: CvData, text: string) => CvData; read: (cv: CvData) => string };

type Proposal =
  | { state: "loading" }
  | { state: "proposal"; text: string; fills: string[]; editing: boolean; draft: string }
  | { state: "said"; tone: "plain" | "warn"; message: string; limit?: boolean }
  | { state: "replaced"; before: string; after: string };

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

function itemsFor(cv: CvData, kind: FixKind): Item[] {
  if (kind === "summary") {
    const original = (cv.personal.summary ?? "").trim();
    return [
      {
        key: "summary",
        original,
        label: "Your summary",
        request: summaryRequest(cv),
        read: (c) => (c.personal.summary ?? "").trim(),
        write: (c, text) => ({ ...c, personal: { ...c.personal, summary: text } }),
      },
    ];
  }
  return bulletTargets(cv, kind).map((t: BulletTarget) => ({
    key: `${t.roleId}:${t.bulletIndex}`,
    original: t.text,
    label: t.role || "Role",
    request: bulletRequest(kind, t),
    read: (c) => (c.experience.find((e) => e.id === t.roleId)?.bullets?.[t.bulletIndex] ?? "").trim(),
    write: (c, text) => ({
      ...c,
      experience: c.experience.map((e) => (e.id === t.roleId ? { ...e, bullets: e.bullets.map((b, i) => (i === t.bulletIndex ? text : b)) } : e)),
    }),
  }));
}

export default function FixRewrites({ kind }: { kind: FixKind }) {
  const data = useCvStore((s) => s.data);
  const rewrite = useFixRewrite();
  const [byKey, setByKey] = useState<Record<string, Proposal>>({});
  // The key waiting for the consent press, when consent has not been given.
  const [asking, setAsking] = useState<string | null>(null);
  const set = (key: string, p: Proposal | null) =>
    setByKey((prev) => {
      const next = { ...prev };
      if (p) next[key] = p;
      else delete next[key];
      return next;
    });

  // A line that was replaced stays listed (with its Undo) although the
  // finding no longer applies to it.
  const live = itemsFor(data, kind);
  const which = kind === "summary" ? "summary" : "bullet";

  const run = async (item: Item) => {
    set(item.key, { state: "loading" });
    trackFixRewrite("requested", kind);
    const out = await rewrite(item.request);
    if (out.kind === "rewrite") {
      set(item.key, { state: "proposal", text: out.text, fills: [], editing: false, draft: out.text });
    } else {
      trackFixRewrite(out.kind === "nothing" ? "nothing" : out.kind === "rate_limited" ? "rate_limited" : "error", kind);
      set(item.key, { state: "said", tone: out.kind === "nothing" ? "plain" : "warn", message: out.message, limit: out.kind === "rate_limited" });
    }
  };

  const start = (item: Item) => {
    if (!hasConsent()) {
      setAsking(item.key);
      return;
    }
    void run(item);
  };

  /** Replace the line in the CV. Waits for a pending form write first. */
  const put = (item: Item, text: string, then: Proposal | null) => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    window.setTimeout(() => {
      const s = useCvStore.getState();
      const next = item.write(s.data, text);
      if (kind === "summary") s.updateSection("personal", next.personal);
      else s.updateSection("experience", next.experience);
      announceWrite();
      set(item.key, then);
    }, STORE_WRITE_MS);
  };

  if (live.length === 0 && Object.keys(byKey).length === 0) return null;

  // Replaced lines whose finding is now cleared are kept by key.
  // In the CV's own order, so a line stays where it is when it is accepted.
  const place = (key: string): number => {
    const [roleId, index] = key.split(":");
    return data.experience.findIndex((e) => e.id === roleId) * 1000 + Number(index ?? 0);
  };
  const keys = [...new Set([...live.map((i) => i.key), ...Object.keys(byKey)])].sort((a, b) => place(a) - place(b));
  const itemOf = (key: string) => live.find((i) => i.key === key);

  return (
    <div data-testid="fix-rewrites" className="mt-2 rounded-xl border border-[var(--ff-accent-ring)] bg-paper p-3">
      <p className="text-xs leading-relaxed text-slate-600" data-testid="fix-rewrites-disclosure">
        <strong className="text-slate-800">Reword with AI, one {which} at a time.</strong> {FIX_DISCLOSURE[which]} The AI may only reword what you wrote: it adds no
        figures, employers or dates. Nothing changes in your CV until you press Accept.
      </p>
      <ul className="mt-2 space-y-2">
        {keys.map((key) => {
          const item = itemOf(key);
          const p = byKey[key];
          return (
            <li key={key} data-fix-item={key} className="rounded-lg border border-line bg-paper-2 p-2.5 text-sm">
              {item && (!p || p.state !== "replaced") && (
                <>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
                  <p className="mt-0.5 leading-relaxed text-slate-800" data-fix-original>
                    {item.original || "(empty)"}
                  </p>
                </>
              )}

              {item && !p && asking !== key && (
                <button type="button" className="cv-btn-secondary mt-2" style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }} data-fix-rewrite onClick={() => start(item)}>
                  Rewrite with AI
                </button>
              )}

              {item && asking === key && (
                <div className="mt-2 rounded-lg border border-[var(--ff-accent-ring)] bg-paper p-2.5" data-testid="fix-consent">
                  <p className="text-xs leading-relaxed text-slate-700">{FIX_DISCLOSURE[which]}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="cv-btn-primary"
                      style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }}
                      onClick={() => {
                        saveConsent();
                        setAsking(null);
                        trackFixRewrite("consented", kind);
                        void run(item);
                      }}
                    >
                      Send it and rewrite
                    </button>
                    <button type="button" className="cv-btn-secondary" style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }} onClick={() => setAsking(null)}>
                      Not now
                    </button>
                  </div>
                </div>
              )}

              {p?.state === "loading" && <p className="mt-2 text-xs text-slate-600" role="status">Rewriting…</p>}

              {p?.state === "said" && (
                <div className="mt-2">
                  {/* An honest "no" in plain ink; a fault in amber. Never red. */}
                  <p role="status" className={`text-xs leading-relaxed ${p.tone === "plain" ? "text-slate-700" : "text-severity-review-text"}`} data-fix-said={p.tone}>
                    {p.message}
                  </p>
                  {item && (
                    <button type="button" className="mt-1 min-h-[36px] text-xs font-medium text-[var(--ff-accent-dark)] underline underline-offset-2" onClick={() => start(item)}>
                      Try again
                    </button>
                  )}
                  {/* The free rewrites are used up: a paid session, as an extra (both switches on only). */}
                  {FIX_CREDITS_ON && p.limit && item && <FixSessionOffer busy={false} onStarted={() => start(item)} />}
                </div>
              )}

              {item && p?.state === "proposal" && (
                <div className="mt-2 rounded-lg border border-[var(--ff-accent-ring)] bg-paper p-2.5" data-fix-proposal>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ff-accent-dark)]">Suggested</p>
                  {p.editing ? (
                    <textarea
                      className="cv-input cv-textarea mt-1"
                      rows={3}
                      aria-label="Edit the suggestion"
                      value={p.draft}
                      onChange={(e) => set(key, { ...p, draft: e.target.value })}
                    />
                  ) : (
                    <>
                      <p className="mt-0.5 leading-relaxed text-slate-900">
                        <NumberFills text={p.text} fills={p.fills} onChange={(fills) => set(key, { ...p, fills })} />
                      </p>
                      {hasPlaceholder(p.text) && <WithoutNumberNote text={p.text} fills={p.fills} />}
                    </>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="cv-btn-primary"
                      style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }}
                      data-fix-accept
                      onClick={() => {
                        const after = resolvePlaceholders(p.editing ? p.draft : p.text, p.editing ? [] : p.fills).trim();
                        if (!after) return;
                        trackFixRewrite(p.editing ? "accepted_edited" : "accepted", kind);
                        put(item, after, { state: "replaced", before: item.original, after });
                      }}
                    >
                      Accept: replace my {which}
                    </button>
                    <button type="button" className="cv-btn-secondary" style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }} data-fix-edit onClick={() => set(key, { ...p, editing: !p.editing, draft: p.editing ? p.draft : resolvePlaceholders(p.text, p.fills) })}>
                      {p.editing ? "Back to the suggestion" : "Edit"}
                    </button>
                    <button
                      type="button"
                      className="cv-btn-secondary"
                      style={{ minHeight: 40, padding: "0 14px", fontSize: 13 }}
                      data-fix-skip
                      onClick={() => {
                        trackFixRewrite("skipped", kind);
                        set(key, null);
                      }}
                    >
                      Skip
                    </button>
                  </div>
                </div>
              )}

              {p?.state === "replaced" && (
                <div data-fix-replaced>
                  <p className="text-xs leading-relaxed text-slate-700" role="status">
                    <strong>Replaced in your CV.</strong> It now reads: {p.after}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">Before: {p.before}</p>
                  <button
                    type="button"
                    className="mt-1 min-h-[36px] text-xs font-semibold text-[var(--ff-accent-dark)] underline underline-offset-2"
                    data-fix-undo
                    onClick={() => {
                      const cv = useCvStore.getState().data;
                      // Undo puts back the exact line, and only while the line is
                      // still the one that was accepted: a later edit is never lost.
                      const holder = undoTarget(cv, kind, key, p.after);
                      if (!holder) {
                        set(key, { state: "said", tone: "plain", message: "This line has been changed since, so it was left as it is now." });
                        return;
                      }
                      trackFixRewrite("undone", kind);
                      put(holder, p.before, null);
                    }}
                  >
                    Undo
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The place an accepted line sits now, if it still reads as accepted. */
function undoTarget(cv: CvData, kind: FixKind, key: string, after: string): Item | null {
  if (kind === "summary") {
    if ((cv.personal.summary ?? "").trim() !== after) return null;
    return { key, original: after, label: "", request: summaryRequest(cv), read: (c) => (c.personal.summary ?? "").trim(), write: (c, text) => ({ ...c, personal: { ...c.personal, summary: text } }) };
  }
  const [roleId, index] = key.split(":");
  const bulletIndex = Number(index);
  const role = cv.experience.find((e) => e.id === roleId);
  if (!role || (role.bullets?.[bulletIndex] ?? "").trim() !== after) return null;
  return {
    key,
    original: after,
    label: "",
    request: summaryRequest(cv),
    read: (c) => (c.experience.find((e) => e.id === roleId)?.bullets?.[bulletIndex] ?? "").trim(),
    write: (c, text) => ({ ...c, experience: c.experience.map((e) => (e.id === roleId ? { ...e, bullets: e.bullets.map((b, i) => (i === bulletIndex ? text : b)) } : e)) }),
  };
}
