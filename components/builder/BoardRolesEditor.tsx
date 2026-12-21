"use client";

import { useState } from "react";
import { useCvStore } from "../../lib/store/cvStore";
import { Field } from "../forms/Field";
import { Icon } from "./Icon";
import { createId } from "../../lib/utils/id";
import { emptyBoardRole, meaningfulBoard } from "../../lib/utils/board";
import { sanitizeCompanyNameLive, sanitizeJobTitleLive, sanitizePlainTextLive } from "../../lib/sanitize";
import { trackBoardAction } from "../../lib/analyticsEvents";
import type { CvBoardRole } from "../../lib/types/cv";

/** A CV rarely needs more; the list is capped so a slip cannot fill pages. */
const MAX_BOARD_ROLES = 8;
const MAX_BULLETS = 4;

/**
 * Board & Advisory roles (seniority layer, 2026-12): organisation, role,
 * dates and a few bullets. One quiet row on the Experience step that opens
 * on a tap, and is open from the start when the CV has seats or the person
 * said they are senior. Optional: it never blocks Continue and is never
 * listed as missing.
 *
 * Written straight to the store (`cv.board`), like the photo: the step's
 * form does not own it. Every template prints it under "Board & Advisory"
 * (lib/utils/board.ts).
 */
export const BoardRolesEditor = ({ openByDefault = false }: { openByDefault?: boolean }) => {
  const board = useCvStore((s) => s.data.board);
  const updateSection = useCvStore((s) => s.updateSection);
  const roles = board ?? [];
  const [openChoice, setOpenChoice] = useState<boolean | null>(null);
  const open = openChoice ?? (openByDefault || meaningfulBoard(roles).length > 0);

  const write = (next: CvBoardRole[]) => updateSection("board", next);
  const patch = (id: string, change: Partial<CvBoardRole>) => write(roles.map((r) => (r.id === id ? { ...r, ...change } : r)));
  const add = () => {
    if (roles.length >= MAX_BOARD_ROLES) return;
    write([...roles, emptyBoardRole(createId())]);
    trackBoardAction("added");
  };
  const remove = (id: string) => {
    write(roles.filter((r) => r.id !== id));
    trackBoardAction("removed");
  };

  return (
    <section data-testid="board-editor" aria-labelledby="board-editor-title">
      <button
        type="button"
        className="ff-quiet-row"
        aria-expanded={open}
        aria-controls="board-editor-panel"
        onClick={() => {
          if (!open) trackBoardAction("opened");
          setOpenChoice(!open);
        }}
      >
        <span id="board-editor-title">
          Board &amp; advisory roles <span className="ff-quiet-row-note">(optional — board seats, advisory or committee roles)</span>
        </span>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={15} />
      </button>
      {open && (
        <div id="board-editor-panel" style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 14 }}>
          {roles.map((r, i) => (
            <div
              key={r.id}
              data-testid="board-role"
              style={{ padding: 14, border: "1px solid var(--ff-line)", borderRadius: 12, background: "var(--ff-card)" }}
            >
              <div className="ff-board-grid">
                <Field label="Organisation">
                  <input
                    className="cv-input"
                    placeholder="e.g. a company, charity or industry body"
                    value={r.organisation}
                    onChange={(e) => patch(r.id, { organisation: sanitizeCompanyNameLive(e.target.value) })}
                  />
                </Field>
                <Field label="Role">
                  <input
                    className="cv-input"
                    placeholder="e.g. Non-Executive Director"
                    value={r.role}
                    onChange={(e) => patch(r.id, { role: sanitizeJobTitleLive(e.target.value) })}
                  />
                </Field>
                <Field label="Start" optional>
                  <input
                    className="cv-input"
                    placeholder="e.g. 2021"
                    value={r.startDate}
                    onChange={(e) => patch(r.id, { startDate: sanitizePlainTextLive(e.target.value).slice(0, 20) })}
                  />
                </Field>
                <Field label="End" optional>
                  <input
                    className="cv-input"
                    placeholder={r.isCurrent ? "Present" : "e.g. 2024"}
                    value={r.isCurrent ? "" : r.endDate}
                    disabled={r.isCurrent}
                    onChange={(e) => patch(r.id, { endDate: sanitizePlainTextLive(e.target.value).slice(0, 20) })}
                  />
                </Field>
              </div>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 10, minHeight: 32, fontSize: 13, color: "var(--ff-ink-2)" }}>
                <input
                  type="checkbox"
                  checked={r.isCurrent}
                  onChange={(e) => patch(r.id, { isCurrent: e.target.checked })}
                  style={{ accentColor: "var(--ff-accent)", width: 16, height: 16 }}
                />
                I hold this seat now
              </label>
              <div style={{ marginTop: 10 }}>
                <Field label="What you did there" optional hint={`One point per line, up to ${MAX_BULLETS}.`}>
                  <textarea
                    className="cv-input cv-textarea"
                    rows={3}
                    placeholder={"e.g. Chaired the audit committee\nAdvised on the regional expansion plan"}
                    value={(r.bullets ?? []).join("\n")}
                    onChange={(e) =>
                      patch(r.id, {
                        bullets: e.target.value
                          .split("\n")
                          .slice(0, MAX_BULLETS)
                          .map((b) => sanitizePlainTextLive(b).slice(0, 220)),
                      })
                    }
                  />
                </Field>
              </div>
              <div style={{ marginTop: 8, textAlign: "right" }}>
                <button
                  type="button"
                  className="cv-btn-ghost"
                  onClick={() => remove(r.id)}
                  aria-label={`Remove board role ${i + 1}${r.organisation ? `, ${r.organisation}` : ""}`}
                >
                  <Icon name="trash" size={13} /> Remove
                </button>
              </div>
            </div>
          ))}
          {roles.length < MAX_BOARD_ROLES && (
            <button type="button" className="cv-btn-ghost" onClick={add} data-testid="board-add">
              <Icon name="plus" size={13} /> Add a board or advisory role
            </button>
          )}
          <p className="ff-field-help">
            Printed on every template under &ldquo;Board &amp; Advisory&rdquo;, after your other sections. A seat with no
            organisation and no role prints nothing.
          </p>
        </div>
      )}
      <style>{`
        .ff-board-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
        @media (max-width: 900px) { .ff-board-grid { grid-template-columns: 1fr; } }
      `}</style>
    </section>
  );
};
