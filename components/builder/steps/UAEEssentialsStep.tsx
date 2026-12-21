"use client";

import { useFixFocusRequest } from "@/hooks/useFixFocusRequest";
import { useEffect, useRef, useState } from "react";
import {
  AVAILABILITY_OPTIONS,
  DRIVING_LICENCE_OPTIONS,
  VISA_STATUS_OPTIONS,
} from "../../../lib/data/uaeOptions";
import { useForm } from "react-hook-form";
import { Switch } from "../../forms/Switch";
import { trackLayerAction } from "../../../lib/analyticsEvents";
import {
  PRINT_BIAS_NOTE,
  printValue,
  printsOnCv,
  setPrintSwitch,
  setPrintValue,
  type PrintField,
} from "../../../lib/utils/printChoice";
import { useCvStore } from "../../../lib/store/cvStore";
import { Field } from "../../forms/Field";
import { NavigationButtons } from "../NavigationButtons";
import { StepHeader } from "../StepHeader";
import { UAEDot } from "../UAEDot";
import { Icon } from "../Icon";
import {
  sanitizeLocation,
  sanitizeLocationLive,
  sanitizeNationality,
  sanitizeNationalityLive,
  sanitizeURL,
  validateLinkedIn,
  validateURL,
} from "../../../lib/sanitize";
import type { CvPersonal } from "../../../lib/types/cv";

const ICON_INPUT_PAD = 40;

/**
 * UAEEssentialsStep — UAE-recruiter signals (visa, availability, driving
 * licence) plus optional extras (LinkedIn, Website, Nationality, Country,
 * Date of birth). Sits between Contact and Summary in the builder flow.
 *
 * Shares the `personal` store slice with PersonalStep. Only one step is
 * mounted at a time, so there is no simultaneous-write race — but that was
 * never the real hazard. This step used to write the WHOLE slice from its own
 * form snapshot, which does not contain the fields it doesn't render (photo,
 * showPhoto, firstName…), so every edit here silently blanked them (audit
 * A-W1-014). Writes are now narrowed to OWNED_FIELDS below.
 *
 * Deliberately has NO zod resolver: every field on this screen is optional,
 * and binding the full personalSchema meant an invalid firstName/email —
 * fields that are not even on this screen — silently killed the Continue
 * button (audit UX-3).
 */

/** The personal fields THIS step registers. See PersonalStep for the split. */
const OWNED_FIELDS = [
  "nationality",
  "country",
  "dateOfBirth",
  "visaStatus",
  "drivingLicense",
  "availability",
  "linkedin",
  "website",
] as const;

/**
 * The personal details as this form shows them: nationality and date of
 * birth appear in their boxes whether the CV prints them or holds them
 * (lib/utils/printChoice.ts). The form never sees the "held" fields.
 */
const formView = (p: CvPersonal): CvPersonal => ({
  ...p,
  nationality: printValue(p, "nationality"),
  dateOfBirth: printValue(p, "dateOfBirth"),
});

const pickOwned = (source: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};
  for (const key of OWNED_FIELDS) {
    if (key in source) out[key] = source[key];
  }
  return out;
};

/**
 * A saved value that is not in the option list (CVs saved before the lists
 * were fixed, e.g. "Residence visa, transferable"). Without an <option> for
 * it the select rendered blank while the value still printed on the CV, so
 * the person could not see what the field held (2026-11-21). The value is
 * kept as written; picking a listed option replaces it.
 */
const legacyOption = (value: string | undefined, options: readonly string[]) =>
  value && !options.includes(value) ? (
    <option key={value} value={value}>
      {value}
    </option>
  ) : null;

const serializeOwned = (source: Record<string, unknown>) =>
  JSON.stringify(OWNED_FIELDS.map((key) => source[key] ?? ""));
export const UAEEssentialsStep = ({
  onNext,
  onBack,
  onSkip,
}: {
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) => {
  const personal = useCvStore((state) => state.data.personal);
  const updateSection = useCvStore((state) => state.updateSection);
  const lastSerializedRef = useRef<string>(
    serializeOwned(formView(personal) as unknown as Record<string, unknown>),
  );
  // "Print on my CV" for nationality and date of birth (seniority layer,
  // 2026-12). Off for a value typed here for the first time; on for a value
  // the CV already prints (a saved CV, an imported file). The switch moves
  // the text between the printed field and a held one: nothing is deleted
  // and no template has to know.
  const [printOn, setPrintOn] = useState<Record<PrintField, boolean>>(() => ({
    nationality: printsOnCv(personal, "nationality"),
    dateOfBirth: printsOnCv(personal, "dateOfBirth"),
  }));
  const printOnRef = useRef(printOn);
  printOnRef.current = printOn;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The pending (debounced) form→store write, so it can be FLUSHED when this
  // step unmounts. Until 2026-10 the cleanup only cleared the timer, which
  // threw away up to 250 ms of typing when the user hit Continue / Enter /
  // a step bead right after their last keystroke (caught by smoke:builder).
  const flushRef = useRef<(() => void) | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string | null>
  >({});

  const setFieldError = (field: string, error: string | null) =>
    setFieldErrors((prev) => ({ ...prev, [field]: error }));

  // Local "has content" tint (B7) for LinkedIn and Website: Field's own
  // tint does not know about their warning, so it is switched off there
  // (filledTint={false}) and kept here. Same contract: seed from the stored
  // value, update on blur, border-only via .cv-input-filled. A URL
  // warning suppresses the tint (explicit feedback always wins).
  const [extrasFilled, setExtrasFilled] = useState(() => ({
    linkedin: (personal.linkedin ?? "").trim() !== "",
    website: (personal.website ?? "").trim() !== "",
  }));

  // Extras are optional → folded by default. Open on mount only if the user
  // already has content in there (e.g. an imported CV) so nothing hides silently.
  // The fix queue can ask for a field inside the folded extras (checker 3A).
  useFixFocusRequest((field) => {
    if (["linkedin", "website", "country", "dateOfBirth"].includes(field)) setExtrasOpen(true);
  });
  const [extrasOpen, setExtrasOpen] = useState(() =>
    Boolean(
      (personal.linkedin ?? "").trim() ||
        (personal.website ?? "").trim() ||
        (personal.country ?? "").trim() ||
        printValue(personal, "dateOfBirth").trim(),
    ),
  );

  const togglePrint = (field: PrintField, on: boolean) => {
    setPrintOn((prev) => ({ ...prev, [field]: on }));
    printOnRef.current = { ...printOnRef.current, [field]: on };
    // Which switch and which way; never the value.
    trackLayerAction(`print_${field === "dateOfBirth" ? "dob" : "nationality"}_${on ? "on" : "off"}`);
    // Anything typed a moment ago goes in first, then the text is moved.
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
      flushRef.current?.();
      flushRef.current = null;
    }
    const current = useCvStore.getState().data.personal;
    updateSection("personal", setPrintSwitch(current, field, on));
  };

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
  } = useForm<CvPersonal>({
    defaultValues: formView(personal),
  });

  // Store → form. lastSerializedRef holds the owned fields as this form last
  // wrote them, so a store value that differs came from OUTSIDE the form — a
  // CV import, storage hydration, a reset — and the form must take it even
  // after the user has typed (production QA P1, 2026-10-31: the old
  // `if (!isDirty) reset()` skipped exactly that case, and the next keystroke
  // wrote the stale typed name / email back over the imported CV). A pending
  // debounced write from before the change is dropped, not flushed, for the
  // same reason. The form's own writes match the ref, so typing never resets.
  useEffect(() => {
    const serialized = serializeOwned(
      formView(personal) as unknown as Record<string, unknown>,
    );
    if (serialized === lastSerializedRef.current) return;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    flushRef.current = null;
    lastSerializedRef.current = serialized;
    // A CV from outside (an import, a reset) brings its own print state.
    setPrintOn((prev) => ({
      nationality: printValue(personal, "nationality").trim() ? printsOnCv(personal, "nationality") : prev.nationality,
      dateOfBirth: printValue(personal, "dateOfBirth").trim() ? printsOnCv(personal, "dateOfBirth") : prev.dateOfBirth,
    }));
    reset(formView(personal));
  }, [personal, reset]);

  useEffect(() => {
    const subscription = watch((value) => {
      const nextSerialized = serializeOwned(value as Record<string, unknown>);
      if (nextSerialized === lastSerializedRef.current) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      const commit = () => {
        if (nextSerialized !== lastSerializedRef.current) {
          lastSerializedRef.current = nextSerialized;
          // Merge only this step's fields over the live store — never replace
          // the slice. See the header comment and PersonalStep.
          const current = useCvStore.getState().data.personal;
          let merged = {
            ...current,
            ...pickOwned(value as Record<string, unknown>),
          } as CvPersonal;
          // Nationality and date of birth go where their switch says:
          // into the printed field, or into the held one.
          for (const field of ["nationality", "dateOfBirth"] as const) {
            merged = setPrintValue(merged, field, String((value as Record<string, unknown>)[field] ?? ""), printOnRef.current[field]);
          }
          // What the form will see of the store, so the store → form effect
          // above recognises this write as the form's own.
          lastSerializedRef.current = serializeOwned(
            formView(merged) as unknown as Record<string, unknown>,
          );
          updateSection("personal", merged);
        }
      };
      flushRef.current = commit;
      debounceRef.current = setTimeout(() => {
        flushRef.current = null;
        commit();
      }, 250);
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

  return (
    <form
      onSubmit={handleSubmit(onNext)}
      style={{ display: "flex", flexDirection: "column", gap: 22 }}
    >
      <StepHeader stepId="uaeEssentials" />

      {/* UAE Essentials block */}
      <section
        style={{
          padding: 22,
          background: "var(--ff-accent-soft)",
          border: "1px solid rgba(14,124,74,0.30)",
          borderRadius: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 16,
          }}
        >
          <UAEDot size={13} />
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 15,
              fontWeight: 600,
              color: "var(--ff-accent-dark)",
            }}
          >
            UAE essentials
          </span>
          {/* No invented point values here — the engine doesn't score these
              fields directly (same class of claim as the removed "+4 pts"). */}
          <span
            style={{
              fontFamily: "var(--font-body)",
              fontSize: 10,
              color: "var(--ff-accent)",
              fontWeight: 600,
              letterSpacing: "0.04em",
              marginLeft: "auto",
              textTransform: "uppercase",
            }}
          >
            Recruiter signal
          </span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
          }}
          className="ff-uae-grid"
        >
          <Field label="Visa status">
            {/* Options come from lib/data/uaeOptions.ts — the import parser
                maps file values onto the SAME list, so a stored value is
                always one this select can show (audit F24). */}
            <select className="cv-select" {...register("visaStatus")}>
              <option value="">Select…</option>
              {legacyOption(personal.visaStatus, VISA_STATUS_OPTIONS)}
              {VISA_STATUS_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Availability / notice period">
            <select className="cv-select" {...register("availability")}>
              <option value="">Select…</option>
              {legacyOption(personal.availability, AVAILABILITY_OPTIONS)}
              {AVAILABILITY_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="UAE driving licence">
            <select className="cv-select" {...register("drivingLicense")}>
              <option value="">Select…</option>
              {legacyOption(personal.drivingLicense, DRIVING_LICENCE_OPTIONS)}
              {DRIVING_LICENCE_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Field>
          {/* Promoted from "Extras" (audit UX-9): nationality is a hard
              pre-screen field in most UAE postings — it belongs with the
              recruiter signals and counts toward step completion. */}
          <Field label="Nationality">
            <input
              className="cv-input"
              placeholder="e.g. Emirati, Pakistani, Indian"
              spellCheck={false}
              {...register("nationality")}
              onChange={(e) => {
                e.target.value = sanitizeNationalityLive(e.target.value);
                register("nationality").onChange(e);
              }}
              onBlur={(e) => {
                e.target.value = sanitizeNationality(e.target.value);
                register("nationality").onChange(e);
                register("nationality").onBlur(e);
              }}
            />
          </Field>
        </div>
        <PrintSwitchRow
          id="print-nationality"
          label="Print nationality on my CV"
          checked={printOn.nationality}
          onChange={(on) => togglePrint("nationality", on)}
        />
        <p className="ff-field-help" style={{ marginTop: 8 }} data-testid="print-bias-note">
          {PRINT_BIAS_NOTE}
        </p>
      </section>

      {/* Extras */}
      <section
        style={{
          padding: 22,
          background: "var(--ff-card)",
          border: "1px solid var(--ff-line)",
          borderRadius: 14,
        }}
      >
        <button
          type="button"
          onClick={() => setExtrasOpen((o) => !o)}
          aria-expanded={extrasOpen}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            width: "100%",
            marginBottom: extrasOpen ? 14 : 0,
            background: "transparent",
            border: "none",
            padding: 0,
            cursor: "pointer",
            textAlign: "left",
          }}
        >
          {/* One sign for open and closed: the chevron at the end of the row,
              which turns. A plus stood here too and stayed a plus while the
              section was open (detail sweep F59). */}
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 15,
              fontWeight: 600,
              color: "var(--ff-ink)",
            }}
          >
            Extras
          </span>
          <span
            style={{
              fontFamily: "var(--font-body)",
              fontSize: 10,
              color: "var(--ff-muted)",
              fontWeight: 600,
              letterSpacing: "0.04em",
              marginLeft: "auto",
              textTransform: "uppercase",
            }}
          >
            Optional
          </span>
          <span
            aria-hidden="true"
            style={{
              display: "inline-flex",
              color: "var(--ff-muted)",
              transform: extrasOpen ? "rotate(180deg)" : "none",
              transition: "transform 150ms",
            }}
          >
            <Icon name="chevron-down" size={14} />
          </span>
        </button>
        {extrasOpen && (
          <>
        <p
          style={{
            fontSize: 12.5,
            color: "var(--ff-muted)",
            marginBottom: 14,
            lineHeight: 1.55,
          }}
        >
          Online presence and a few personal details. Skip any that don&apos;t
          apply.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
          }}
          className="ff-core-fields"
        >
          {/* The line under these two is Field's notice with its room kept
              (detail sweep F26). It is decided when the field is left, after
              the address is tidied; as a second child of the Field it pushed
              the Continue button down 24px at that moment (a click on it was
              lost), pulled the icon out of line with the input and left the
              label tied to nothing. */}
          <Field
            label="LinkedIn"
            optional
            leftIcon="linkedin"
            filledTint={false}
            notice={fieldErrors.linkedin ?? undefined}
            reserveNotice
          >
            <input
              className={
                extrasFilled.linkedin ? "cv-input cv-input-filled" : "cv-input"
              }
              placeholder="e.g. linkedin.com/in/yourname"
              type="url"
              inputMode="url"
              autoComplete="url"
              style={{ paddingLeft: ICON_INPUT_PAD }}
              {...register("linkedin")}
              onBlur={(e) => {
                register("linkedin").onBlur(e);
                const url = sanitizeURL(e.target.value);
                if (url !== e.target.value)
                  setValue("linkedin", url, { shouldDirty: true });
                const warning = validateLinkedIn(url);
                setFieldError("linkedin", warning);
                setExtrasFilled((prev) => ({
                  ...prev,
                  linkedin: !warning && url.trim() !== "",
                }));
              }}
            />
          </Field>
          <Field
            label="Website"
            optional
            leftIcon="globe"
            filledTint={false}
            notice={fieldErrors.website ?? undefined}
            reserveNotice
          >
            <input
              className={
                extrasFilled.website ? "cv-input cv-input-filled" : "cv-input"
              }
              placeholder="e.g. www.yourportfolio.com"
              type="url"
              inputMode="url"
              autoComplete="url"
              style={{ paddingLeft: ICON_INPUT_PAD }}
              {...register("website")}
              onBlur={(e) => {
                register("website").onBlur(e);
                const url = sanitizeURL(e.target.value);
                if (url !== e.target.value)
                  setValue("website", url, { shouldDirty: true });
                const warning = validateURL(url);
                setFieldError("website", warning);
                setExtrasFilled((prev) => ({
                  ...prev,
                  website: !warning && url.trim() !== "",
                }));
              }}
            />
          </Field>
          <Field label="Country" optional>
            <input
              className="cv-input"
              placeholder="e.g. United Arab Emirates"
              autoComplete="country-name"
              spellCheck={false}
              {...register("country")}
              onChange={(e) => {
                e.target.value = sanitizeLocationLive(e.target.value);
                register("country").onChange(e);
              }}
              onBlur={(e) => {
                e.target.value = sanitizeLocation(e.target.value);
                register("country").onChange(e);
                register("country").onBlur(e);
              }}
            />
          </Field>
          <Field label="Date of birth" optional>
            <input
              className="cv-input"
              placeholder="e.g. 15/03/1990"
              autoComplete="bday"
              {...register("dateOfBirth")}
            />
          </Field>
        </div>
        <PrintSwitchRow
          id="print-dob"
          label="Print date of birth on my CV"
          checked={printOn.dateOfBirth}
          onChange={(on) => togglePrint("dateOfBirth", on)}
        />
          </>
        )}
      </section>

      <NavigationButtons
        onBack={onBack}
        onNext={handleSubmit(onNext)}
        showSkip
        onSkip={onSkip}
      />

      <style>{`
        @media (max-width: 900px) {
          .ff-core-fields { grid-template-columns: 1fr !important; }
          .ff-uae-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </form>
  );
};

/** One "print on my CV" switch with its label. The row is always drawn, so
 *  nothing moves when a field is filled or left. */
const PrintSwitchRow = ({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) => (
  <div
    data-testid={id}
    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 12, minHeight: 40 }}
  >
    <span id={`${id}-label`} style={{ fontFamily: "var(--font-body)", fontSize: 13, color: "var(--ff-ink-2)" }}>
      {label}
      <span style={{ color: "var(--ff-muted)", marginLeft: 6, fontSize: 12 }}>{checked ? "on" : "off"}</span>
    </span>
    <Switch checked={checked} onChange={onChange} ariaLabelledby={`${id}-label`} />
  </div>
);
