"use client";

import { useFixFocusRequest } from "@/hooks/useFixFocusRequest";
import { Fragment, useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, type FieldErrors, type Resolver } from "react-hook-form";
import { createEmptyItems, useCvStore } from "../../../lib/store/cvStore";
import { onExternalWrite } from "../../../lib/externalWrite";
import { useUiStore } from "../../../lib/store/uiStore";
import { Field } from "../../forms/Field";
import { AutoGrowTextarea } from "../../forms/AutoGrowTextarea";
import { useBlurFeedback } from "../../forms/useBlurFeedback";
import { fieldValidators, isBlankExperience } from "../../../lib/validation/cvRequirements";
import { NavigationButtons } from "../NavigationButtons";
import { StepHeader } from "../StepHeader";
import { Icon } from "../Icon";
import { countUnfilled, hasPlaceholder, resolvePlaceholders } from "../../../lib/ai/placeholders";
import { NumberFills, WithoutNumberNote, emptyFills } from "../../ai/NumberFills";
import { BoardRolesEditor } from "../BoardRolesEditor";
import { trackLayerAction } from "../../../lib/analyticsEvents";
import { useSeniority } from "../../../hooks/useSeniority";
import { BulletRow } from "../BulletRow";
import BulletCoach, { StarterBullets } from "../BulletCoach";
import { starterExamples } from "../../../lib/bulletCoach";
import { CardIconBtn } from "./shared";
import { AiDisclosure } from "../AiDisclosure";
import { MAX_BULLETS, splitPastedBulletText } from "../../../lib/utils/bullets";
import { suggestionsForRole } from "../../../lib/data/ideaSuggestions";
import { inferRoleFamily } from "../../../lib/data/roleFamily";
import { canTailorByDomain } from "../../../lib/utils/entitlements";
import { useAIImprove } from "../../../hooks/useAIImprove";
import { describeRetryAfter } from "../../../lib/ai/improveOutcome";
import {
  sanitizeJobTitle,
  sanitizeJobTitleLive,
  sanitizeCompanyName,
  sanitizeCompanyNameLive,
  sanitizeLocation,
  sanitizeLocationLive,
  sanitizePlainText,
} from "../../../lib/sanitize";
import type { CvExperience } from "../../../lib/types/cv";
import { endsBeforeStart } from "../../../lib/utils/dateOrder";
import {
  ROLE_FIELD_LABELS,
  ROLE_FIELD_MESSAGES,
  pruneUntouchedRoles,
  restoreRoles,
  roleProblems,
} from "../../../lib/utils/experienceRoles";
import { MonthYearField } from "../../forms/MonthYearField";
import { experienceBlockReason, trackExperienceAction } from "../../../lib/analyticsEvents";

type ExperienceForm = { experience: CvExperience[] };

/**
 * What Continue checks (4A, 2026-12-20): lib/utils/experienceRoles.ts. A card
 * nobody typed in is not judged; a role with something in it needs a job
 * title, a company, a start date and one achievement, and each message names
 * its field by the label on the screen. The shared zod schema for this list
 * is not used here any more: it failed an untouched second card, in words
 * that named the field "Role" where the screen says "Job title", and an
 * empty achievement row, with nothing drawn for the row.
 */
const experienceResolver: Resolver<ExperienceForm> = async (values) => {
  const byRole: Record<number, Record<string, { type: string; message: string }>> = {};
  (values.experience ?? []).forEach((role, index) => {
    const missing = roleProblems(role);
    if (missing.length === 0) return;
    byRole[index] = Object.fromEntries(
      missing.map((field) => [field, { type: "required", message: ROLE_FIELD_MESSAGES[field] }]),
    );
  });
  if (Object.keys(byRole).length === 0) return { values, errors: {} };
  return { values: {}, errors: { experience: byRole } as unknown as FieldErrors<ExperienceForm> };
};

export const ExperienceStep = ({
  onNext,
  onBack,
  onSkip,
}: {
  onNext: () => void;
  onBack: () => void;
  onSkip?: () => void;
}) => {
  const experience = useCvStore((state) => state.data.experience);
  const updateSection = useCvStore((state) => state.updateSection);
  const pushToast = useUiStore((s) => s.pushToast);
  const lastSerializedRef = useRef<string>(JSON.stringify(experience));
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The pending (debounced) form→store write, so it can be FLUSHED when this
  // step unmounts. Until 2026-10 the cleanup only cleared the timer, which
  // threw away up to 250 ms of typing when the user hit Continue / Enter /
  // a step bead right after their last keystroke (caught by smoke:builder).
  const flushRef = useRef<(() => void) | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  // The fix queue names a role as "experience.<n>." (checker 3A): open it.
  useFixFocusRequest((field) => {
    const m = /^experience\.(\d+)\./.exec(field);
    if (m) setOpenIndex(Number(m[1]));
  });
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    getValues,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<ExperienceForm>({
    resolver: experienceResolver,
    defaultValues: { experience },
  });

  const { seniority } = useSeniority();
  const { fields, append, remove, update, move, insert } = useFieldArray({
    control,
    name: "experience",
  });

  // Deletion with undo (replaces a confirm dialog): capture the entry BEFORE
  // remove, then offer to re-insert it at its original position. The
  // debounced watch subscription persists both the removal and the restore.
  const handleRemoveRole = (index: number) => {
    const removed = getValues(`experience.${index}`);
    remove(index);
    if (!removed) return;
    pushToast("Role removed", {
      actionLabel: "Undo",
      onAction: () => {
        insert(index, removed);
        setOpenIndex(index);
      },
    });
  };

  const adjustOpenIndexForMove = (from: number, to: number) => {
    setOpenIndex((prev) => {
      if (prev === null) return prev;
      if (prev === from) return to;
      if (from < prev && to >= prev) return prev - 1;
      if (from > prev && to <= prev) return prev + 1;
      return prev;
    });
  };

  const reorder = (from: number, to: number) => {
    if (from === to) return;
    if (to < 0 || to >= fields.length) return;
    move(from, to);
    adjustOpenIndexForMove(from, to);
  };

  const [focusedBullet, setFocusedBullet] = useState<{
    itemIndex: number;
    bulletIndex: number;
  } | null>(null);

  /* ── Inline AI suggestions, per role index ── */
  const {
    improve,
    results: aiResults,
    isLoading: aiLoading,
    error: aiError,
    clearResults: aiClear,
  } = useAIImprove();
  const [aiActiveIndex, setAiActiveIndex] = useState<number | null>(null);
  // Which role's static UAE idea panel is expanded (zero-AI suggestions).
  const [ideasOpenIndex, setIdeasOpenIndex] = useState<number | null>(null);
  // Suggestions queue per role. Accepting merges into bullets[]; rejecting
  // drops the suggestion from the queue.
  const [suggestions, setSuggestions] = useState<Record<number, string[]>>({});
  // Blur-time validity feedback for required entry fields (guided feedback).
  const { fieldState, blurField, changeField } = useBlurFeedback();
  // When the hook returns results, route them into the active role's queue.
  useEffect(() => {
    if (aiActiveIndex === null) return;
    if (aiLoading) return;
    if (aiResults.length === 0) return;
    setSuggestions((prev) => ({
      ...prev,
      [aiActiveIndex]: [...(prev[aiActiveIndex] ?? []), ...aiResults],
    }));
    aiClear();
    setAiActiveIndex(null);
  }, [aiResults, aiLoading, aiActiveIndex, aiClear]);

  const handleGenerateBullets = (index: number) => {
    const entry = getValues(`experience.${index}`);
    if (!entry) return;
    setAiActiveIndex(index);
    aiClear();
    improve({
      type: "bullets",
      // Per-entry: a past role's bullets should reflect THAT role's domain,
      // not the person's global target domain.
      domain: canTailorByDomain() ? inferRoleFamily(entry.role).family : undefined,
      jobTitle: entry.role,
      company: entry.company,
      existingBullets: entry.bullets?.filter(Boolean),
    });
  };

  // `suggestion` is the queue key (the text as generated); `finalText` is what
  // the user accepted after filling in any {{number}} placeholder. Text that
  // still carries a placeholder is never inserted (audit F31).
  const acceptSuggestion = (index: number, suggestion: string, finalText: string) => {
    const entry = getValues(`experience.${index}`);
    if (!entry) return;
    const clean = finalText.trim();
    if (!clean || hasPlaceholder(clean)) return;
    const existing = (entry.bullets || []).filter(Boolean);
    if (existing.length >= MAX_BULLETS) return;
    update(index, { ...entry, bullets: [...existing, clean] });
    setSuggestions((prev) => ({
      ...prev,
      [index]: (prev[index] ?? []).filter((s) => s !== suggestion),
    }));
  };

  const rejectSuggestion = (index: number, suggestion: string) => {
    setSuggestions((prev) => ({
      ...prev,
      [index]: (prev[index] ?? []).filter((s) => s !== suggestion),
    }));
  };

  // Insert a static UAE idea bullet. If the last bullet is empty, fill it in
  // place (so the user isn't left with a dangling blank); otherwise append.
  const insertIdeaBullet = (index: number, text: string) => {
    const entry = getValues(`experience.${index}`);
    if (!entry) return;
    const current = entry.bullets ?? [];
    const filled = current.filter(Boolean);
    if (filled.length >= MAX_BULLETS) return;
    const lastIsEmpty = current.length > 0 && !current[current.length - 1]?.trim();
    const next = lastIsEmpty
      ? [...current.slice(0, -1), text]
      : [...current, text];
    update(index, { ...entry, bullets: next });
  };

  useEffect(() => {
    if (!isDirty) reset({ experience });
  }, [experience, reset, isDirty]);

  // An accepted AI rewrite (or its Undo) changed a bullet in the store on
  // purpose: take it even when this form has been typed in, or the next
  // keystroke would write the old line back (lib/externalWrite.ts).
  useEffect(
    () =>
      onExternalWrite(() => {
        const fresh = useCvStore.getState().data.experience;
        lastSerializedRef.current = JSON.stringify(fresh);
        reset({ experience: fresh });
      }),
    [reset],
  );

  useEffect(() => {
    lastSerializedRef.current = JSON.stringify(experience);
  }, [experience]);

  useEffect(() => {
    const subscription = watch((value) => {
      if (value.experience) {
        const next = (value.experience ?? []).filter(
          (role): role is CvExperience => Boolean(role && role.id),
        );
        const nextSerialized = JSON.stringify(next);
        if (nextSerialized === lastSerializedRef.current) return;
        if (debounceRef.current) clearTimeout(debounceRef.current);
        const commit = () => {
          if (nextSerialized !== lastSerializedRef.current) {
            lastSerializedRef.current = nextSerialized;
            updateSection("experience", next);
          }
        };
        flushRef.current = commit;
        debounceRef.current = setTimeout(() => {
          flushRef.current = null;
          commit();
        }, 250);
      }
    });
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        // Flush, don't drop: the user's last edit must reach the store.
        flushRef.current?.();
        flushRef.current = null;
      }
      subscription.unsubscribe();
    };
  }, [watch, updateSection]);

  const addBullet = (index: number) => {
    const currentItem = getValues(`experience.${index}`);
    if (!currentItem) return;
    const currentBullets = currentItem.bullets || [];
    if (currentBullets.length >= MAX_BULLETS) return;
    update(index, { ...currentItem, bullets: [...currentBullets, ""] });
  };

  const removeBullet = (index: number, bulletIndex: number) => {
    const currentItem = getValues(`experience.${index}`);
    if (!currentItem) return;
    const currentBullets = currentItem.bullets || [];
    const next = currentBullets.filter((_, i) => i !== bulletIndex);
    update(index, { ...currentItem, bullets: next.length ? next : [""] });
  };

  const splitFocusedBullet = (index: number) => {
    if (!focusedBullet || focusedBullet.itemIndex !== index) return;
    const currentItem = getValues(`experience.${index}`);
    if (!currentItem) return;
    const currentBullets = currentItem.bullets || [];
    const rawValue = currentBullets[focusedBullet.bulletIndex] || "";
    const split = splitPastedBulletText(rawValue, MAX_BULLETS);
    if (split.length <= 1) return;
    const before = currentBullets.slice(0, focusedBullet.bulletIndex);
    const after = currentBullets.slice(focusedBullet.bulletIndex + 1);
    const availableSlots = Math.max(
      1,
      MAX_BULLETS - before.length - after.length,
    );
    const next = [
      ...before,
      ...split.slice(0, availableSlots),
      ...after,
    ];
    update(index, { ...currentItem, bullets: next.length ? next : [""] });
  };

  // "Is there a job on this CV?" for the helper line at the top. A card the
  // user has not typed in (the one a new CV starts with) is not a job.
  const hasRealRole = experience.some((role) => !isBlankExperience(role));

  const handleAddRole = () => {
    append(createEmptyItems.experience());
    setOpenIndex(fields.length);
  };

  // Failed submit with errors inside a collapsed card is invisible — open
  // the first entry that has a validation error so the user can see it.
  const openFirstErroredEntry = (formErrors: FieldErrors<ExperienceForm>) => {
    const firstErrored = Object.keys(formErrors.experience ?? {})
      .map(Number)
      .filter(Number.isInteger)
      .sort((a, b) => a - b)[0];
    if (typeof firstErrored === "number") setOpenIndex(firstErrored);
    // Which kind of field stopped Continue, as a category. Never what was typed.
    const fieldsMissing = Object.values(formErrors.experience ?? {}).flatMap((role) =>
      role && typeof role === "object" ? Object.keys(role) : [],
    );
    trackExperienceAction("continue_blocked", experienceBlockReason(fieldsMissing));
  };

  // Continue with every role in order (4A). Cards nobody typed in come off
  // the list here, not before: while a role still has something to fix, the
  // cards keep their places. The list is written to the store at once (the
  // step unmounts on the next line and its pending debounced write holds the
  // list WITH the empty cards, so that write is dropped), and the toast's
  // Undo puts the cards back in the store, wherever the person is by then.
  const continueStep = (values: ExperienceForm) => {
    const { kept, removed } = pruneUntouchedRoles(values.experience ?? []);
    if (removed.length > 0) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = null;
      flushRef.current = null;
      lastSerializedRef.current = JSON.stringify(kept);
      updateSection("experience", kept);
      trackExperienceAction("empty_roles_removed");
      pushToast(removed.length === 1 ? "1 empty role removed" : `${removed.length} empty roles removed`, {
        actionLabel: "Undo",
        onAction: () => {
          const store = useCvStore.getState();
          store.updateSection("experience", restoreRoles(store.data.experience, removed));
          trackExperienceAction("empty_roles_restored");
        },
      });
    }
    onNext();
  };

  const swapDates = (index: number) => {
    const entry = getValues(`experience.${index}`);
    if (!entry) return;
    // Read both BEFORE writing either: `getValues` hands back the form's own
    // object, so after the first write `entry.startDate` is already the new
    // value and both boxes ended up with the same date.
    const start = entry.startDate ?? "";
    const end = entry.endDate ?? "";
    const options = { shouldDirty: true, shouldValidate: true } as const;
    setValue(`experience.${index}.startDate`, end, options);
    setValue(`experience.${index}.endDate`, start, options);
    trackExperienceAction("dates_swapped");
  };

  return (
    <form
      onSubmit={handleSubmit(continueStep, openFirstErroredEntry)}
      noValidate
      style={{ display: "flex", flexDirection: "column", gap: 22 }}
    >
      <StepHeader stepId="experience" />

      {/* Fresh-grad reassurance — a core UAE audience arrives with no work
          history and reads "your work history" as a wall. Skipping is a
          first-class path; say so before they hit required-field errors on
          a role they never had. ONE line, and only while the CV has no role
          (detail sweep F18): it used to be said twice, top and foot, in
          slightly different words, also to a CV with four jobs. */}
      {!hasRealRole && (
        <p
          style={{
            margin: "-10px 0 0",
            fontSize: 13,
            lineHeight: 1.5,
            color: "var(--ff-muted)",
          }}
        >
          No work experience yet? Internships, part-time roles, volunteer work
          and university projects all count: add them as roles. Or use{" "}
          <strong style={{ fontWeight: 600 }}>Skip for now</strong> below: a
          graduate CV leads with education, skills and projects instead.
        </p>
      )}

      {/* One AI button (4A): it used to stand here as well, for the first
          role only, under the same words as the button inside each role. The
          one inside the role, beside "Add bullet", is the one that is kept. */}

      {/* Roles list */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {fields.map((field, index) => {
          const isOpen = openIndex === index;
          const isDragging = draggingIndex === index;
          const isDropTarget =
            dragOverIndex === index &&
            draggingIndex !== null &&
            draggingIndex !== index;
          const role = watch(`experience.${index}.role`) || "";
          const company = watch(`experience.${index}.company`) || "";
          const startDate = watch(`experience.${index}.startDate`) || "";
          const endDate = watch(`experience.${index}.endDate`) || "";
          const isCurrent =
            watch(`experience.${index}.isCurrent`) || false;
          const location = watch(`experience.${index}.location`) || "";
          const summarySubLine = [
            company,
            location,
            [startDate, isCurrent ? "Present" : endDate]
              .filter(Boolean)
              .join(" – "),
          ]
            .filter(Boolean)
            .join(" · ");
          const canMoveUp = index > 0;
          const canMoveDown = index < fields.length - 1;
          const bullets = watch(`experience.${index}.bullets`) || [""];
          const filledBullets = bullets.filter(Boolean).length;
          const blanksInBullets = bullets.reduce(
            (sum: number, b: string | undefined) => sum + countUnfilled(b),
            0,
          );
          const roleSuggestions = suggestions[index] ?? [];
          // The card no longer auto-folds when its compulsory fields are
          // filled and focus leaves (audit F02: folding moved the Continue
          // button 219px under the pointer during the user's own click).

          return (
            <ExpandRoleCard
              key={field.id}
              isOpen={isOpen}
              isDragging={isDragging}
              isDropTarget={isDropTarget}
              onClick={() => setOpenIndex(isOpen ? null : index)}
              onDragStart={() => setDraggingIndex(index)}
              onDragOver={(e) => {
                if (draggingIndex === null || draggingIndex === index) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverIndex !== index) setDragOverIndex(index);
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                if (dragOverIndex === index) setDragOverIndex(null);
              }}
              onDrop={(e) => {
                if (draggingIndex === null) return;
                e.preventDefault();
                const from = draggingIndex;
                reorder(from, index);
                setDraggingIndex(null);
                setDragOverIndex(null);
              }}
              onDragEnd={() => {
                setDraggingIndex(null);
                setDragOverIndex(null);
              }}
              title={role || `Role ${index + 1}`}
              subline={summarySubLine}
              isCurrent={isCurrent}
            >
              {isOpen && (
                <div style={{ padding: 20, borderTop: "1px solid var(--ff-line)" }}>
                  {/* Actions row */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <div style={{ display: "flex", gap: 6 }}>
                      <CardIconBtn
                        onClick={() => reorder(index, index - 1)}
                        disabled={!canMoveUp}
                        label="Move up"
                      >
                        <Icon name="chevron-up" size={12} />
                      </CardIconBtn>
                      <CardIconBtn
                        onClick={() => reorder(index, index + 1)}
                        disabled={!canMoveDown}
                        label="Move down"
                      >
                        <Icon name="chevron-down" size={12} />
                      </CardIconBtn>
                    </div>
                    {fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRole(index)}
                        className="cv-btn-danger"
                      >
                        <Icon name="trash" size={12} />
                        Remove role
                      </button>
                    )}
                  </div>

                  {/* Fields grid */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 16,
                      marginBottom: 16,
                    }}
                    className="ff-exp-fields"
                  >
                    <Field
                      label={ROLE_FIELD_LABELS.role}
                      required
                      error={errors.experience?.[index]?.role?.message}
                      feedback={{
                        state: fieldState(`role-${index}`),
                        message:
                          "Job title is still empty — you can come back anytime",
                      }}
                    >
                      <input
                        className="cv-input"
                        placeholder="e.g. Operations Manager"
                        autoComplete="organization-title"
                        {...register(`experience.${index}.role`)}
                        onChange={(e) => {
                          e.target.value = sanitizeJobTitleLive(e.target.value);
                          register(`experience.${index}.role`).onChange(e);
                          changeField(`role-${index}`, fieldValidators.entryText(e.target.value));
                        }}
                        onBlur={(e) => {
                          e.target.value = sanitizeJobTitle(e.target.value);
                          register(`experience.${index}.role`).onChange(e);
                          register(`experience.${index}.role`).onBlur(e);
                          blurField(`role-${index}`, fieldValidators.entryText(e.target.value));
                        }}
                      />
                    </Field>
                    <Field
                      label={ROLE_FIELD_LABELS.company}
                      required
                      error={errors.experience?.[index]?.company?.message}
                      feedback={{
                        state: fieldState(`company-${index}`),
                        message:
                          "Company is still empty — you can come back anytime",
                      }}
                    >
                      <input
                        className="cv-input"
                        placeholder="e.g. Emaar Properties"
                        autoComplete="organization"
                        spellCheck={false}
                        {...register(`experience.${index}.company`)}
                        onChange={(e) => {
                          e.target.value = sanitizeCompanyNameLive(e.target.value);
                          register(`experience.${index}.company`).onChange(e);
                          changeField(`company-${index}`, fieldValidators.entryText(e.target.value));
                        }}
                        onBlur={(e) => {
                          e.target.value = sanitizeCompanyName(e.target.value);
                          register(`experience.${index}.company`).onChange(e);
                          register(`experience.${index}.company`).onBlur(e);
                          blurField(`company-${index}`, fieldValidators.entryText(e.target.value));
                        }}
                      />
                    </Field>
                    {/* Month and year (4A): a list and a number box in place
                        of one free-text box. What is stored is the same
                        string as before ("Jan 2024"); see MonthYearField. */}
                    <MonthYearField
                      field="startDate"
                      label={ROLE_FIELD_LABELS.startDate}
                      required
                      value={startDate}
                      error={errors.experience?.[index]?.startDate?.message}
                      onChange={(next) =>
                        setValue(`experience.${index}.startDate`, next, { shouldDirty: true, shouldValidate: Boolean(errors.experience) })
                      }
                    />
                    <MonthYearField
                      field="endDate"
                      label={ROLE_FIELD_LABELS.endDate}
                      optional
                      present={isCurrent}
                      value={endDate}
                      onChange={(next) =>
                        setValue(`experience.${index}.endDate`, next, { shouldDirty: true })
                      }
                    />
                    {/* An end that is certainly before the start
                        (lib/utils/dateOrder.ts) is the two dates in the wrong
                        boxes: say so and offer the fix in one press. It
                        follows the two values, never blur, and nothing is
                        blocked. Until it is fixed the CV prints the earlier
                        date first (formatDateRange), never the range
                        backwards. */}
                    {!isCurrent && endsBeforeStart(startDate, endDate) && (
                      <div
                        role="status"
                        data-testid="dates-reversed"
                        style={{
                          gridColumn: "1 / -1",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          gap: "6px 12px",
                          padding: "10px 12px",
                          borderRadius: 10,
                          background: "var(--ff-warn-soft)",
                          border: "1px solid #F7E2A3",
                          fontSize: 13,
                          lineHeight: 1.5,
                          color: "var(--ff-warn)",
                        }}
                      >
                        <span>The end date is earlier than the start date.</span>
                        <button
                          type="button"
                          onClick={() => swapDates(index)}
                          className="ff-hit-target"
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                            fontFamily: "var(--font-body)",
                            fontSize: 13,
                            fontWeight: 700,
                            color: "var(--ff-warn)",
                            textDecoration: "underline",
                            textUnderlineOffset: 2,
                          }}
                        >
                          Swap the dates
                        </button>
                      </div>
                    )}
                    <Field label={ROLE_FIELD_LABELS.location} optional>
                      <input
                        className="cv-input"
                        placeholder="e.g. Dubai"
                        autoComplete="address-level2"
                        {...register(`experience.${index}.location`)}
                        onChange={(e) => {
                          e.target.value = sanitizeLocationLive(e.target.value);
                          register(`experience.${index}.location`).onChange(e);
                        }}
                        onBlur={(e) => {
                          e.target.value = sanitizeLocation(e.target.value);
                          register(`experience.${index}.location`).onChange(e);
                          register(`experience.${index}.location`).onBlur(e);
                        }}
                      />
                    </Field>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 14,
                        color: "var(--ff-ink-2)",
                        marginTop: 28,
                      }}
                    >
                      <input
                        type="checkbox"
                        {...register(`experience.${index}.isCurrent`)}
                        style={{ accentColor: "var(--ff-accent)" }}
                      />
                      I currently work here
                    </label>
                  </div>

                  {/* Achievements header */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 10,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: "var(--font-display)",
                        fontSize: 15,
                        fontWeight: 600,
                        color: "var(--ff-ink)",
                      }}
                    >
                      {ROLE_FIELD_LABELS.bullets}
                    </div>
                    <div
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 10,
                        color: "var(--ff-muted)",
                        letterSpacing: "0.04em",
                      }}
                    >
                      {filledBullets} of {MAX_BULLETS}
                      {/* A ready-made idea leaves "__" where the user's own
                          figure goes. Counted here, on a line that is always
                          present, so nothing moves when the count changes;
                          the export dialog repeats it (audit 2026-11 A1). */}
                      {blanksInBullets > 0 && (
                        <span style={{ color: "var(--ff-warn)" }}>
                          {" · "}
                          {blanksInBullets} blank{blanksInBullets === 1 ? "" : "s"} (__) to fill
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Said by Continue only, in the field's own word. Until 4A a
                      role with no achievement stopped Continue with nothing
                      drawn here at all. */}
                  {errors.experience?.[index]?.bullets?.message && (
                    <p
                      role="alert"
                      data-testid="achievements-error"
                      style={{ margin: "0 0 10px", fontSize: 12, color: "var(--ff-red)" }}
                    >
                      {errors.experience?.[index]?.bullets?.message}
                    </p>
                  )}

                  <div className="cv-tip-box" style={{ marginBottom: 10 }}>
                    Start each line with an action verb and quantify the impact
                    (%, AED, headcount, project count).
                  </div>

                  {/* 4B: examples for a first job, while it has a title and
                      no bullet yet. Blanks, never figures. */}
                  {index === 0 && role.trim() && filledBullets === 0 && roleSuggestions.length === 0 && (
                    <StarterBullets
                      examples={starterExamples(suggestionsForRole(role).bullets)}
                      roleLabel={role.trim()}
                      onUse={(text) => insertIdeaBullet(index, text)}
                    />
                  )}

                  {/* Bullets list */}
                  <div
                    style={{ display: "flex", flexDirection: "column", gap: 8 }}
                  >
                    {bullets.map((_, bulletIndex) => (
                      <Fragment key={bulletIndex}>
                      <BulletRow
                        showMarker
                      >
                        <AutoGrowTextarea
                          placeholder="What did you achieve? Start with a verb, add a number."
                          aria-label={`Achievement ${bulletIndex + 1}`}
                          className="cv-input cv-textarea"
                          minHeight={56}
                          {...register(
                            `experience.${index}.bullets.${bulletIndex}`,
                          )}
                          onFocus={() =>
                            setFocusedBullet({
                              itemIndex: index,
                              bulletIndex,
                            })
                          }
                          onBlur={(e) => {
                            register(
                              `experience.${index}.bullets.${bulletIndex}`,
                            ).onBlur(e);
                            const cleaned = sanitizePlainText(e.target.value);
                            if (cleaned !== e.target.value)
                              e.target.value = cleaned;
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => removeBullet(index, bulletIndex)}
                          className="cv-btn-danger"
                          aria-label="Remove bullet"
                          style={{ alignSelf: "center" }}
                        >
                          <Icon name="trash" size={12} />
                        </button>
                      </BulletRow>
                      {/* 4B: one quiet tip under the bullet. It follows what is
                          in the box, never blur, and never blocks anything. */}
                      <BulletCoach
                        text={bullets[bulletIndex] ?? ""}
                        role={role}
                        label={`Achievement ${bulletIndex + 1}`}
                        onReplace={(next) =>
                          setValue(`experience.${index}.bullets.${bulletIndex}`, next, { shouldDirty: true })
                        }
                      />
                      </Fragment>
                    ))}

                    {/* AI suggestions */}
                    {roleSuggestions.map((s) => (
                      <SuggestionBullet
                        key={s}
                        text={s}
                        onAccept={(finalText) => acceptSuggestion(index, s, finalText)}
                        onReject={() => rejectSuggestion(index, s)}
                      />
                    ))}

                    {/* Loading state for active AI generation on this role */}
                    {aiLoading && aiActiveIndex === index && (
                      <SuggestionLoading />
                    )}

                    {/* Inline AI error — same affordances as the modal flow
                        (audit UX-15): rate-limited shows the support link,
                        other errors get a retry. */}
                    {aiError && aiActiveIndex === index && (
                      <div
                        data-testid={
                          aiError.code === "NOTHING_TO_SUGGEST"
                            ? "ai-nothing-to-suggest"
                            : "ai-inline-error"
                        }
                        // "Nothing to suggest" is an answer, not a fault —
                        // neutral surface and ink instead of the error red.
                        style={{
                          marginTop: 6,
                          padding: "10px 12px",
                          borderRadius: 10,
                          background:
                            aiError.code === "NOTHING_TO_SUGGEST" ? "var(--ff-sunken)" : "#FBEFED",
                          border:
                            aiError.code === "NOTHING_TO_SUGGEST"
                              ? "1px solid var(--ff-line)"
                              : "1px solid #F2D2CE",
                        }}
                      >
                        <p
                          style={{
                            fontSize: 12,
                            color:
                              aiError.code === "NOTHING_TO_SUGGEST"
                                ? "var(--ff-ink-2)"
                                : "var(--ff-red)",
                            fontWeight: 500,
                          }}
                        >
                          {aiError.message}
                          {describeRetryAfter(aiError.retryAfter)
                            ? ` You can use AI help again ${describeRetryAfter(aiError.retryAfter)}.`
                            : ""}
                        </p>
                        <div
                          style={{
                            marginTop: 6,
                            display: "flex",
                            gap: 14,
                            alignItems: "center",
                          }}
                        >
                          {aiError.code === "RATE_LIMITED" ? (
                            aiError.supportUrl && (
                              <a
                                href={aiError.supportUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: "var(--ff-accent-dark)",
                                  textDecoration: "underline",
                                  textUnderlineOffset: 2,
                                }}
                              >
                                Support MakeMyCV
                              </a>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleGenerateBullets(index)}
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                color: "var(--ff-ink)",
                                background: "none",
                                border: "none",
                                padding: 0,
                                cursor: "pointer",
                                textDecoration: "underline",
                                textUnderlineOffset: 2,
                              }}
                            >
                              Try again
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Add / Generate buttons */}
                  {/* Wraps instead of breaking the words inside a button on a
                      phone (detail sweep F15). */}
                  <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => addBullet(index)}
                      className="cv-btn-ghost"
                      disabled={filledBullets >= MAX_BULLETS}
                      style={{ width: "auto", whiteSpace: "nowrap" }}
                    >
                      <Icon name="plus" size={14} />
                      Add bullet
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateBullets(index)}
                      disabled={aiLoading && aiActiveIndex === index}
                      className="cv-btn-accent-outline"
                      style={{ flex: "1 1 auto", whiteSpace: "nowrap" }}
                    >
                      <Icon name="sparkle" size={13} />
                      {/* One name for the one action (detail sweep F19): this
                          read "Generate more with AI" even where AI had
                          written nothing yet. */}
                      {aiLoading && aiActiveIndex === index
                        ? "Generating…"
                        : "Suggest bullets with AI"}
                    </button>
                  </div>
                  {/* The sentence that says what is sent stays beside the one
                      button that sends it. */}
                  <AiDisclosure align="left" />

                  {/* UAE Idea Suggestions — instant, no AI quota used.
                      Click a ready-made, UAE-flavored bullet to insert it,
                      then fill in the blank (AED/%/headcount). */}
                  <IdeaPanel
                    open={ideasOpenIndex === index}
                    onToggle={() =>
                      setIdeasOpenIndex(ideasOpenIndex === index ? null : index)
                    }
                    role={role}
                    disabled={filledBullets >= MAX_BULLETS}
                    onInsert={(text) => insertIdeaBullet(index, text)}
                    existingBullets={bullets.filter(Boolean)}
                  />

                  {focusedBullet?.itemIndex === index && (
                    <button
                      type="button"
                      onClick={() => splitFocusedBullet(index)}
                      style={{
                        marginTop: 10,
                        fontFamily: "var(--font-body)",
                        fontSize: 12,
                        color: "var(--ff-muted)",
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                        textDecoration: "underline",
                        padding: 0,
                      }}
                    >
                      Split pasted text into bullets
                    </button>
                  )}
                </div>
              )}
            </ExpandRoleCard>
          );
        })}
      </div>

      {/* Add another role */}
      <button
        type="button"
        onClick={handleAddRole}
        className="cv-btn-ghost"
      >
        <Icon name="plus" size={14} />
        Add another role
      </button>

      {errors.experience?.message && (
        <p
          style={{
            fontSize: 12.5,
            color: "var(--ff-red)",
            fontWeight: 500,
          }}
        >
          {errors.experience?.message}
        </p>
      )}

      {/* Board & Advisory (seniority layer): its own quiet row, open from the
          start for a senior CV or one that already has seats. */}
      <BoardRolesEditor openByDefault={seniority === "senior"} />

      {/* Fresh-grad escape (audit UX-2): this used to be the only content
          step with no skip — a graduate with no formal experience hit a
          hard validation wall with zero guidance. The sentence that says so
          is at the top of the step. */}
      <NavigationButtons
        onBack={onBack}
        onNext={handleSubmit(continueStep, openFirstErroredEntry)}
        showSkip={Boolean(onSkip)}
        onSkip={
          onSkip &&
          (() => {
            trackExperienceAction("skip_clicked");
            onSkip();
          })
        }
      />

      <style>{`
        @media (max-width: 720px) {
          .ff-exp-fields { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </form>
  );
};

/* ─── Role card (header + expand body) ───────────────────── */
const ExpandRoleCard = ({
  isOpen,
  isDragging,
  isDropTarget,
  onClick,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  title,
  subline,
  isCurrent,
  children,
}: {
  isOpen: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  onClick: () => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  title: string;
  subline: string;
  isCurrent: boolean;
  children: React.ReactNode;
}) => (
  <div
    className="cv-entry-card"
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
    // No auto-fold on blur (removed 2026-10, audit F02). Folding the card the
    // moment focus left it shifted everything below by ~220px during the
    // user's own click on Continue / Add bullet. Cards fold via the header
    // chevron, "Add another role", or when a new role opens.
    style={{
      opacity: isDragging ? 0.5 : 1,
      transform: isDropTarget ? "translateY(-1px)" : undefined,
      boxShadow: isDropTarget
        ? "0 0 0 2px var(--ff-accent)"
        : undefined,
      transition: "opacity 150ms, box-shadow 150ms, transform 150ms",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "14px 20px",
      }}
    >
      <span
        role="button"
        tabIndex={-1}
        aria-label="Drag to reorder"
        draggable
        onDragStart={(e) => {
          onDragStart();
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={onDragEnd}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 22,
          height: 22,
          color: "var(--ff-faint)",
          cursor: "grab",
          flexShrink: 0,
          userSelect: "none",
        }}
      >
        <Icon name="drag" size={14} />
      </span>

      <button
        type="button"
        onClick={onClick}
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "space-between",
          textAlign: "left",
          background: "transparent",
          border: "none",
          padding: 0,
          cursor: "pointer",
          minWidth: 0,
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontFamily: "var(--font-display)",
              fontSize: isOpen ? 19 : 15,
              fontWeight: 600,
              color: "var(--ff-ink)",
              letterSpacing: "-0.01em",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {title}
          </div>
          {subline && (
            <div
              style={{
                fontFamily: "var(--font-body)",
                fontSize: 12.5,
                color: "var(--ff-muted)",
                marginTop: 2,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {subline}
            </div>
          )}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexShrink: 0,
            marginLeft: 12,
          }}
        >
          {isCurrent && (
            <span
              style={{
                fontFamily: "var(--font-body)",
                fontSize: 10,
                color: "var(--ff-accent)",
                background: "var(--ff-accent-soft)",
                padding: "4px 10px",
                borderRadius: 999,
                fontWeight: 600,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              ● Current
            </span>
          )}
          <span
            style={{
              transition: "transform 150ms",
              transform: isOpen ? "rotate(180deg)" : "none",
              color: "var(--ff-muted)",
              display: "inline-flex",
            }}
          >
            <Icon name="chevron-down" size={16} />
          </span>
        </div>
      </button>
    </div>
    {children}
  </div>
);

const SuggestionBullet = ({
  text,
  onAccept,
  onReject,
}: {
  text: string;
  onAccept: (finalText: string) => void;
  onReject: () => void;
}) => {
  // A suggestion can always be accepted (seniority layer, 2026-12). Where a
  // figure belongs there is a "How many?" box: filled, the person's own
  // number goes in; left empty, the number phrase comes out and a clean
  // sentence is inserted. No placeholder is ever printed and the AI never
  // supplies the figure (audit F31 stands).
  const [draft, setDraft] = useState(text);
  const [editing, setEditing] = useState(false);
  const [fills, setFills] = useState<string[]>([]);
  const blocked = !draft.trim();

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-start",
        gap: 10,
        padding: "12px 14px",
        background: "#F4FAF6",
        border: "1px dashed rgba(14,124,74,0.55)",
        borderRadius: 10,
        animation: "tip-enter 250ms ease both",
      }}
    >
      <span
        style={{
          width: 18,
          height: 18,
          borderRadius: 6,
          background: "var(--ff-accent)",
          color: "white",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
          marginTop: 1,
        }}
      >
        <Icon name="sparkle" size={11} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 10,
            color: "var(--ff-accent-dark)",
            letterSpacing: "0.1em",
            marginBottom: 4,
            fontWeight: 600,
            textTransform: "uppercase",
          }}
        >
          AI suggestion
        </div>
        {editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            aria-label="Edit suggestion"
            className="cv-input cv-textarea"
            style={{ fontSize: 14, lineHeight: 1.5, minHeight: 64 }}
          />
        ) : (
          <div
            style={{
              fontFamily: "var(--font-body)",
              fontSize: 14,
              color: "var(--ff-ink)",
              lineHeight: 1.5,
            }}
          >
            <NumberFills text={draft} fills={fills} onChange={setFills} />
          </div>
        )}
        {hasPlaceholder(draft) && !editing && <WithoutNumberNote text={draft} fills={fills} />}
      </div>
      {/* Words, not signs (4A): these were three 28px circles with a tick,
          a pencil and a cross. In a row of their own under the text, so the
          suggestion keeps the full width on a phone. */}
      <div style={{ flexBasis: "100%", display: "flex", flexWrap: "wrap", gap: 8, paddingLeft: 28 }}>
        <button
          type="button"
          onClick={() => {
            // Counted as a word: every box filled, or a number phrase dropped.
            if (hasPlaceholder(draft)) {
              trackLayerAction(emptyFills(draft, editing ? [] : fills) > 0 ? "ai_accept_number_dropped" : "ai_accept_numbers_filled");
            }
            onAccept(resolvePlaceholders(draft, editing ? [] : fills));
          }}
          disabled={blocked}
          aria-label="Accept suggestion"
          className="cv-btn-suggestion cv-btn-suggestion--accept"
        >
          Accept
        </button>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Edit suggestion"
            className="cv-btn-suggestion"
          >
            Edit
          </button>
        )}
        <button
          type="button"
          onClick={onReject}
          aria-label="Reject suggestion"
          className="cv-btn-suggestion"
        >
          Reject
        </button>
      </div>
    </div>
  );
};

/* ─── UAE Idea Suggestions panel (static, zero-AI) ───────────
   Replicates the cvtoolspro "Idea Suggestion" affordance with a
   UAE-flavored phrase library. Collapsed by default to avoid clutter;
   when open, lists role-matched bullets with a one-tap insert. */
const IdeaPanel = ({
  open,
  onToggle,
  role,
  disabled,
  onInsert,
  existingBullets,
}: {
  open: boolean;
  onToggle: () => void;
  role: string;
  disabled: boolean;
  onInsert: (text: string) => void;
  existingBullets: string[];
}) => {
  const match = suggestionsForRole(role, existingBullets);
  return (
    <div style={{ marginTop: 10 }}>
      <button
        type="button"
        onClick={onToggle}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          fontFamily: "var(--font-body)",
          fontSize: 13,
          fontWeight: 600,
          color: "var(--ff-ink)",
          background: "transparent",
          border: "none",
          cursor: "pointer",
          padding: 0,
        }}
        aria-expanded={open}
      >
        <Icon name="lightbulb" size={14} />
        {open ? "Hide idea bullets" : "Need ideas? See ready-made bullets"}
        <span
          style={{
            transition: "transform 150ms",
            transform: open ? "rotate(180deg)" : "none",
            display: "inline-flex",
            color: "var(--ff-muted)",
          }}
        >
          <Icon name="chevron-down" size={12} />
        </span>
      </button>

      {open && (
        <div
          style={{
            marginTop: 10,
            padding: 14,
            background: "var(--ff-sunken)",
            border: "1px solid var(--ff-line)",
            borderRadius: 12,
          }}
        >
          <div
            style={{
              fontFamily: "var(--font-body)",
              fontSize: 10,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--ff-muted)",
              marginBottom: 10,
            }}
          >
            {match.label} · tap to add, then fill the blank
          </div>

          {match.bullets.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--ff-muted)" }}>
              You&apos;ve used all the ready-made ideas for this role — try
              &quot;Generate more&quot; for fresh AI bullets.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {match.bullets.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => onInsert(idea)}
                  disabled={disabled}
                  className="ff-hit-target"
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    textAlign: "left",
                    padding: "10px 12px",
                    background: "var(--ff-card)",
                    border: "1px solid var(--ff-line)",
                    borderRadius: 10,
                    cursor: disabled ? "not-allowed" : "pointer",
                    opacity: disabled ? 0.5 : 1,
                    width: "100%",
                  }}
                >
                  <span
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 6,
                      background: "var(--ff-accent-soft)",
                      color: "var(--ff-accent-dark)",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  >
                    <Icon name="plus" size={11} />
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-body)",
                      fontSize: 13.5,
                      color: "var(--ff-ink-2)",
                      lineHeight: 1.5,
                    }}
                  >
                    {idea}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const SuggestionLoading = () => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "12px 14px",
      background: "#F4FAF6",
      border: "1px dashed rgba(14,124,74,0.40)",
      borderRadius: 10,
    }}
  >
    <span
      style={{
        width: 14,
        height: 14,
        border: "2px solid var(--ff-line-strong)",
        borderTopColor: "var(--ff-accent)",
        borderRadius: "50%",
        animation: "spin 1s linear infinite",
      }}
    />
    <span
      style={{
        fontFamily: "var(--font-body)",
        fontSize: 13,
        color: "var(--ff-accent-dark)",
        fontWeight: 500,
      }}
    >
      Claude is writing UAE-specific bullets…
    </span>
  </div>
);

