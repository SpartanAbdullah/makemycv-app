"use client";

import { useFixFocusRequest } from "@/hooks/useFixFocusRequest";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { educationSchema } from "../../../lib/schemas/cvSchemas";
import { createEmptyItems, useCvStore } from "../../../lib/store/cvStore";
import { useUiStore } from "../../../lib/store/uiStore";
import { Field } from "../../forms/Field";
import { Switch } from "../../forms/Switch";
import { useBlurFeedback } from "../../forms/useBlurFeedback";
import { fieldValidators } from "../../../lib/validation/cvRequirements";
import { Repeater } from "../../forms/Repeater";
import { NavigationButtons } from "../NavigationButtons";
import { StepHeader } from "../StepHeader";
import {
  sanitizeCompanyName,
  sanitizeCompanyNameLive,
  sanitizeJobTitle,
  sanitizeJobTitleLive,
} from "../../../lib/sanitize";
import type { CvEducation } from "../../../lib/types/cv";
import { END_BEFORE_START_HINT, endsBeforeStart } from "../../../lib/utils/dateOrder";
import { Icon } from "../Icon";
import { CardIconBtn } from "./shared";

const ATTESTING_BODIES = [
  "MOFA \u2013 UAE Ministry of Foreign Affairs",
  "MOFAIC \u2013 Ministry of Foreign Affairs & Int\u2019l Cooperation",
  "HEC \u2013 Higher Education Commission (Pakistan)",
  "WES \u2013 World Education Services (Canada)",
  "NARIC \u2013 UK ENIC National Recognition",
  "NOOSR \u2013 Australia",
  "DATAFLOW \u2013 Healthcare / DHA / HAAD Verification",
  "Embassy Attestation \u2013 Home Country",
  "Notary / Legal Attestation",
] as const;

type EducationForm = { education: CvEducation[] };

export const EducationStep = ({
  onNext,
  onBack,
  onSkip,
}: {
  onNext: () => void;
  onBack: () => void;
  /** Education was the ONLY content step without Skip (Part 5 funnel walk,
   *  2026-08-04): with required fields inside the default entry card it was
   *  a hard wall for anyone whose highest qualification isn't a degree. */
  onSkip?: () => void;
}) => {
  const education = useCvStore((state) => state.data.education);
  const updateSection = useCvStore((state) => state.updateSection);
  const pushToast = useUiStore((s) => s.pushToast);
  const lastSerializedRef = useRef<string>(JSON.stringify(education));
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The pending (debounced) form→store write, so it can be FLUSHED when this
  // step unmounts. Until 2026-10 the cleanup only cleared the timer, which
  // threw away up to 250 ms of typing when the user hit Continue / Enter /
  // a step bead right after their last keystroke (caught by smoke:builder).
  const flushRef = useRef<(() => void) | null>(null);
  // First card opens by default — matching ExperienceStep — so a first-time
  // user lands on a typeable form, not a collapsed "Education 1" mystery
  // card (audit UX-12). This is a REQUIRED step.
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  // The fix queue names an entry as "education.<n>." (checker 3A): open it.
  useFixFocusRequest((field) => {
    const m = /^education\.(\d+)\./.exec(field);
    if (m) setOpenIndex(Number(m[1]));
  });
  // Blur-time validity feedback for required entry fields (guided feedback).
  const { fieldState, blurField, changeField } = useBlurFeedback();

  const {
    register,
    handleSubmit,
    control,
    watch,
    getValues,
    reset,
    setValue,
    formState: { errors, isDirty },
  } = useForm<EducationForm>({
    resolver: zodResolver(educationSchema),
    defaultValues: { education },
  });

  const { fields, append, remove, move, insert } = useFieldArray({
    control,
    name: "education",
  });

  // Deletion with undo (replaces a confirm dialog): capture the entry BEFORE
  // remove, then offer to re-insert it at its original position. The
  // debounced watch subscription persists both the removal and the restore.
  const handleRemoveEntry = (index: number) => {
    const removed = getValues(`education.${index}`);
    remove(index);
    if (!removed) return;
    pushToast("Education entry removed", {
      actionLabel: "Undo",
      onAction: () => {
        insert(index, removed);
        setOpenIndex(index);
      },
    });
  };

  useEffect(() => {
    if (!isDirty) reset({ education });
  }, [education, reset, isDirty]);

  useEffect(() => {
    lastSerializedRef.current = JSON.stringify(education);
  }, [education]);

  useEffect(() => {
    const subscription = watch((value) => {
      if (value.education) {
        // id-only filter, matching every other step. The old
        // `e.school && e.degree` condition silently DROPPED half-entered
        // entries from the store — type a university name, tap Back, and
        // it was gone (audit UX-6). Completion is gated separately by
        // educationSchema in lib/utils/stepValidation.ts.
        const next = (value.education ?? []).filter(
          (e): e is CvEducation => Boolean(e && e.id),
        );
        const nextSerialized = JSON.stringify(next);
        if (nextSerialized === lastSerializedRef.current) return;

        if (debounceRef.current) clearTimeout(debounceRef.current);
        const commit = () => {
          if (nextSerialized !== lastSerializedRef.current) {
            lastSerializedRef.current = nextSerialized;
            updateSection("education", next);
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

  const handleAddEntry = () => {
    append(createEmptyItems.education());
    setOpenIndex(fields.length);
  };

  // On failed submit, open the first card that has a validation error so the
  // inline messages are actually reachable inside the collapsed list.
  const onInvalid = (formErrors: FieldErrors<EducationForm>) => {
    const entryErrors = formErrors.education;
    if (!entryErrors) return;
    const firstErrorIndex = Object.keys(entryErrors)
      .map(Number)
      .filter((n) => Number.isInteger(n))
      .sort((a, b) => a - b)[0];
    if (firstErrorIndex !== undefined) setOpenIndex(firstErrorIndex);
  };

  return (
    <form
      onSubmit={handleSubmit(onNext, onInvalid)}
      style={{ display: "flex", flexDirection: "column", gap: 22 }}
    >
      <StepHeader stepId="education" />

      <section className="cv-step-card">
        <div>
          <Repeater title="Education entries">
            {fields.map((field, index) => {
              const isOpen = openIndex === index;
              const degree = watch(`education.${index}.degree`) || "";
              const school = watch(`education.${index}.school`) || "";
              const startDate = watch(`education.${index}.startDate`) || "";
              const endDate = watch(`education.${index}.endDate`) || "";
              const summaryLine = [degree, school, [startDate, endDate].filter(Boolean).join(" - ")].filter(Boolean).join(" | ");

              return (
                <div
                  key={field.id}
                  className="cv-entry-card"
                  // No auto-fold on blur (removed 2026-10, audit F02/WP-3):
                  // folding the card the moment focus left it moved the
                  // Continue button under the user's own click, and the
                  // click was lost. Cards fold via the header button.
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="flex w-full items-center justify-between px-5 py-3.5 text-left"
                  >
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-heading)" }} className="truncate">
                      {summaryLine || `Education ${index + 1}`}
                    </span>
                    <svg
                      className={`h-4 w-4 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                      style={{ color: "var(--text-faint)" }}
                      fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {isOpen && (
                    <div style={{ borderTop: "1px solid var(--border-soft)", padding: 20 }}>
                      <div className="flex items-center justify-end" style={{ gap: 6 }}>
                        {/* Reorder — education order (most-recent-first) is one
                            of the app's own ATS tips, but had no affordance
                            here (audit UX-13). */}
                        {fields.length > 1 && (
                          <>
                            <CardIconBtn
                              onClick={() => {
                                move(index, index - 1);
                                setOpenIndex(index - 1);
                              }}
                              disabled={index === 0}
                              label="Move up"
                            >
                              <Icon name="chevron-up" size={12} />
                            </CardIconBtn>
                            <CardIconBtn
                              onClick={() => {
                                move(index, index + 1);
                                setOpenIndex(index + 1);
                              }}
                              disabled={index === fields.length - 1}
                              label="Move down"
                            >
                              <Icon name="chevron-down" size={12} />
                            </CardIconBtn>
                          </>
                        )}
                        {fields.length > 1 && (
                          <button type="button" onClick={() => handleRemoveEntry(index)} className="cv-btn-danger">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="mt-2 grid gap-4 md:grid-cols-2">
                        <Field
                          label="Degree / Qualification"
                          error={errors.education?.[index]?.degree?.message}
                          feedback={{
                            state: fieldState(`degree-${index}`),
                            message:
                              "Degree is still empty — you can come back anytime",
                          }}
                        >
                          <input
                            className="cv-input"
                            placeholder="e.g. Bachelor of Business Administration"
                            {...register(`education.${index}.degree`)}
                            onChange={(e) => {
                              e.target.value = sanitizeJobTitleLive(e.target.value);
                              register(`education.${index}.degree`).onChange(e);
                              changeField(`degree-${index}`, fieldValidators.entryText(e.target.value));
                            }}
                            onBlur={(e) => {
                              e.target.value = sanitizeJobTitle(e.target.value);
                              register(`education.${index}.degree`).onChange(e);
                              register(`education.${index}.degree`).onBlur(e);
                              blurField(`degree-${index}`, fieldValidators.entryText(e.target.value));
                            }}
                          />
                        </Field>
                        <Field
                          label="School / University"
                          error={errors.education?.[index]?.school?.message}
                          feedback={{
                            state: fieldState(`school-${index}`),
                            message:
                              "School is still empty — you can come back anytime",
                          }}
                        >
                          <input
                            className="cv-input"
                            placeholder="e.g. American University of Sharjah"
                            autoComplete="organization"
                            spellCheck={false}
                            {...register(`education.${index}.school`)}
                            onChange={(e) => {
                              e.target.value = sanitizeCompanyNameLive(e.target.value);
                              register(`education.${index}.school`).onChange(e);
                              changeField(`school-${index}`, fieldValidators.entryText(e.target.value));
                            }}
                            onBlur={(e) => {
                              e.target.value = sanitizeCompanyName(e.target.value);
                              register(`education.${index}.school`).onChange(e);
                              register(`education.${index}.school`).onBlur(e);
                              blurField(`school-${index}`, fieldValidators.entryText(e.target.value));
                            }}
                          />
                        </Field>
                        <Field label="Field of study">
                          <input
                            className="cv-input"
                            placeholder="e.g. Finance"
                            {...register(`education.${index}.field`)}
                            onChange={(e) => {
                              e.target.value = sanitizeJobTitleLive(e.target.value);
                              register(`education.${index}.field`).onChange(e);
                            }}
                            onBlur={(e) => {
                              e.target.value = sanitizeJobTitle(e.target.value);
                              register(`education.${index}.field`).onChange(e);
                              register(`education.${index}.field`).onBlur(e);
                            }}
                          />
                        </Field>
                        <Field
                          label="Start year"
                          error={errors.education?.[index]?.startDate?.message}
                          feedback={{
                            state: fieldState(`startDate-${index}`),
                            message:
                              "Start year is still empty — you can come back anytime",
                          }}
                        >
                          <input
                            className="cv-input"
                            placeholder="e.g. 2018"
                            inputMode="numeric"
                            {...register(`education.${index}.startDate`)}
                            onChange={(e) => {
                              register(`education.${index}.startDate`).onChange(e);
                              changeField(`startDate-${index}`, fieldValidators.entryText(e.target.value));
                            }}
                            onBlur={(e) => {
                              register(`education.${index}.startDate`).onBlur(e);
                              blurField(`startDate-${index}`, fieldValidators.entryText(e.target.value));
                            }}
                          />
                        </Field>
                        {/* Same rule as a job's dates (lib/utils/dateOrder.ts). */}
                        <Field
                          label="End year"
                          notice={endsBeforeStart(startDate, endDate) ? END_BEFORE_START_HINT : undefined}
                        >
                          <input className="cv-input" placeholder="e.g. 2022" {...register(`education.${index}.endDate`)} />
                        </Field>
                        <Field label="Notes">
                          <input className="cv-input" placeholder="e.g. Graduated with distinction / GPA 3.8" {...register(`education.${index}.notes`)} />
                        </Field>
                      </div>

                      {/* Attested toggle */}
                      <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border-soft)" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                          <div>
                            <span className="cv-label" style={{ marginBottom: 0 }}>Degree attested</span>
                            <p style={{ fontSize: 12, color: "var(--ff-muted)", marginTop: 2 }}>Required for UAE government &amp; semi-government roles</p>
                          </div>
                          <Switch
                            checked={watch(`education.${index}.attested`) ?? false}
                            onChange={(v) => setValue(`education.${index}.attested`, v, { shouldDirty: true })}
                            ariaLabel="Degree attested"
                          />
                        </div>

                        {watch(`education.${index}.attested`) && (
                          <div style={{ marginTop: 12 }}>
                            <label className="cv-label" htmlFor={`attestingBody-${index}`}>Attesting body</label>
                            <select
                              id={`attestingBody-${index}`}
                              value={watch(`education.${index}.attestingBody`) ?? ""}
                              onChange={(e) => {
                                if (e.target.value === "__custom__") {
                                  setValue(`education.${index}.attestingBody`, "", { shouldDirty: true });
                                } else {
                                  setValue(`education.${index}.attestingBody`, e.target.value, { shouldDirty: true });
                                }
                              }}
                              className="cv-select"
                            >
                              <option value="">Select…</option>
                              {ATTESTING_BODIES.map((body) => (
                                <option key={body} value={body}>{body}</option>
                              ))}
                              <option value="__custom__">+ Add custom...</option>
                            </select>

                            {(watch(`education.${index}.attestingBody`) !== undefined &&
                              watch(`education.${index}.attestingBody`) !== "" &&
                              !(ATTESTING_BODIES as readonly string[]).includes(watch(`education.${index}.attestingBody`) ?? "")) && (
                              <input
                                type="text"
                                value={watch(`education.${index}.attestingBody`) ?? ""}
                                onChange={(e) => setValue(`education.${index}.attestingBody`, e.target.value, { shouldDirty: true })}
                                placeholder="Type attesting body name..."
                                aria-label="Custom attesting body name"
                                className="cv-input"
                                style={{ marginTop: 8 }}
                                autoFocus
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {/* Under the list on every step that has one (detail sweep F56). */}
            <button
              type="button"
              onClick={handleAddEntry}
              className="cv-btn-ghost"
            >
              <Icon name="plus" size={14} />
              Add education
            </button>
          </Repeater>
        </div>

        {errors.education?.message && (
          <p style={{ marginTop: 12, fontSize: 12.5, color: "var(--ff-red)", fontWeight: 500 }}>{errors.education?.message}</p>
        )}

        <div className="cv-tip-box" style={{ marginTop: 16 }}>
          <Icon name="sparkle" size={11} style={{ verticalAlign: "-2px" }} /> Include graduation dates. If your degree was earned outside the UAE, note whether it has been attested by MOFA or the relevant emirate authority.
        </div>
      </section>

      <NavigationButtons
        onBack={onBack}
        onNext={handleSubmit(onNext, onInvalid)}
        showSkip={Boolean(onSkip)}
        onSkip={onSkip}
      />
    </form>
  );
};
