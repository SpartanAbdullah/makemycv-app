"use client";

/**
 * Skills step — rebuilt 2026-08-25 around EVIDENCE rather than self-assessment.
 *
 * The old step answered "which skills am I good at": a blank input, a
 * suggestion tray, a self-rated proficiency field. Research across competitor
 * products, ATS vendor docs and ~4,400 archived Reddit posts found the question
 * that actually freezes people is different — "which of these matter for THIS
 * job, and can I defend it in the room" — and named three frictions:
 *
 *   1. NAMING      they know what they DID, not what it is CALLED
 *   2. ENTITLEMENT "am I allowed to claim this?" — no product gives the doubt
 *                  anywhere to live, so it resolves to claim-or-abandon
 *   3. RELEVANCE   which two or three actually decide the application
 *
 * What changed here, and why:
 *   * The blank box becomes a SEARCH that understands plain language. Typing
 *     "visa paperwork" returns "Amer (GDRFA Dubai)" and says why. (friction 1)
 *   * Arrival leads with what the CV ALREADY PROVES but the list is missing —
 *     the app speaks first, so a tired applicant is not asked to produce a word
 *     before seeing anything. (frictions 1 + 2)
 *   * Every chip carries its evidence state, and tapping it cites the user's
 *     own line. Copy describes the DOCUMENT, never the person. (friction 2)
 *   * Suggestions are split must-tier vs the rest. (friction 3)
 *   * Adding a LICENCE asks for confirmation first — the one category where a
 *     wrong claim is checkable, and a knockout question on UAE application
 *     forms.
 *
 * Retired deliberately:
 *   * The proficiency field. It was written as "intermediate" on every skill
 *     and rendered nowhere — dead data. No ATS normalises hard-skill levels,
 *     and recruiters read self-ratings as a red flag. CvSkill.level stays in
 *     the schema for saved CVs; this step no longer writes it.
 *   * The "Add as General/Technical" pre-toggle — a mode you had to set BEFORE
 *     typing, and could only undo by deleting the skill. Category is now
 *     derived from what the thing IS (categoryFor) when a suggestion is
 *     picked. Since 2026-11-28 (backlog F4, a user asked for software skills
 *     to stand apart) the user can change it AFTER adding, typed skills
 *     included: the open chip's panel has a General / Technical switch, and
 *     a technical chip carries a small "tech" tag. Every template prints
 *     technical skills under their own heading.
 *   * The 10-20 ATS counter. Term CHOICE beats term COUNT, and a count nudges
 *     padding. Replaced by a mirror of the first three skills, which is what a
 *     recruiter's two seconds actually contains.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { skillsSchema } from "../../../lib/schemas/cvSchemas";
import { useCvStore } from "../../../lib/store/cvStore";
import { createId } from "../../../lib/utils/id";
import { NavigationButtons } from "../NavigationButtons";
import { StepHeader } from "../StepHeader";
import { useAIImprove } from "../../../hooks/useAIImprove";
import { AIResultsModal } from "../../AIResultsModal";
import { sanitizeSkill, sanitizeSkillLive } from "../../../lib/sanitize";
import { ROLE_FAMILY_LABELS } from "../../../lib/data/roleFamily";
import { canTailorByDomain } from "../../../lib/utils/entitlements";
import { DomainChip } from "../DomainChip";
import { isCredentialTerm } from "../../../lib/data/domainSkills";
import {
  arrivalSuggestions,
  categoryFor,
  needsCredentialGuard,
  searchSkills,
  type SearchResult,
  type Suggestion,
} from "../../../lib/skills/suggest";
import { describeEvidence, type SkillStatus } from "../../../lib/skills/evidence";
import { planPastedSkills, type PastePlan } from "../../../lib/skills/paste";
import {
  NO_HIGHLIGHT,
  moveHighlight,
  pickableResults,
  resolveEnter,
} from "../../../lib/skills/enterKey";
import {
  getSetAsideServerSnapshot,
  getSetAsideSnapshot,
  parkSkill,
  restoreSkill,
  subscribeSetAside,
} from "../../../lib/skills/setAside";
import { Icon } from "../Icon";
import { AiDisclosure } from "../AiDisclosure";
import type { CvSkill } from "../../../lib/types/cv";

type SkillsForm = { skills: CvSkill[] };

/**
 * The ONE place a skill object is rebuilt.
 *
 * The old step repeated this shape in six handlers, each picking fields by
 * hand — so any field not listed was silently dropped on the next reorder.
 * Centralised so that class of bug cannot come back.
 */
const toCvSkill = (s: {
  id: string;
  name: string;
  category?: "technical" | "general";
}): CvSkill => ({
  id: s.id,
  name: s.name,
  ...(s.category ? { category: s.category } : {}),
});

const norm = (s: string) => s.trim().toLowerCase();

/* ── State presentation ──────────────────────────────────────────────────────
 * A 6px dot, never a colour-coded warning. "claimed" is deliberately neutral:
 * fourteen amber chips reads as fourteen accusations, and the state is not an
 * accusation — it is a fact about the document.
 */
const DOT: Record<SkillStatus, { bg: string; border: string }> = {
  evidenced: { bg: "var(--ff-accent)", border: "var(--ff-accent)" },
  claimed: { bg: "transparent", border: "var(--ff-line-strong)" },
  unlisted: { bg: "var(--ff-accent)", border: "var(--ff-accent)" },
  absent: { bg: "transparent", border: "var(--ff-line-strong)" },
};

const StateDot = ({ status }: { status: SkillStatus }) => (
  <span
    aria-hidden="true"
    style={{
      width: 6,
      height: 6,
      borderRadius: "50%",
      flexShrink: 0,
      background: DOT[status].bg,
      border: `1.5px solid ${DOT[status].border}`,
      boxSizing: "content-box",
    }}
  />
);

const SECTION_LABEL: React.CSSProperties = {
  fontFamily: "var(--font-body)",
  fontSize: 10,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "var(--ff-muted)",
  marginBottom: 8,
};

export const SkillsStep = ({
  onNext,
  onBack,
  onSkip,
}: {
  onNext: () => void;
  onBack: () => void;
  /** Same escape Experience and Education have (detail sweep F09): Continue
   *  needs one skill, and this was the only step after the first with no
   *  way past it. The Review step and the export dialog still say a skill
   *  is missing. */
  onSkip?: () => void;
}) => {
  const data = useCvStore((state) => state.data);
  const domain = useCvStore((state) => state.data.settings.domain);
  const updateSection = useCvStore((state) => state.updateSection);
  const jdTarget = useCvStore((state) => state.jdTarget);
  const setJdTarget = useCvStore((state) => state.setJdTarget);

  const [query, setQuery] = useState("");
  // Which suggestion the arrow keys have landed on; -1 = none, so Enter adds
  // the typed text as written (lib/skills/enterKey.ts, backlog E7).
  const [highlighted, setHighlighted] = useState(NO_HIGHLIGHT);
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);
  const [openChipId, setOpenChipId] = useState<string | null>(null);
  const [pendingCredential, setPendingCredential] = useState<Suggestion | null>(null);
  const [pasteReport, setPasteReport] = useState<PastePlan | null>(null);
  // Where the report above came from, so its first line names the right
  // thing: a pasted list, or AI suggestions that included a licence.
  const [reportSource, setReportSource] = useState<"paste" | "ai">("paste");
  const [alsoCommonOpen, setAlsoCommonOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [setAsideOpen, setSetAsideOpen] = useState(false);
  // localStorage is not reactive. useSyncExternalStore is the supported way to
  // read it: no setState inside an effect (which cascades renders), no manual
  // refresh after each mutation, and the server snapshot is empty so hydration
  // matches.
  const setAside = useSyncExternalStore(
    subscribeSetAside,
    getSetAsideSnapshot,
    getSetAsideServerSnapshot,
  );

  const {
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<SkillsForm>({
    resolver: zodResolver(skillsSchema),
    defaultValues: { skills: data.skills },
  });

  const { fields, replace } = useFieldArray({
    control,
    name: "skills",
    keyName: "fieldKey",
  });

  /* ── Form ← store ──
   * Only the inbound direction needs an effect. The old step ALSO ran a
   * debounced watch() subscription to push form changes back to the store,
   * because skill names used to be editable in place. Nothing on this step
   * edits the array except our own handlers now, so writeSkills() writes both
   * sides directly and the subscription is gone — which removes the debounce,
   * the serialized-snapshot guard, and the React Compiler bailout that
   * watch() forces on the whole component.
   */
  useEffect(() => {
    if (!isDirty) reset({ skills: data.skills });
  }, [data.skills, reset, isDirty]);

  /* ── Suggestions ──────────────────────────────────────────────────────────
   * Computed against a LIVE CV: the store's data with the form's current skill
   * list spliced in. The store write is debounced 250ms, so reading skills from
   * it would leave a just-added skill still showing as a suggestion.
   */
  const liveCv = useMemo(
    () => ({ ...data, skills: fields.map(toCvSkill) }),
    [data, fields],
  );

  const arrival = useMemo(
    () => arrivalSuggestions(liveCv, domain, { jd: jdTarget?.requirements ?? null }),
    [liveCv, domain, jdTarget],
  );

  const results = useMemo(
    () =>
      query.trim().length >= 2
        ? searchSkills(query, liveCv, domain, 8, jdTarget?.requirements ?? null)
        : [],
    [query, liveCv, domain, jdTarget],
  );
  /** The rows a highlight can land on (alreadyHave rows are notes). */
  const options = useMemo(() => pickableResults(results), [results]);
  const activeIndex = highlighted < options.length ? highlighted : NO_HIGHLIGHT;
  const optionId = (i: number) => `skill-option-${i}`;

  /* ── Writes ──
   * Every mutation goes through here, and it updates BOTH the form (so the
   * UI re-renders) and the store (so the live preview and the score follow).
   */
  const writeSkills = (next: CvSkill[]) => {
    replace(next);
    updateSection("skills", next);
  };

  const addSkill = (
    name: string,
    opts: { category?: "technical" | "general" } = {},
  ) => {
    const trimmed = sanitizeSkill(name).trim();
    if (!trimmed) return false;
    if (fields.some((f) => norm(f.name) === norm(trimmed))) {
      setDuplicateOf(trimmed);
      return false;
    }
    writeSkills([
      ...fields.map(toCvSkill),
      { id: createId(), name: trimmed, ...(opts.category ? { category: opts.category } : {}) },
    ]);
    setDuplicateOf(null);
    return true;
  };

  /**
   * Paste a LIST ("Excel, SAP, Negotiation", or lines from an old CV) and get
   * separate skills. Without this the box strips the commas and line breaks
   * and adds one skill named "Excel SAP Negotiation". A single term is left to
   * paste normally. One write for the whole batch — addSkill per piece would
   * read a stale `fields` after the first.
   */
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const plan = planPastedSkills(
      e.clipboardData.getData("text"),
      fields.map((f) => f.name),
    );
    if (!plan) return;
    e.preventDefault();
    if (plan.add.length > 0) {
      writeSkills([
        ...fields.map(toCvSkill),
        ...plan.add.map((s) => ({ id: createId(), ...s })),
      ]);
    }
    setDuplicateOf(null);
    setQuery("");
    setReportSource("paste");
    setPasteReport(plan);
  };

  /** Pasted licences still on offer — one drops off once it is confirmed. */
  const pastedCredentialsLeft = pasteReport
    ? pasteReport.credentials.filter(
        (c) => !fields.some((f) => norm(f.name) === norm(c.name)),
      )
    : [];

  /** Route an add through the licence guard when the entry is a credential. */
  const addSuggestion = (s: Suggestion) => {
    if (needsCredentialGuard(s)) {
      setPendingCredential(s);
      return;
    }
    if (addSkill(s.name, { category: categoryFor(s) })) setQuery("");
  };

  const confirmCredential = () => {
    if (!pendingCredential) return;
    addSkill(pendingCredential.name, { category: categoryFor(pendingCredential) });
    setPendingCredential(null);
    setQuery("");
  };

  const removeSkill = (id: string) => {
    writeSkills(fields.filter((f) => f.id !== id).map(toCvSkill));
    if (openChipId === id) setOpenChipId(null);
  };

  /**
   * Park a skill: take it OUT of the document, remember the name.
   *
   * Removing rather than flagging is what makes "not printed" a guarantee
   * instead of a filter someone has to remember in a dozen render paths —
   * see the header of lib/skills/setAside.ts.
   */
  const setAsideSkill = (id: string, name: string) => {
    parkSkill(name);
    removeSkill(id);
  };

  const putBack = (name: string) => {
    restoreSkill(name);
    addSkill(name);
  };

  /**
   * File a skill under General or Technical (backlog F4). Templates print
   * technical skills under their own heading; categoryFor only sets the
   * starting value when a suggestion is picked, and a typed skill starts
   * general. The choice is the user's, in the open chip's panel.
   */
  const setSkillCategory = (id: string, category: "technical" | "general") => {
    writeSkills(fields.map((f) => toCvSkill(f.id === id ? { ...f, category } : f)));
  };

  const moveSkill = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= fields.length) return;
    const items = fields.map(toCvSkill);
    const [moved] = items.splice(index, 1);
    items.splice(target, 0, moved);
    writeSkills(items);
  };

  /* ── AI suggest (retained, demoted from hero to footer) ── */
  const {
    improve,
    results: aiResults,
    isLoading: aiLoading,
    error: aiError,
    clearResults: aiClear,
  } = useAIImprove();

  const fireAISuggest = () => {
    const store = useCvStore.getState().data;
    setAiModalOpen(true);
    aiClear();
    improve({
      type: "skills",
      domain: store.settings.domain,
      headline: store.personal.headline,
      experienceRoles: store.experience.map((r) => ({
        title: r.role,
        company: r.company,
        bullets: r.bullets.filter(Boolean),
      })),
      existingSkills: fields.map((f) => f.name),
    });
  };

  const handleApplySkills = (selected: string[]) => {
    const existing = new Set(fields.map((f) => norm(f.name)));
    const fresh = selected.filter((name) => !existing.has(norm(name)));
    // The prompt tells the model never to suggest licences, but a prompt is a
    // request, not a guarantee. Anything the bank knows as a credential is
    // held back and offered through the same "I hold it" guard as a typed or
    // pasted one, instead of landing on the CV with the rest (audit 2026-11 A2).
    const credentials = fresh.filter(isCredentialTerm);
    const additions = fresh
      .filter((name) => !isCredentialTerm(name))
      .map((name) => ({ id: createId(), name }));
    writeSkills([...fields.map(toCvSkill), ...additions]);
    if (credentials.length > 0) {
      setReportSource("ai");
      setPasteReport({
        add: additions.map((a) => ({ name: a.name })),
        credentials: credentials.map((name) => ({ name })),
        duplicates: [],
        tooLong: [],
        overLimit: [],
      });
    }
    setAiModalOpen(false);
    aiClear();
  };

  const domainLabel = domain && domain !== "generic" ? ROLE_FAMILY_LABELS[domain] : null;
  const firstThree = fields.slice(0, 3).map((f) => f.name);

  /** The chip whose detail panel is open, with everything that panel needs. */
  const openChip = useMemo(() => {
    if (!openChipId) return null;
    const index = fields.findIndex((f) => f.id === openChipId);
    if (index < 0) return null;
    return { field: fields[index], index, state: arrival.listed.get(openChipId) };
  }, [openChipId, fields, arrival.listed]);

  /* ── Suggestion chip ── */
  const SuggestionChip = ({ s }: { s: Suggestion }) => (
    <button
      type="button"
      onClick={() => addSuggestion(s)}
      className="ff-hit-target"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "7px 12px",
        borderRadius: 999,
        background: s.tier === "must" ? "var(--ff-accent-soft)" : "var(--ff-card)",
        border:
          s.tier === "must"
            ? "1px solid var(--ff-accent)"
            : "1px dashed var(--ff-line-strong)",
        color: s.tier === "must" ? "var(--ff-accent)" : "var(--ff-ink-2)",
        fontSize: 13,
        fontFamily: "var(--font-body)",
        fontWeight: s.tier === "must" ? 600 : 500,
        cursor: "pointer",
      }}
    >
      <Icon name={s.inJd || s.tier === "must" ? "star" : "plus"} size={11} />
      {s.name}
    </button>
  );

  return (
    <form
      onSubmit={handleSubmit(onNext)}
      style={{ display: "flex", flexDirection: "column", gap: 22 }}
    >
      <StepHeader stepId="skills" />
      <section className="cv-step-card">
        {/* ── Search: the hero. Accepts plain language, not just the CV word. ── */}
        <div style={{ position: "relative" }}>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ position: "relative", flex: 1 }}>
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--ff-muted)",
                  display: "inline-flex",
                  pointerEvents: "none",
                }}
              >
                <Icon name="search" size={14} />
              </span>
              <input
                type="text"
                className="cv-input"
                style={{ width: "100%", paddingLeft: 34 }}
                data-fix-field="skills"
                placeholder="Search a skill — or describe what you do"
                aria-label="Search skills, or describe what you do"
                autoComplete="off"
                spellCheck={false}
                value={query}
                aria-controls={query.trim().length >= 2 ? "skill-suggestions" : undefined}
                aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
                onChange={(e) => {
                  setQuery(sanitizeSkillLive(e.target.value));
                  setHighlighted(NO_HIGHLIGHT);
                  setDuplicateOf(null);
                }}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  // Enter adds what was TYPED. A suggestion is only taken when
                  // the arrow keys highlighted it — never substituted silently
                  // (backlog E7, QA D4).
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    if (options.length === 0) return;
                    e.preventDefault();
                    setHighlighted(moveHighlight(activeIndex, e.key === "ArrowDown" ? 1 : -1, options.length));
                    return;
                  }
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const action = resolveEnter(query, results, activeIndex);
                    if (action.kind === "suggestion") addSuggestion(action.suggestion);
                    else if (action.kind === "typed" && addSkill(action.name)) setQuery("");
                    setHighlighted(NO_HIGHLIGHT);
                  }
                  if (e.key === "Escape") {
                    setQuery("");
                    setHighlighted(NO_HIGHLIGHT);
                  }
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (addSkill(query)) setQuery("");
              }}
              className="cv-btn-primary cv-btn--input-h"
              disabled={query.trim().length === 0}
            >
              Add
            </button>
          </div>

          <p style={{ marginTop: 6, fontSize: 11.5, color: "var(--ff-faint)" }}>
            Not sure of the word? Try what you actually do — &ldquo;visa paperwork&rdquo;,
            &ldquo;angry customers&rdquo;, &ldquo;filling shelves&rdquo;. Or paste the
            skills list from your old CV — each one is added separately.
          </p>

          {duplicateOf && (
            <p style={{ marginTop: 8, fontSize: 12, color: "var(--ff-warn)", fontWeight: 500 }}>
              {duplicateOf} is already on your list.
            </p>
          )}

          {/* What a pasted list did — every piece is accounted for, nothing
              dropped silently. Licences wait for their own "I hold it". */}
          {pasteReport && (
            <div
              role="status"
              style={{
                marginTop: 10,
                padding: "10px 12px",
                borderRadius: 12,
                background: "var(--ff-sunken)",
                fontSize: 12.5,
                color: "var(--ff-ink-2)",
                position: "relative",
              }}
            >
              <button
                type="button"
                onClick={() => setPasteReport(null)}
                aria-label="Dismiss"
                className="ff-hit-target"
                style={{
                  position: "absolute",
                  top: 6,
                  right: 6,
                  background: "none",
                  border: "none",
                  padding: 4,
                  color: "var(--ff-muted)",
                  cursor: "pointer",
                  lineHeight: 0,
                }}
              >
                <Icon name="x" size={12} />
              </button>
              <p style={{ margin: 0, paddingRight: 24, fontWeight: 600, color: "var(--ff-ink)" }}>
                {pasteReport.add.length > 0
                  ? `Added ${pasteReport.add.length} skill${pasteReport.add.length === 1 ? "" : "s"} from ${
                      reportSource === "ai" ? "the AI suggestions" : "your paste"
                    }.`
                  : reportSource === "ai"
                    ? "No skills added from the AI suggestions yet."
                    : "Nothing new to add from your paste."}
              </p>
              {pasteReport.duplicates.length > 0 && (
                <p style={{ margin: "4px 0 0" }}>
                  Already on your list:{" "}
                  {pasteReport.duplicates
                    .map((d) => (d.as ? `${d.name} (as ${d.as})` : d.name))
                    .join(", ")}
                </p>
              )}
              {pasteReport.tooLong.length > 0 && (
                <p style={{ margin: "4px 0 0" }}>
                  Skipped {pasteReport.tooLong.length} line
                  {pasteReport.tooLong.length === 1 ? "" : "s"} too long to be a skill name
                  — search for the skill instead.
                </p>
              )}
              {pasteReport.overLimit.length > 0 && (
                <p style={{ margin: "4px 0 0" }}>
                  {pasteReport.overLimit.length} more not added — paste them in a
                  second batch: {pasteReport.overLimit.join(", ")}
                </p>
              )}
              {pastedCredentialsLeft.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <p style={{ margin: "0 0 6px" }}>
                    Licences need a yes first — tap to confirm each:
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {pastedCredentialsLeft.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() =>
                          addSuggestion({
                            name: c.name,
                            source: "bank",
                            kind: "credential",
                            status: "absent",
                            evidence: null,
                          })
                        }
                        className="cv-btn-secondary cv-btn--sm"
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Results */}
          {query.trim().length >= 2 && (
            <div
              id="skill-suggestions"
              role="listbox"
              aria-label="Skill suggestions"
              style={{
                marginTop: 10,
                border: "1px solid var(--ff-line)",
                borderRadius: 12,
                overflow: "hidden",
                background: "var(--ff-card)",
              }}
            >
              {results.length === 0 && (
                <p style={{ padding: "14px 14px", fontSize: 13, color: "var(--ff-muted)", margin: 0 }}>
                  Nothing in our list matches that — you can still add it as you wrote it.
                </p>
              )}

              {results.map((r: SearchResult) => {
                if (r.alreadyHave) {
                  return (
                    <p
                      key={r.name}
                      style={{
                        margin: 0,
                        padding: "10px 14px",
                        fontSize: 12,
                        color: "var(--ff-muted)",
                        borderBottom: "1px solid var(--ff-line)",
                      }}
                    >
                      You already have <strong style={{ fontWeight: 600 }}>{r.name}</strong>.
                    </p>
                  );
                }
                const optionIndex = options.indexOf(r);
                const active = optionIndex === activeIndex;
                return (
                  <button
                    key={r.name}
                    id={optionId(optionIndex)}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => addSuggestion(r)}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "11px 14px",
                      minHeight: 44,
                      background: active ? "var(--ff-accent-soft)" : "transparent",
                      boxShadow: active ? "inset 3px 0 0 var(--ff-accent)" : undefined,
                      border: "none",
                      borderBottom: "1px solid var(--ff-line)",
                      cursor: "pointer",
                      fontFamily: "var(--font-body)",
                    }}
                  >
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                        fontSize: 14,
                        fontWeight: 600,
                        color: "var(--ff-ink)",
                      }}
                    >
                      {r.tier === "must" && (
                        <Icon name="star" size={11} aria-hidden="true" />
                      )}
                      {r.name}
                    </span>
                    {r.viaPhrase && (
                      <span
                        style={{ display: "block", marginTop: 2, fontSize: 12, color: "var(--ff-muted)" }}
                      >
                        the usual CV term for &ldquo;{r.viaPhrase}&rdquo;
                      </span>
                    )}
                    {r.status === "unlisted" && r.evidence && (
                      <span
                        style={{
                          display: "block",
                          marginTop: 2,
                          fontSize: 12,
                          color: "var(--ff-accent-dark)",
                          fontWeight: 500,
                        }}
                      >
                        Already in your CV — {describeEvidence(r.evidence)}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Always available: add exactly what they typed. */}
              <button
                type="button"
                onClick={() => {
                  if (addSkill(query)) setQuery("");
                }}
                style={{
                  width: "100%",
                  textAlign: "left",
                  padding: "11px 14px",
                  minHeight: 44,
                  background: "var(--ff-sunken)",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 13,
                  color: "var(--ff-ink-2)",
                  fontFamily: "var(--font-body)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <span>Add &ldquo;{query.trim()}&rdquo; as written</span>
                {/* Enter adds the typed text unless an arrow key picked a row. */}
                <span aria-hidden="true" style={{ fontSize: 11, color: "var(--ff-muted)", whiteSpace: "nowrap" }}>
                  {activeIndex < 0 ? "Enter ↵" : "↑ for as written"}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* ── Licence guard ─────────────────────────────────────────────────
            The one category where a wrong claim is checkable against a
            register, and a knockout question on UAE application forms. */}
        {pendingCredential && (
          <div
            style={{
              marginTop: 12,
              padding: 14,
              borderRadius: 12,
              background: "var(--ff-warn-soft)",
            }}
          >
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--ff-ink)" }}>
              {pendingCredential.name}
            </p>
            <p style={{ margin: "4px 0 10px", fontSize: 12.5, color: "var(--ff-ink-2)" }}>
              This is a licence or certification. Only add it if you hold it, or it is
              genuinely in process — employers verify these.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                type="button"
                onClick={confirmCredential}
                className="cv-btn-primary cv-btn--sm"
              >
                I hold it
              </button>
              <button
                type="button"
                onClick={() => setPendingCredential(null)}
                className="cv-btn-secondary cv-btn--sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ── What we are ranking against ───────────────────────────────────
            Never rank silently against a job the user analysed weeks ago. The
            label names it and offers one tap to stop — the alternative is
            suggestions quietly shaped by something invisible. */}
        {jdTarget && (
          <div
            style={{
              marginTop: 14,
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              fontSize: 12,
              color: "var(--ff-muted)",
            }}
          >
            <span>
              Ranked against{" "}
              <strong style={{ color: "var(--ff-ink-2)", fontWeight: 600 }}>
                {jdTarget.jobTitle || "the job you analysed"}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setJdTarget(null)}
              className="ff-hit-target"
              style={{
                background: "none",
                border: "none",
                padding: "6px 0",
                font: "inherit",
                fontSize: 12,
                color: "var(--ff-muted)",
                textDecoration: "underline",
                cursor: "pointer",
              }}
            >
              Stop using it
            </button>
          </div>
        )}

        {/* ── Arrival: what the CV already proves ───────────────────────────
            The app speaks first. Highest-value thing we can show — the user
            already wrote the proof and only lacked the word. */}
        {arrival.alreadyShown.length > 0 && (
          <div
            style={{
              marginTop: 16,
              padding: 14,
              borderRadius: 12,
              background: "var(--ff-accent-soft)",
            }}
          >
            <p
              style={{
                margin: 0,
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 13,
                fontWeight: 600,
                color: "var(--ff-accent-dark)",
              }}
            >
              <Icon name="lightbulb" size={13} aria-hidden="true" />
              Already in your CV — not on your list
            </p>
            <p style={{ margin: "3px 0 10px", fontSize: 12, color: "var(--ff-ink-2)" }}>
              You have written the proof for these. They just need naming.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {arrival.alreadyShown.map((s) => (
                <div
                  key={s.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    background: "var(--ff-card)",
                    borderRadius: 10,
                    padding: "10px 12px",
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 13.5, fontWeight: 600, color: "var(--ff-ink)" }}>
                      {s.name}
                    </span>
                    {s.evidence && (
                      <span style={{ display: "block", fontSize: 12, color: "var(--ff-muted)" }}>
                        Shown in {describeEvidence(s.evidence)}
                        {norm(s.evidence.matchedTerm) !== norm(s.name) && (
                          <> — you wrote it as &ldquo;{s.evidence.matchedTerm}&rdquo;</>
                        )}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => addSuggestion(s)}
                    className="cv-btn-primary cv-btn--sm"
                    style={{ flexShrink: 0 }}
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── The user's list ── */}
        <div style={{ marginTop: 18 }}>
          <p style={SECTION_LABEL}>Your skills{fields.length > 0 ? ` · ${fields.length}` : ""}</p>
          {fields.length === 0 ? (
            <p style={{ padding: "18px 0", textAlign: "center", fontSize: 13, color: "var(--ff-faint)" }}>
              Nothing yet. Search above, or tap a suggestion below.
            </p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {fields.map((field, i) => {
                const state = arrival.listed.get(field.id);
                const status: SkillStatus = state?.status ?? "absent";
                const open = openChipId === field.id;
                return (
                  <span
                    key={field.fieldKey}
                    className="cv-skill-chip"
                    style={{
                      background: status === "evidenced" ? "var(--ff-accent-soft)" : "var(--ff-card)",
                      borderColor:
                        status === "evidenced" ? "rgba(14,124,74,0.18)" : "var(--ff-line-strong)",
                      color: status === "evidenced" ? "var(--ff-accent-dark)" : "var(--ff-ink-2)",
                    }}
                  >
                    {arrival.evidenceUsable && <StateDot status={status} />}
                    <button
                      type="button"
                      onClick={() => setOpenChipId(open ? null : field.id)}
                      aria-expanded={open}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        font: "inherit",
                        color: "inherit",
                        cursor: "pointer",
                      }}
                    >
                      {field.name}
                      {field.category === "technical" && (
                        <span className="cv-skill-chip-tag">tech</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSkill(field.id)}
                      className="cv-skill-chip-remove"
                      aria-label={`Remove ${field.name}`}
                    >
                      {"×"}
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Detail for the open chip, rendered BELOW the cluster rather than
              inside the chip: .cv-skill-chip is inline-flex, so a full-width
              child squeezed the skill name onto two lines. */}
          {openChip && (
            <div
              style={{
                marginTop: 10,
                padding: "10px 12px",
                borderRadius: 10,
                background: "var(--ff-sunken)",
                fontSize: 12,
                color: "var(--ff-muted)",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span style={{ flex: "1 1 220px", minWidth: 0 }}>
                <strong style={{ color: "var(--ff-ink-2)", fontWeight: 600 }}>
                  {openChip.field.name}
                </strong>
                {" — "}
                {/* Copy describes the DOCUMENT, never the person. True
                    regardless of how much the literal matcher happens to
                    catch; "you haven't shown this" would not be. */}
                {openChip.state?.evidence
                  ? `shown in ${describeEvidence(openChip.state.evidence)}.`
                  : arrival.evidenceUsable
                    ? "this word doesn't appear anywhere else in your CV."
                    : "on your list."}
              </span>
              {/* General / Technical (backlog F4): where the CV lists it. A
                  labelled pair of toggle buttons, not a select, so both
                  options are visible and one tap switches. */}
              <span
                role="group"
                aria-label={`List ${openChip.field.name} under`}
                style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
              >
                <span aria-hidden="true">List under</span>
                <span className="cv-skill-kind">
                  {(["general", "technical"] as const).map((kind) => {
                    const active =
                      kind === "technical"
                        ? openChip.field.category === "technical"
                        : openChip.field.category !== "technical";
                    return (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (!active) setSkillCategory(openChip.field.id, kind);
                        }}
                        className="cv-skill-kind-seg ff-hit-target-v"
                      >
                        {kind === "technical" ? "Technical" : "General"}
                      </button>
                    );
                  })}
                </span>
              </span>
              {/* The doubt gets somewhere to go that is neither a claim nor a
                  deletion. Equal weight to the other actions. */}
              <button
                type="button"
                onClick={() => setAsideSkill(openChip.field.id, openChip.field.name)}
                className="ff-hit-target"
                style={{
                  background: "none",
                  border: "none",
                  padding: "6px 0",
                  font: "inherit",
                  fontSize: 12,
                  color: "var(--ff-muted)",
                  textDecoration: "underline",
                  cursor: "pointer",
                }}
              >
                Set aside
              </button>
              <span style={{ display: "inline-flex", gap: 4 }}>
                <button
                  type="button"
                  onClick={() => moveSkill(openChip.index, -1)}
                  disabled={openChip.index === 0}
                  className="cv-skill-chip-remove"
                  aria-label={`Move ${openChip.field.name} earlier`}
                  style={{ opacity: openChip.index === 0 ? 0.35 : 1 }}
                >
                  {"‹"}
                </button>
                <button
                  type="button"
                  onClick={() => moveSkill(openChip.index, 1)}
                  disabled={openChip.index === fields.length - 1}
                  className="cv-skill-chip-remove"
                  aria-label={`Move ${openChip.field.name} later`}
                  style={{ opacity: openChip.index === fields.length - 1 ? 0.35 : 1 }}
                >
                  {"›"}
                </button>
              </span>
            </div>
          )}
        </div>

        {/* ── No field known ──
            Without one there is no honest "commonly asked for" list (detail
            sweep F53), so ask for the field here, where it decides what is
            offered. Picking one fills the list below. */}
        {!domainLabel && !jdTarget && canTailorByDomain() && (
          <div data-field-prompt style={{ marginTop: 18 }}>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--ff-muted)" }}>
              Choose your field to see the skills employers usually ask for in it.
            </p>
            <DomainChip evenWithoutHeadline />
          </div>
        )}

        {/* ── Must-tier suggestions ── */}
        {arrival.usuallyAsked.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <p style={SECTION_LABEL}>
              {jdTarget
                ? "What this job asks for · tap to add"
                : `${domainLabel ? `Usually asked for in ${domainLabel}` : "Commonly asked for"} · tap to add`}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {arrival.usuallyAsked.map((s) => (
                <SuggestionChip key={s.name} s={s} />
              ))}
            </div>
          </div>
        )}

        {/* ── Everything else, folded away ── */}
        {arrival.alsoCommon.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              onClick={() => setAlsoCommonOpen((v) => !v)}
              aria-expanded={alsoCommonOpen}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 44,
                background: "none",
                border: "none",
                padding: 0,
                fontSize: 12,
                color: "var(--ff-muted)",
                cursor: "pointer",
                fontFamily: "var(--font-body)",
              }}
            >
              <Icon name={alsoCommonOpen ? "chevron-down" : "chevron-right"} size={12} />
              Also common · {arrival.alsoCommon.length} more
            </button>
            {alsoCommonOpen && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                {arrival.alsoCommon.map((s) => (
                  <SuggestionChip key={`${s.source}-${s.name}`} s={s} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Set aside ─────────────────────────────────────────────────────
            Kept in the builder, absent from the document. The label says so
            plainly — a park the user cannot see the consequences of is just a
            delete with extra steps. */}
        {setAside.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <button
              type="button"
              onClick={() => setSetAsideOpen((v) => !v)}
              aria-expanded={setAsideOpen}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 44,
                background: "none",
                border: "none",
                padding: 0,
                fontSize: 12,
                color: "var(--ff-muted)",
                cursor: "pointer",
                fontFamily: "var(--font-body)",
              }}
            >
              <Icon name={setAsideOpen ? "chevron-down" : "chevron-right"} size={12} />
              Set aside · {setAside.length} — kept here, not printed on your CV
            </button>
            {setAsideOpen && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                {setAside.map((entry) => (
                  <button
                    key={entry.name}
                    type="button"
                    onClick={() => putBack(entry.name)}
                    className="ff-hit-target"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "7px 12px",
                      borderRadius: 999,
                      background: "var(--ff-sunken)",
                      border: "1px dashed var(--ff-line-strong)",
                      color: "var(--ff-muted)",
                      fontSize: 13,
                      fontFamily: "var(--font-body)",
                      cursor: "pointer",
                    }}
                    aria-label={`Put ${entry.name} back on your CV`}
                  >
                    <Icon name="plus" size={11} />
                    {entry.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── AI, demoted from hero to footer ── */}
        <div style={{ marginTop: 18 }}>
          <button
            type="button"
            onClick={fireAISuggest}
            className="cv-btn-accent-outline"
            style={{ width: "100%" }}
          >
            <Icon name="sparkle" size={13} />
            Suggest more with AI
          </button>
          <AiDisclosure align="left" />
        </div>

        {/* ── What the recruiter's two seconds actually contains ── */}
        {firstThree.length > 0 && (
          <p style={{ marginTop: 14, fontSize: 12, color: "var(--ff-muted)" }}>
            Recruiters skim the top. Yours start:{" "}
            <span style={{ color: "var(--ff-ink-2)", fontWeight: 500 }}>
              {firstThree.join(" · ")}
            </span>
          </p>
        )}

        {errors.skills?.message && (
          <p style={{ marginTop: 8, fontSize: 12, color: "var(--ff-red)" }}>
            {errors.skills?.message}
          </p>
        )}
      </section>

      <NavigationButtons
        onBack={onBack}
        onNext={handleSubmit(onNext)}
        showSkip={Boolean(onSkip)}
        onSkip={onSkip}
      />

      <AIResultsModal
        isOpen={aiModalOpen}
        onClose={() => {
          setAiModalOpen(false);
          aiClear();
        }}
        type="skills"
        results={aiResults}
        isLoading={aiLoading}
        error={aiError}
        onApply={handleApplySkills}
        onRetry={fireAISuggest}
      />
    </form>
  );
};
