"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  flagsAt,
  reviewFlags,
  uaeDetailsFound,
  type FieldFlag,
  type ReviewFlags,
} from "../../lib/importers/reviewFlags";
import {
  MOVE_SECTION_LABELS,
  moveEntry,
  moveTargets,
  type MoveSection,
} from "../../lib/importers/moveEntry";
import { trackImportReview } from "../../lib/analyticsEvents";
import type { ParsedDocument } from "../../lib/importers/adapter";
import type {
  CvCertification,
  CvData,
  CvEducation,
  CvExperience,
  CvPersonal,
} from "../../lib/types/cv";
import Link from "next/link";
import {
  countSectionsFilled,
  looksLikeCoverLetter,
  mapParsedToCv,
} from "../../lib/importers/fieldMapper";
import { comparePerson } from "../../lib/importers/samePerson";
import { getDir } from "../../lib/utils/rtl";
import { hasUserEnteredData } from "../../lib/utils/cvContent";
import {
  AVAILABILITY_OPTIONS,
  DRIVING_LICENCE_OPTIONS,
  VISA_STATUS_OPTIONS,
} from "../../lib/data/uaeOptions";
import { useCvStore } from "../../lib/store/cvStore";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { ModalCloseButton } from "../ui/ModalCloseButton";

// The import pipeline is heuristic — role ↔ company and school ↔ degree
// sometimes get swapped, locations can end up in company, etc. Rather than
// silently committing the wrong values into the Zustand store, every parsed
// field is shown here as an EDITABLE input. The user reviews, corrects, and
// confirms; only the corrected `edited` state is passed to `onConfirm`.
//
// Scope is intentionally narrow: edit / clear / delete / swap on the
// already-detected items. Adding new entries that the parser missed is not
// supported here — the user can do that in the regular builder after import.

type MergeMode = "replace" | "merge";

type EditableCv = Partial<CvData>;

type Props = {
  source: string;
  parsed: ParsedDocument;
  onConfirm: (data: EditableCv, mode: MergeMode) => void;
  onCancel: () => void;
};

export const MappingReview = ({ source, parsed, onConfirm, onCancel }: Props) => {
  // Seed once from the initial mapping. MappingReview re-mounts on each
  // import (parent toggles its `phase === "review"` conditional), so a fresh
  // file always re-seeds — no stale-state risk.
  const [edited, setEditedRaw] = useState<EditableCv>(() => mapParsedToCv(parsed));
  // The last move of an entry to another section (5A), kept so it can be
  // undone. Any other edit ends it: Undo puts back the lists as they were
  // before the move, and must never throw away something typed since.
  const [lastMove, setLastMove] = useState<{ before: EditableCv; text: string } | null>(null);
  const setEdited: typeof setEditedRaw = (update) => {
    setLastMove(null);
    setEditedRaw(update);
  };
  // Which chip is being moved (skills and languages have no card to hold the
  // "Move to…" list, so it opens under the chips).
  const [chipMove, setChipMove] = useState<{ from: MoveSection; index: number } | null>(null);
  // "Check this" (5A, lib/importers/reviewFlags.ts): where the import is not
  // sure, with the reason. Worked out from what is on the screen now, so a
  // flag goes when its field is corrected. It never changes a value.
  const flags = reviewFlags(parsed, edited);
  // The UAE details as the banner lists them: exactly the fields that hold a
  // value, under the names the fields have below.
  const uaeFound = uaeDetailsFound(edited.personal);
  const unplacedLines = (parsed.unplaced ?? []).filter((l) => l.trim());
  const [unplacedCopied, setUnplacedCopied] = useState<"idle" | "copied" | "failed">("idle");

  const moveTo = (from: MoveSection, index: number, to: MoveSection) => {
    const moved = moveEntry(edited, from, index, to);
    if (!moved) return;
    setEditedRaw(moved.cv);
    setChipMove(null);
    setLastMove({
      before: edited,
      text: `Moved “${moved.what}” to ${MOVE_SECTION_LABELS[to]}.${moved.trimmed ? " Only its name was kept there." : ""}`,
    });
    trackImportReview("entry_moved");
  };
  const undoMove = () => {
    if (!lastMove) return;
    setEditedRaw(lastMove.before);
    setLastMove(null);
    trackImportReview("move_undone");
  };
  const copyUnplaced = async () => {
    const text = unplacedLines.join("\n");
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = false;
    }
    setUnplacedCopied(ok ? "copied" : "failed");
    if (ok) trackImportReview("unplaced_copied");
  };

  // What the review said when it opened, counted once: categories only.
  const openedRef = useRef(false);
  useEffect(() => {
    if (openedRef.current) return;
    openedRef.current = true;
    const first = reviewFlags(parsed, mapParsedToCv(parsed));
    if (first.fields.length > 0) trackImportReview("flags_shown", first.fields.length);
    for (const f of first.file) trackImportReview(`warning_${f.reason}`);
    if (parsed.layout?.columns === "split") trackImportReview("columns_read");
  }, [parsed]);
  // The personal details the file held, as they were read. Kept from the
  // first render so a field does not vanish while its text is being cleared,
  // and so "Put it back" has the imported date to return to. Until 2026-12-13
  // four of these were shown as a read-only line and the date of birth was not
  // shown at all, though it was imported and ten templates print it.
  const [foundDetails] = useState(() => ({
    nationality: (edited.personal?.nationality ?? "").trim(),
    visaStatus: (edited.personal?.visaStatus ?? "").trim(),
    availability: (edited.personal?.availability ?? "").trim(),
    drivingLicense: (edited.personal?.drivingLicense ?? "").trim(),
    dateOfBirth: (edited.personal?.dateOfBirth ?? "").trim(),
  }));
  const hasFoundDetails = Object.values(foundDetails).some(Boolean);
  const dobRemoved = Boolean(foundDetails.dateOfBirth) && !(edited.personal?.dateOfBirth ?? "").trim();
  // Does the builder already hold something the user would miss? Read once, at
  // open: it decides the default below and must not flip while they review.
  // ANYTHING they entered counts — an email, a photo, a language, a job card
  // with only its dates. The looser "is the CV empty" test let those be
  // replaced by default with the choice hidden (2026-11, review of PR #45).
  const [hasExistingCv] = useState(() => hasUserEnteredData(useCvStore.getState().data));
  // An empty builder is simply filled ("replace"). A CV with content is kept
  // and added to ("merge") unless the user chooses otherwise: "replace" used
  // to be the default for everyone, so a returning user who imported a second
  // file lost the CV they had built, in one click (audit 2026-11 O3).
  //
  // Whose CV is the file? (2026-12-13, `lib/importers/samePerson.ts`.) Merge
  // was preselected for every saved CV, so on a shared computer the next
  // person's file was added under the previous person's name and photo. The
  // default now follows the two CVs: the same person keeps "Add to my current
  // CV"; clearly someone else gets "Replace" preselected; anything in between
  // preselects nothing and the person chooses. Read once, at open, like
  // `hasExistingCv`: correcting a name in the review must not flip the choice
  // under the pointer. Nothing is removed before the Import button, and the
  // button says so when it will replace a saved CV.
  const [person] = useState(() => {
    const saved = useCvStore.getState().data.personal;
    return comparePerson(saved ?? {}, edited.personal ?? {});
  });
  const [mode, setMode] = useState<MergeMode | null>(() => {
    if (!hasExistingCv) return "replace";
    if (person.verdict === "same") return "merge";
    return person.verdict === "unsure" ? null : "replace";
  });
  const askWhose = hasExistingCv && person.verdict !== "same";

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  // Backdrop dismiss guard: a drag-select that starts inside a text input
  // and releases over the backdrop fires `click` on the backdrop (the
  // common ancestor) — dismissing on that alone would silently discard all
  // edits. Only dismiss when the mousedown ALSO landed on the backdrop.
  const backdropMouseDown = useRef(false);

  // Escape closes — document-level listener (TipJarModal pattern) rather
  // than a container onKeyDown, so Escape works even before focus has
  // moved into the dialog. MappingReview only mounts while visible, so no
  // `open` gate is needed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // During IME composition Escape only cancels the composition — closing
      // here would discard every edit in the review. keyCode 229 covers
      // Safari delivering the keydown just after compositionend.
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // Focus moves into the dialog on mount (the ✕ button) and returns to the
  // previously-focused element on unmount — the Tab trap below is inert
  // without an initial focus inside. Mirrors ExportGateDialog.
  useEffect(() => {
    restoreFocusRef.current = (document.activeElement as HTMLElement) ?? null;
    closeRef.current?.focus();
    return () => {
      restoreFocusRef.current?.focus?.();
    };
  }, []);

  // Lock body scroll while mounted — reference-counted (shared hook) so
  // overlapping lock-holders release in any order. Mount/unmount IS the
  // visibility lifetime here (no `open` prop).
  useBodyScrollLock();

  // Tab wraps within the dialog — ported from ExportGateDialog.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    // :not([disabled]) matters here: a disabled Import button (empty parse)
    // can never hold focus, so counting it as `last` lets forward-Tab escape
    // the dialog and freezes Shift+Tab on the close button.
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

  // ── Personal / contact updaters ────────────────────────────────────────
  const updatePersonal = (
    key: keyof CvPersonal,
    value: string,
  ) => {
    setEdited((prev) => ({
      ...prev,
      personal: {
        ...(prev.personal ?? blankPersonal()),
        [key]: value,
      },
    }));
  };

  // ── Experience updaters ────────────────────────────────────────────────
  const updateExperience = (
    idx: number,
    patch: Partial<CvExperience>,
  ) => {
    setEdited((prev) => {
      const list = [...(prev.experience ?? [])];
      if (!list[idx]) return prev;
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, experience: list };
    });
  };

  const updateExperienceBullet = (
    expIdx: number,
    bulletIdx: number,
    value: string,
  ) => {
    setEdited((prev) => {
      const list = [...(prev.experience ?? [])];
      const exp = list[expIdx];
      if (!exp) return prev;
      const bullets = [...exp.bullets];
      bullets[bulletIdx] = value;
      list[expIdx] = { ...exp, bullets };
      return { ...prev, experience: list };
    });
  };

  const removeExperienceBullet = (expIdx: number, bulletIdx: number) => {
    setEdited((prev) => {
      const list = [...(prev.experience ?? [])];
      const exp = list[expIdx];
      if (!exp) return prev;
      list[expIdx] = {
        ...exp,
        bullets: exp.bullets.filter((_, i) => i !== bulletIdx),
      };
      return { ...prev, experience: list };
    });
  };

  const removeExperience = (idx: number) => {
    setEdited((prev) => ({
      ...prev,
      experience: (prev.experience ?? []).filter((_, i) => i !== idx),
    }));
  };

  const swapRoleCompany = (idx: number) => {
    setEdited((prev) => {
      const list = [...(prev.experience ?? [])];
      const e = list[idx];
      if (!e) return prev;
      list[idx] = { ...e, role: e.company, company: e.role };
      return { ...prev, experience: list };
    });
  };

  // ── Education updaters ─────────────────────────────────────────────────
  const updateEducation = (idx: number, patch: Partial<CvEducation>) => {
    setEdited((prev) => {
      const list = [...(prev.education ?? [])];
      if (!list[idx]) return prev;
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, education: list };
    });
  };

  const removeEducation = (idx: number) => {
    setEdited((prev) => ({
      ...prev,
      education: (prev.education ?? []).filter((_, i) => i !== idx),
    }));
  };

  const swapSchoolDegree = (idx: number) => {
    setEdited((prev) => {
      const list = [...(prev.education ?? [])];
      const e = list[idx];
      if (!e) return prev;
      list[idx] = { ...e, school: e.degree, degree: e.school };
      return { ...prev, education: list };
    });
  };

  // ── Skill / language list updaters ─────────────────────────────────────
  const removeSkill = (idx: number) => {
    setEdited((prev) => ({
      ...prev,
      skills: (prev.skills ?? []).filter((_, i) => i !== idx),
    }));
  };

  const removeLanguage = (idx: number) => {
    setEdited((prev) => ({
      ...prev,
      languages: (prev.languages ?? []).filter((_, i) => i !== idx),
    }));
  };

  // ── Certification updaters ─────────────────────────────────────────────
  const updateCertification = (
    idx: number,
    patch: Partial<CvCertification>,
  ) => {
    setEdited((prev) => {
      const list = [...(prev.certifications ?? [])];
      if (!list[idx]) return prev;
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, certifications: list };
    });
  };

  const removeCertification = (idx: number) => {
    setEdited((prev) => ({
      ...prev,
      certifications: (prev.certifications ?? []).filter((_, i) => i !== idx),
    }));
  };

  // ── Projects updaters ───────────────────────────────────────────────────
  const updateProject = (
    idx: number,
    patch: Partial<NonNullable<EditableCv["projects"]>[number]>,
  ) => {
    setEdited((prev) => {
      const list = [...(prev.projects ?? [])];
      if (!list[idx]) return prev;
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, projects: list };
    });
  };

  const removeProject = (idx: number) => {
    setEdited((prev) => ({
      ...prev,
      projects: (prev.projects ?? []).filter((_, i) => i !== idx),
    }));
  };

  // ── Counts (footer button label + "no data" message) ───────────────────
  // D12 (session 5): the same count as the confirm toast and the
  // `sections_filled` analytics param — Work experience and Education are one
  // section each however many entries they hold. The button used to count
  // every role and degree ("Import (13 sections)" for what the toast then
  // called 6).
  const sectionCount = countSectionsFilled(edited);

  const hasPersonal = Boolean(
    edited.personal &&
      (edited.personal.firstName ||
        edited.personal.lastName ||
        edited.personal.email ||
        edited.personal.phone ||
        edited.personal.location ||
        edited.personal.linkedin ||
        edited.personal.website ||
        edited.personal.summary),
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--surface-overlay)] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Import from ${source} — review and edit before import`}
      onKeyDown={handleKeyDown}
      onMouseDown={(e) => {
        backdropMouseDown.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Dismiss only when the interaction both started AND ended on the
        // backdrop — see backdropMouseDown above.
        if (e.target === e.currentTarget && backdropMouseDown.current) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-widest text-slate-500">
              Import from {source}
            </p>
            <h2 className="mt-0.5 font-display text-xl font-semibold text-slate-900">
              Review &amp; edit extracted fields
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {sectionCount === 0
                ? "No fields could be extracted. Try a different file."
                : "Fix anything that looks wrong, then confirm to import. Common mis-mappings: role ↔ company, school ↔ degree."}
            </p>
            {/* Scanned PDF read by OCR (2026-11-21): a read off an image can
                miss a dot or a digit, and a wrong email or phone number costs
                the person replies. Say what to check; never "fix" it for them. */}
            {parsed.viaOcr && (
              <p
                className="mt-2 text-sm text-slate-600"
                data-testid="import-ocr-review-note"
              >
                <strong style={{ color: "var(--ff-ink)" }}>
                  This PDF was a scan, so the text was read from the page images.
                </strong>{" "}
                Check every field against your CV, especially your email
                address and phone number: a dot or a digit can be misread.
              </p>
            )}
            {/* Drafted from text the person typed (2026-12-08, lib/describe):
                the wording of the bullets and the summary is ours, the facts
                are theirs. Say so, and say when pieces were left out because
                they could not be matched to what was typed. */}
            {parsed.viaDescription && (
              <p
                className="mt-2 text-sm text-slate-600"
                data-testid="import-description-review-note"
              >
                <strong style={{ color: "var(--ff-ink)" }}>
                  This is a draft made from what you typed.
                </strong>{" "}
                Read every line and correct anything that is not exactly true
                before you add it: it goes out under your name.
                {parsed.viaDescription.dropped > 0 &&
                  ` We left out ${parsed.viaDescription.dropped} ${
                    parsed.viaDescription.dropped === 1 ? "item" : "items"
                  } we could not match to your own words. Empty fields are for you to fill in.`}
                {(parsed.viaDescription.cut ?? 0) > 0 &&
                  ` A draft holds a limited number of jobs, bullet points and skills: ${
                    parsed.viaDescription.cut
                  } more ${
                    parsed.viaDescription.cut === 1 ? "was" : "were"
                  } left out for length. Add ${
                    parsed.viaDescription.cut === 1 ? "it" : "them"
                  } yourself if you need ${parsed.viaDescription.cut === 1 ? "it" : "them"}.`}
                {/* Said plainly, never silently (Describe addendum). */}
                {parsed.viaDescription.notImported?.includes("date_of_birth") && (
                  <span data-testid="import-description-dob-note">
                    {" "}
                    Your date of birth was not imported: we could not read a
                    full date. Add it in the UAE Essentials step if you want
                    it on your CV.
                  </span>
                )}
                {parsed.viaDescription.notImported?.includes("age") && (
                  <span data-testid="import-description-age-note">
                    {" "}
                    Your age was not imported: a CV carries a date of birth
                    or nothing.
                  </span>
                )}
              </p>
            )}
            {/* D7a (session 6): the PDF adapter reads MAX_PDF_PAGES pages; say
                so instead of dropping the rest silently. */}
            {parsed.pagesSkipped && (
              <p
                className="mt-2 text-sm text-slate-600"
                data-testid="import-pages-skipped"
              >
                We read the first {parsed.pagesSkipped.read} of{" "}
                {parsed.pagesSkipped.total} pages. Anything after page{" "}
                {parsed.pagesSkipped.read} is not in this review; add it in the
                builder after importing.
              </p>
            )}
            {/* Session 6 (D8 follow-up): a cover letter picked by mistake. A
                pointer, not a block: the contact lines still import. */}
            {looksLikeCoverLetter(parsed) && (
              <p
                className="mt-2 text-sm text-slate-600"
                data-testid="import-cover-letter-hint"
              >
                This file reads like a cover letter rather than a CV. To write
                one for a specific role, try the{" "}
                <Link
                  href="/cover-letter"
                  className="underline underline-offset-2"
                  style={{ color: "var(--ff-accent-dark)", fontWeight: 600 }}
                >
                  cover letter tool
                </Link>
                .
              </p>
            )}
            {sectionCount > 0 && (
              <p className="mt-2 text-xs text-slate-500">
                {/* Exactly what was mapped, under the fields' own names (5A).
                    The second sentence is said only when there is such text. */}
                <span data-testid="import-uae-found">
                  {uaeFound.length > 0 ? (
                    <>
                      UAE details found: {uaeFound.join(" · ")}. You can change
                      or remove them under &ldquo;Personal details&rdquo; below.
                    </>
                  ) : (
                    <>
                      No visa status, notice period, driving licence, nationality
                      or date of birth line was found. You can add them in the
                      UAE Essentials step.
                    </>
                  )}
                  {unplacedLines.length > 0 &&
                    ` ${unplacedLines.length} ${unplacedLines.length === 1 ? "line" : "lines"} of the file could not be placed: see “Text we could not place”.`}
                </span>
                {/* 5B: said only when the file's columns were read one after
                    the other, so the person knows why the order is right. */}
                {parsed.layout?.columns === "split" && (
                  <span className="mt-1 block" data-testid="import-columns-read">
                    This file has two columns. They were read one after the other, not line by line.
                  </span>
                )}
                {flags.fields.length > 0 && (
                  <span className="mt-1 block font-semibold" style={{ color: "var(--ff-warn)" }} data-testid="import-check-count">
                    {flags.fields.length} {flags.fields.length === 1 ? "place" : "places"} marked &ldquo;Check this&rdquo; below.
                  </span>
                )}
              </p>
            )}
          </div>
          <ModalCloseButton
            ref={closeRef}
            onClick={onCancel}
            aria-label="Cancel import"
            className="ml-4 flex-shrink-0"
          />
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {sectionCount === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
              No structured content was detected. The file may be image-based
              or use an unsupported layout.
            </div>
          )}

          {/* About the whole file (5A): said first, before any field. */}
          {flags.file.map((f) => (
            <div
              key={f.reason}
              role="status"
              data-testid={`import-warning-${f.reason}`}
              className="rounded-xl p-4 text-sm"
              style={{ background: "var(--ff-warn-soft)", border: "1px solid #F7E2A3", color: "var(--ff-ink)" }}
            >
              <strong className="block" style={{ color: "var(--ff-warn)" }}>{f.title}</strong>
              <span className="mt-1 block leading-relaxed">{f.message}</span>
            </div>
          ))}

          {/* With a file warning the text that could not be placed is what the
              person needs next, so it comes up here; otherwise it stays last. */}
          {flags.file.length > 0 && unplacedLines.length > 0 && (
            <UnplacedBlock lines={unplacedLines} prominent copied={unplacedCopied} onCopy={copyUnplaced} fromDescription={Boolean(parsed.viaDescription)} />
          )}

          {/* Contact */}
          {hasPersonal && (
            <Section title="Contact information">
              <Grid>
                <TextField
                  flags={flagsAt(flags, "personal.firstName")}
                  label="First name"
                  value={edited.personal?.firstName ?? ""}
                  onChange={(v) => updatePersonal("firstName", v)}
                />
                <TextField
                  label="Last name"
                  value={edited.personal?.lastName ?? ""}
                  onChange={(v) => updatePersonal("lastName", v)}
                />
                <TextField
                  label="Headline"
                  flags={flagsAt(flags, "personal.headline")}
                  value={edited.personal?.headline ?? ""}
                  onChange={(v) => updatePersonal("headline", v)}
                  fullSpan
                />
                <TextField
                  flags={flagsAt(flags, "personal.email")}
                  label="Email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={edited.personal?.email ?? ""}
                  onChange={(v) => updatePersonal("email", v)}
                />
                <TextField
                  flags={flagsAt(flags, "personal.phone")}
                  label="Phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={edited.personal?.phone ?? ""}
                  onChange={(v) => updatePersonal("phone", v)}
                />
                <TextField
                  label="Location"
                  value={edited.personal?.location ?? ""}
                  onChange={(v) => updatePersonal("location", v)}
                />
                <TextField
                  label="LinkedIn"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  value={edited.personal?.linkedin ?? ""}
                  onChange={(v) => updatePersonal("linkedin", v)}
                />
                <TextField
                  label="Website"
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  value={edited.personal?.website ?? ""}
                  onChange={(v) => updatePersonal("website", v)}
                  fullSpan
                />
              </Grid>
            </Section>
          )}

          {/* Personal details the file held: nationality, visa status,
              availability, driving licence, date of birth. Each one found is
              a field here, so nothing reaches the CV that was not shown. The
              date of birth has its own Remove button: it is the one detail
              many people leave off a CV on purpose. */}
          {hasFoundDetails && (
            <Section title="Personal details">
              <Grid>
                {foundDetails.nationality && (
                  <TextField
                    label="Nationality"
                    value={edited.personal?.nationality ?? ""}
                    onChange={(v) => updatePersonal("nationality", v)}
                  />
                )}
                {foundDetails.visaStatus && (
                  <SelectField
                    flags={flagsAt(flags, "personal.visaStatus")}
                    label="Visa status"
                    value={edited.personal?.visaStatus ?? ""}
                    options={VISA_STATUS_OPTIONS}
                    onChange={(v) => updatePersonal("visaStatus", v)}
                  />
                )}
                {foundDetails.availability && (
                  <SelectField
                    flags={flagsAt(flags, "personal.availability")}
                    label="Availability / notice period"
                    value={edited.personal?.availability ?? ""}
                    options={AVAILABILITY_OPTIONS}
                    onChange={(v) => updatePersonal("availability", v)}
                  />
                )}
                {foundDetails.drivingLicense && (
                  <SelectField
                    flags={flagsAt(flags, "personal.drivingLicense")}
                    label="UAE driving licence"
                    value={edited.personal?.drivingLicense ?? ""}
                    options={DRIVING_LICENCE_OPTIONS}
                    onChange={(v) => updatePersonal("drivingLicense", v)}
                  />
                )}
                {foundDetails.dateOfBirth && (
                  <div className="sm:col-span-2" data-testid="import-dob">
                    <div className="flex items-end gap-3">
                      <div className="min-w-0 flex-1">
                        <TextField
                          label="Date of birth"
                          value={edited.personal?.dateOfBirth ?? ""}
                          onChange={(v) => updatePersonal("dateOfBirth", v)}
                        />
                      </div>
                      <button
                        type="button"
                        data-testid="import-dob-toggle"
                        onClick={() =>
                          updatePersonal(
                            "dateOfBirth",
                            dobRemoved ? foundDetails.dateOfBirth : "",
                          )
                        }
                        className="flex-shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        {dobRemoved ? "Put it back" : "Remove"}
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-500" aria-live="polite">
                      {dobRemoved
                        ? "Removed. This file's date of birth will not be imported."
                        : "Your CV file had a date of birth. Most templates print it; remove it here if you do not want it on your CV."}
                    </p>
                  </div>
                )}
              </Grid>
            </Section>
          )}

          {/* Summary */}
          {edited.personal?.summary !== undefined && (
            <Section title="Summary">
              <textarea
                className="min-h-[6rem] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-400 focus:outline-none"
                value={edited.personal.summary}
                dir={getDir(edited.personal.summary)}
                onChange={(e) => updatePersonal("summary", e.target.value)}
                placeholder="Empty — leave blank to skip, or paste a 2–3 line professional summary."
              />
            </Section>
          )}

          {/* Experience */}
          {edited.experience?.length ? (
            <Section title={`Work experience (${edited.experience.length})`}>
              <div className="space-y-3">
                {edited.experience.map((exp, i) => (
                  <ExperienceCard
                    key={exp.id}
                    flags={flags}
                    onMove={(to) => moveTo("experience", i, to)}
                    index={i}
                    exp={exp}
                    onPatch={(patch) => updateExperience(i, patch)}
                    onPatchBullet={(b, v) => updateExperienceBullet(i, b, v)}
                    onRemoveBullet={(b) => removeExperienceBullet(i, b)}
                    onSwap={() => swapRoleCompany(i)}
                    onRemove={() => removeExperience(i)}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {/* Education */}
          {edited.education?.length ? (
            <Section title={`Education (${edited.education.length})`}>
              <div className="space-y-3">
                {edited.education.map((edu, i) => (
                  <EducationCard
                    key={edu.id}
                    index={i}
                    flags={flags}
                    onMove={(to) => moveTo("education", i, to)}
                    edu={edu}
                    onPatch={(patch) => updateEducation(i, patch)}
                    onSwap={() => swapSchoolDegree(i)}
                    onRemove={() => removeEducation(i)}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {/* Skills */}
          {edited.skills?.length ? (
            <Section title={`Skills (${edited.skills.length})`}>
              <div className="flex flex-wrap gap-1.5">
                {edited.skills.map((s, i) => (
                  <Chip
                    key={s.id}
                    label={s.name}
                    flagged={flagsAt(flags, `skills.${i}`).length > 0}
                    onMove={() => setChipMove({ from: "skills", index: i })}
                    onRemove={() => removeSkill(i)}
                  />
                ))}
              </div>
              <ChipNotes section="skills" items={edited.skills} flags={flags} />
              {chipMove?.from === "skills" && edited.skills[chipMove.index] && (
                <ChipMoveRow
                  label={edited.skills[chipMove.index].name}
                  from="skills"
                  onMove={(to) => moveTo("skills", chipMove.index, to)}
                  onCancel={() => setChipMove(null)}
                />
              )}
            </Section>
          ) : null}

          {/* Languages */}
          {edited.languages?.length ? (
            <Section title={`Languages (${edited.languages.length})`}>
              <div className="flex flex-wrap gap-1.5">
                {edited.languages.map((l, i) => (
                  <Chip
                    key={l.id}
                    label={l.name}
                    flagged={flagsAt(flags, `languages.${i}`).length > 0}
                    onMove={() => setChipMove({ from: "languages", index: i })}
                    onRemove={() => removeLanguage(i)}
                  />
                ))}
              </div>
              <ChipNotes section="languages" items={edited.languages} flags={flags} />
              {chipMove?.from === "languages" && edited.languages[chipMove.index] && (
                <ChipMoveRow
                  label={edited.languages[chipMove.index].name}
                  from="languages"
                  onMove={(to) => moveTo("languages", chipMove.index, to)}
                  onCancel={() => setChipMove(null)}
                />
              )}
            </Section>
          ) : null}

          {/* Certifications */}
          {edited.certifications?.length ? (
            <Section title={`Certifications (${edited.certifications.length})`}>
              <div className="space-y-3">
                {edited.certifications.map((c, i) => (
                  <CertificationCard
                    key={c.id}
                    index={i}
                    flags={flags}
                    onMove={(to) => moveTo("certifications", i, to)}
                    cert={c}
                    onPatch={(patch) => updateCertification(i, patch)}
                    onRemove={() => removeCertification(i)}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {/* Projects — kept by the wave-3 parser instead of discarded */}
          {edited.projects?.length ? (
            <Section title={`Projects (${edited.projects.length})`}>
              <div className="space-y-3">
                {edited.projects.map((p, i) => (
                  <EntryShell key={p.id} index={i} onRemove={() => removeProject(i)}>
                    <Grid>
                      <TextField
                        label="Project name"
                        value={p.name}
                        onChange={(v) => updateProject(i, { name: v })}
                      />
                      <TextField
                        label="Link"
                        type="url"
                        inputMode="url"
                        autoComplete="url"
                        value={p.link ?? ""}
                        onChange={(v) => updateProject(i, { link: v })}
                      />
                    </Grid>
                    {p.bullets.filter(Boolean).length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {p.bullets.map((b, bi) => (
                          <input
                            key={bi}
                            aria-label={`Project detail ${bi + 1}`}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-slate-400 focus:outline-none"
                            value={b}
                            dir={getDir(b)}
                            onChange={(e) => {
                              const bullets = [...p.bullets];
                              bullets[bi] = e.target.value;
                              updateProject(i, { bullets });
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </EntryShell>
                ))}
              </div>
            </Section>
          ) : null}

          {/* Unplaced content — never silently dropped (audit Wave 3). With a
              file warning it is drawn at the top instead (5A). */}
          {flags.file.length === 0 && unplacedLines.length > 0 && (
            <UnplacedBlock lines={unplacedLines} copied={unplacedCopied} onCopy={copyUnplaced} fromDescription={Boolean(parsed.viaDescription)} />
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 px-6 py-4">
          {/* The last move, with its Undo (5A). Here, not in the scrolling
              part: the entry has just left the place the person was looking at. */}
          {lastMove && (
            <div
              role="status"
              data-testid="import-move-undo"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm"
              style={{ background: "var(--ff-accent-soft)", color: "var(--ff-accent-dark)" }}
            >
              <span dir="auto">{lastMove.text}</span>
              <button type="button" onClick={undoMove} className="font-bold underline underline-offset-2">
                Undo
              </button>
            </div>
          )}
          {/* The choice only exists when there is a CV to keep or lose. On an
              empty builder both options did the same thing and the question
              was noise. Merge is listed first because it is the safe one. */}
          {hasExistingCv && (
            <div
              className="mb-4"
              role="radiogroup"
              aria-labelledby={askWhose ? "import-whose-cv" : undefined}
              aria-label={askWhose ? undefined : "What to do with your current CV"}
            >
              {askWhose && (
                <p
                  id="import-whose-cv"
                  data-testid="import-whose-cv"
                  data-verdict={person.verdict}
                  className="mb-2 text-sm font-medium text-amber-800"
                >
                  {whoseCvLine(person)}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="mergeMode"
                    value="merge"
                    checked={mode === "merge"}
                    onChange={() => setMode("merge")}
                    className="accent-slate-900"
                  />
                  <span className="text-slate-700 font-medium">Add to my current CV</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="mergeMode"
                    value="replace"
                    checked={mode === "replace"}
                    onChange={() => setMode("replace")}
                    className="accent-slate-900"
                  />
                  <span className="text-slate-700 font-medium">Replace my current CV</span>
                </label>
              </div>
              {/* Fixed two-line slot so switching option never moves the
                  Import button under the pointer. */}
              <p className={`mt-2 text-xs text-slate-500 ${askWhose ? "min-h-[3.75rem]" : "min-h-[2.5rem]"}`}>
                {mode === null
                  ? "Choose one to continue. Add keeps the saved CV, with its name and photo, and puts the imported roles after it. Replace removes the saved CV."
                  : mode === "merge"
                    ? askWhose
                      ? "Keeps the saved CV, with its name, contact details and photo. Fills details left empty and adds the imported roles, education and skills after the saved ones."
                      : "Keeps everything you have. Fills details you left empty and adds the imported roles, education and skills after yours."
                    : askWhose
                      ? "Nothing is removed until you press Import. Then the saved CV, including its photo, is removed and this file is used instead. You can undo straight after importing."
                      : "Removes everything in your current CV, including your photo, and uses this file instead. You can undo straight after importing."}
              </p>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="cv-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={sectionCount === 0 || mode === null}
              onClick={() => {
                if (mode !== null) onConfirm(edited, mode);
              }}
              className="cv-btn-primary"
            >
              {askWhose && mode === "replace" ? "Import and replace the saved CV" : "Import"}
              {sectionCount > 0 ? ` (${sectionCount} section${sectionCount !== 1 ? "s" : ""})` : ""}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/** The sentence above the two options when the file may not belong to the
 *  person whose CV is saved here. It names what the two CVs say, never who
 *  the person at the keyboard is. */
function whoseCvLine(person: { verdict: string; savedName: string; importedName: string }): string {
  const { savedName, importedName } = person;
  if (person.verdict === "different") {
    return `This file looks like a different person's CV. The CV saved in this browser is for ${savedName}; this file is for ${importedName}.`;
  }
  if (savedName && importedName) {
    return `Is this the same person? The CV saved in this browser is for ${savedName}; this file is for ${importedName}.`;
  }
  if (savedName) {
    return `Is this for ${savedName}? What you are importing has no name to compare with the CV saved in this browser.`;
  }
  return "A CV is already saved in this browser, and nothing in it says whose it is. Is this file for the same person?";
}

// ── Small reusable building blocks ────────────────────────────────────────

function blankPersonal(): CvPersonal {
  return {
    firstName: "",
    lastName: "",
    headline: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    linkedin: "",
    summary: "",
  };
}

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div>
    <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-600">
      {title}
    </p>
    {children}
  </div>
);

const Grid = ({ children }: { children: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
    {children}
  </div>
);

/** "Check this" under a field or at the top of an entry: the reason, in amber. */
const FlagLines = ({ flags }: { flags?: FieldFlag[] }) =>
  flags && flags.length > 0 ? (
    <ul className="mt-1 space-y-0.5" data-flagged>
      {flags.map((f) => (
        <li key={f.reason} className="text-[12px] leading-snug" style={{ color: "var(--ff-warn)" }} data-flag-reason={f.reason} dir="auto">
          <strong>Check this.</strong> {f.message}
        </li>
      ))}
    </ul>
  ) : null;

const FLAGGED_BORDER = "border-amber-400 bg-amber-50/40";

/** The text the file held that no field took: read-only, with one button to copy it all. */
const UnplacedBlock = ({
  lines,
  prominent,
  copied,
  onCopy,
  fromDescription,
}: {
  lines: string[];
  prominent?: boolean;
  fromDescription?: boolean;
  copied: "idle" | "copied" | "failed";
  onCopy: () => void;
}) => (
  <div
    data-testid="import-unplaced"
    data-prominent={prominent ? "true" : "false"}
    className={prominent ? "rounded-xl p-4" : ""}
    style={prominent ? { background: "var(--ff-warn-soft)", border: "1px solid #F7E2A3" } : undefined}
  >
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-600">
        Text we could not place ({lines.length} {lines.length === 1 ? "line" : "lines"})
      </p>
      <button
        type="button"
        onClick={onCopy}
        className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        {copied === "copied" ? "Copied" : "Copy this text"}
      </button>
    </div>
    <p className="mb-2 text-xs text-slate-600" role="status" data-testid="import-unplaced-help">
      {copied === "failed"
        ? "Your browser blocked copying. Select the text below and copy it by hand."
        : fromDescription
          ? "Sentences from what you typed that did not end up in any field. Nothing here will be imported: copy what you need and add it in the builder after confirming."
          : "Lines we found in the file but could not map to a field. Nothing here will be imported: copy what you need and add it in the builder after confirming."}
    </p>
    <textarea
      readOnly
      aria-label="Text we could not place"
      rows={Math.min(prominent ? 8 : 6, lines.length + 1)}
      className="w-full rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none"
      value={lines.join("\n")}
    />
  </div>
);

/** The reasons for the flagged chips of a list, under the chips. */
const ChipNotes = ({
  section,
  items,
  flags,
}: {
  section: "skills" | "languages";
  items: { name: string }[];
  flags: ReviewFlags;
}) => {
  const noted = items
    .map((item, i) => ({ item, flag: flagsAt(flags, `${section}.${i}`)[0] }))
    .filter((x): x is { item: { name: string }; flag: FieldFlag } => Boolean(x.flag));
  if (noted.length === 0) return null;
  return (
    <ul className="mt-2 space-y-0.5" data-flagged>
      {noted.map(({ item, flag }, i) => (
        <li key={i} className="text-[12px] leading-snug" style={{ color: "var(--ff-warn)" }} dir="auto">
          <strong>Check “{item.name.length > 40 ? `${item.name.slice(0, 40)}…` : item.name}”.</strong> {flag.message}
        </li>
      ))}
    </ul>
  );
};

/** "Move to…" for one entry: a list of the other sections. */
const MoveSelect = ({ from, onMove }: { from: MoveSection; onMove: (to: MoveSection) => void }) => (
  <select
    aria-label="Move this entry to another section"
    className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600"
    value=""
    onChange={(e) => {
      if (e.target.value) onMove(e.target.value as MoveSection);
    }}
  >
    <option value="">Move to…</option>
    {moveTargets(from).map((to) => (
      <option key={to} value={to}>
        {MOVE_SECTION_LABELS[to]}
      </option>
    ))}
  </select>
);

/** The same for a chip, opened under the chips by its "Move" button. */
const ChipMoveRow = ({
  label,
  from,
  onMove,
  onCancel,
}: {
  label: string;
  from: MoveSection;
  onMove: (to: MoveSection) => void;
  onCancel: () => void;
}) => (
  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-700" data-testid="import-chip-move">
    <span dir="auto">Move “{label}” to</span>
    <MoveSelect from={from} onMove={onMove} />
    <button type="button" onClick={onCancel} className="underline underline-offset-2">
      Cancel
    </button>
  </div>
);

const TextField = ({
  label,
  hint,
  value,
  onChange,
  fullSpan,
  type,
  inputMode,
  autoComplete,
  flags,
}: {
  flags?: FieldFlag[];
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  fullSpan?: boolean;
  type?: "text" | "email" | "tel" | "url";
  inputMode?: "text" | "email" | "tel" | "url";
  autoComplete?: string;
}) => {
  // Programmatically associate the label with the input (was a bare <label>).
  const id = useId();
  return (
    <div className={fullSpan ? "sm:col-span-2" : ""}>
      <label
        htmlFor={id}
        className="block text-[10px] font-semibold uppercase tracking-widest text-slate-600"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-sm text-slate-800 focus:border-slate-400 focus:outline-none ${flags?.length ? FLAGGED_BORDER : "border-slate-200 bg-white"}`}
        value={value}
        dir={getDir(value)}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint ? (
        <p className="mt-1 text-[11px] leading-snug text-slate-500">{hint}</p>
      ) : null}
      <FlagLines flags={flags} />
    </div>
  );
};

/** A list field with the builder's own options (lib/data/uaeOptions.ts). A
 *  value that is not on the list is kept as an option, never dropped. */
const SelectField = ({
  label,
  value,
  options,
  onChange,
  flags,
}: {
  flags?: FieldFlag[];
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
}) => {
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[10px] font-semibold uppercase tracking-widest text-slate-600"
      >
        {label}
      </label>
      <select
        id={id}
        className={`mt-1 w-full rounded-lg border px-3 py-1.5 text-sm text-slate-800 focus:border-slate-400 focus:outline-none ${flags?.length ? FLAGGED_BORDER : "border-slate-200 bg-white"}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Not stated</option>
        {value && !options.includes(value) ? <option value={value}>{value}</option> : null}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <FlagLines flags={flags} />
    </div>
  );
};

const Chip = ({
  label,
  onRemove,
  onMove,
  flagged,
}: {
  label: string;
  onRemove: () => void;
  onMove?: () => void;
  flagged?: boolean;
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-slate-700 ${flagged ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-slate-50"}`}
    dir={getDir(label)}
  >
    {label}
    {onMove && (
      <button
        type="button"
        onClick={onMove}
        aria-label={`Move ${label} to another section`}
        title="Move to another section"
        className="flex h-7 w-7 -my-1.5 flex-shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        ⇄
      </button>
    )}
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${label}`}
      className="flex h-7 w-7 -my-1.5 -mr-1 flex-shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
    >
      ×
    </button>
  </span>
);

// ── Editable cards ────────────────────────────────────────────────────────

const EntryShell = ({
  index,
  onSwap,
  swapLabel,
  onRemove,
  children,
  from,
  onMove,
  flags,
}: {
  /** Which section this entry is in, for "Move to…". */
  from?: MoveSection;
  onMove?: (to: MoveSection) => void;
  /** Flags about the entry as a whole, drawn above its fields. */
  flags?: FieldFlag[];
  index?: number;
  onSwap?: () => void;
  swapLabel?: string;
  onRemove: () => void;
  children: React.ReactNode;
}) => (
  <div className={`rounded-xl border bg-white px-4 py-3 shadow-sm ${flags?.length ? "border-amber-300" : "border-slate-200"}`} data-entry={from}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-600">
        Entry {typeof index === "number" ? index + 1 : ""}
      </span>
      <div className="flex flex-wrap items-center gap-1">
        {from && onMove ? <MoveSelect from={from} onMove={onMove} /> : null}
        {onSwap && swapLabel ? (
          <button
            type="button"
            onClick={onSwap}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
            title="Swap if the parser put values in the wrong slots"
          >
            ⇄ {swapLabel}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onRemove}
          className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
          title="Drop this entry from the import"
        >
          Delete
        </button>
      </div>
    </div>
    {flags?.length ? (
      <div className="mb-2">
        <FlagLines flags={flags} />
      </div>
    ) : null}
    {children}
  </div>
);

const ExperienceCard = ({
  flags,
  onMove,
  index,
  exp,
  onPatch,
  onPatchBullet,
  onRemoveBullet,
  onSwap,
  onRemove,
}: {
  flags: ReviewFlags;
  onMove: (to: MoveSection) => void;
  index: number;
  exp: CvExperience;
  onPatch: (patch: Partial<CvExperience>) => void;
  onPatchBullet: (bulletIdx: number, value: string) => void;
  onRemoveBullet: (bulletIdx: number) => void;
  onSwap: () => void;
  onRemove: () => void;
}) => (
  <EntryShell
    index={index}
    from="experience"
    onMove={onMove}
    flags={flagsAt(flags, `experience.${index}`)}
    onSwap={onSwap}
    swapLabel="Role ↔ Company"
    onRemove={onRemove}
  >
    <Grid>
      <TextField
        flags={flagsAt(flags, `experience.${index}.role`)}
        label="Role"
        value={exp.role}
        onChange={(v) => onPatch({ role: v })}
      />
      <TextField
        flags={flagsAt(flags, `experience.${index}.company`)}
        label="Company"
        value={exp.company}
        onChange={(v) => onPatch({ company: v })}
      />
      <TextField
        label="Location"
        value={exp.location}
        onChange={(v) => onPatch({ location: v })}
      />
      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-widest text-slate-600">
          Currently working here
        </label>
        <label className="mt-2 inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="accent-slate-900"
            checked={exp.isCurrent}
            onChange={(e) =>
              onPatch({
                isCurrent: e.target.checked,
                endDate: e.target.checked ? "Present" : exp.endDate,
              })
            }
          />
          Present
        </label>
      </div>
      <TextField
        flags={flagsAt(flags, `experience.${index}.startDate`)}
        label="Start"
        value={exp.startDate}
        onChange={(v) => onPatch({ startDate: v })}
      />
      <TextField
        flags={flagsAt(flags, `experience.${index}.endDate`)}
        label="End"
        value={exp.endDate}
        onChange={(v) => onPatch({ endDate: v })}
      />
    </Grid>

    {exp.bullets.length > 0 ? (
      <div className="mt-3">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-600">
          Achievements ({exp.bullets.length})
        </p>
        <div className="space-y-1.5">
          {exp.bullets.map((b, i) => (
            <div key={i} className="flex items-start gap-2">
              <input
                aria-label={`Achievement ${i + 1}`}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-slate-400 focus:outline-none"
                value={b}
                dir={getDir(b)}
                onChange={(e) => onPatchBullet(i, e.target.value)}
              />
              <button
                type="button"
                onClick={() => onRemoveBullet(i)}
                aria-label="Remove bullet"
                className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
    ) : null}
  </EntryShell>
);

const EducationCard = ({
  index,
  flags,
  onMove,
  edu,
  onPatch,
  onSwap,
  onRemove,
}: {
  index: number;
  flags: ReviewFlags;
  onMove: (to: MoveSection) => void;
  edu: CvEducation;
  onPatch: (patch: Partial<CvEducation>) => void;
  onSwap: () => void;
  onRemove: () => void;
}) => (
  <EntryShell
    index={index}
    from="education"
    onMove={onMove}
    flags={flagsAt(flags, `education.${index}`)}
    onSwap={onSwap}
    swapLabel="School ↔ Degree"
    onRemove={onRemove}
  >
    <Grid>
      <TextField
        flags={flagsAt(flags, `education.${index}.school`)}
        label="School"
        value={edu.school}
        onChange={(v) => onPatch({ school: v })}
      />
      <TextField
        flags={flagsAt(flags, `education.${index}.degree`)}
        label="Degree"
        value={edu.degree}
        onChange={(v) => onPatch({ degree: v })}
      />
      <TextField
        label="Field of study"
        value={edu.field}
        onChange={(v) => onPatch({ field: v })}
      />
      <TextField
        label="Notes"
        value={edu.notes ?? ""}
        onChange={(v) => onPatch({ notes: v })}
      />
      <TextField
        flags={flagsAt(flags, `education.${index}.startDate`)}
        label="Start"
        value={edu.startDate}
        onChange={(v) => onPatch({ startDate: v })}
      />
      <TextField
        flags={flagsAt(flags, `education.${index}.endDate`)}
        label="End"
        value={edu.endDate}
        onChange={(v) => onPatch({ endDate: v })}
      />
    </Grid>
  </EntryShell>
);

const CertificationCard = ({
  index,
  flags,
  onMove,
  cert,
  onPatch,
  onRemove,
}: {
  index: number;
  flags: ReviewFlags;
  onMove: (to: MoveSection) => void;
  cert: CvCertification;
  onPatch: (patch: Partial<CvCertification>) => void;
  onRemove: () => void;
}) => (
  <EntryShell index={index} from="certifications" onMove={onMove} flags={flagsAt(flags, `certifications.${index}`)} onRemove={onRemove}>
    <Grid>
      <TextField
        label="Name"
        value={cert.name}
        onChange={(v) => onPatch({ name: v })}
        fullSpan
      />
      <TextField
        label="Issuer"
        value={cert.issuer}
        onChange={(v) => onPatch({ issuer: v })}
      />
      <TextField
        label="Date"
        value={cert.date ?? ""}
        onChange={(v) => onPatch({ date: v })}
      />
    </Grid>
  </EntryShell>
);
