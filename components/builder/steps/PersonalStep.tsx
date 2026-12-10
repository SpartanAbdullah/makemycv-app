"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { personalSchema } from "../../../lib/schemas/cvSchemas";
import { useCvStore } from "../../../lib/store/cvStore";
import { PhotoUpload } from "../PhotoUpload";
import { TodaysTipCard } from "../TodaysTipCard";
import { Icon } from "../Icon";
import { useImport } from "../BuilderShell";
import { DESCRIBE_CV_ON } from "../../../lib/config/describeCv";
import { StepHeader } from "../StepHeader";
import { NavigationButtons } from "../NavigationButtons";
import { DomainChip } from "../DomainChip";
import { inferRoleFamily } from "../../../lib/data/roleFamily";
import { canTailorByDomain } from "../../../lib/utils/entitlements";
import { Field } from "../../forms/Field";
import { useBlurFeedback } from "../../forms/useBlurFeedback";
import { fieldValidators } from "../../../lib/validation/cvRequirements";
import {
  FIELD_GROUPS,
  fieldGroupOf,
  step1Error,
  trackStep1Action,
  trackStep1ActionOnce,
  type FieldGroup,
} from "../../../lib/analyticsEvents";
import { readEntryPath } from "../../../lib/entryPath";
import {
  sanitizeName,
  sanitizeNameLive,
  sanitizeEmail,
  sanitizePhone,
  sanitizePhoneLive,
  sanitizeJobTitle,
  sanitizeJobTitleLive,
  sanitizeLocation,
  sanitizeLocationLive,
} from "../../../lib/sanitize";
import type { CvPersonal, PhotoShape } from "../../../lib/types/cv";
import {
  applyPhotoChoice,
  applyPhotoShape,
  photoChoice,
  storedPhotoShape,
} from "../../../lib/utils/photoSetting";

const ICON_INPUT_PAD = 40;

// Emirate options for the location select (audit UX-9). Values are the
// exact strings written into personal.location — emirate is a primary
// recruiter filter on Bayt/NaukriGulf, so a structured choice beats free
// text for the common case. "Other city…" reveals a free-text input.
const EMIRATE_OPTIONS = [
  "Dubai, UAE",
  "Abu Dhabi, UAE",
  "Sharjah, UAE",
  "Ajman, UAE",
  "Ras Al Khaimah, UAE",
  "Fujairah, UAE",
  "Umm Al Quwain, UAE",
  "Al Ain, UAE",
];

/**
 * The personal fields THIS step registers with react-hook-form.
 *
 * `personal` is a shared slice: PersonalStep owns these six, UAEEssentialsStep
 * owns nationality/country/dateOfBirth/visaStatus/drivingLicense/availability/
 * linkedin/website, and photo/showPhoto are written straight to the store by
 * the upload control, never through RHF. Writes must be narrowed to the fields
 * a step actually owns — a whole-slice write from a form snapshot is what was
 * wiping uploaded photos (audit A-W1-014).
 */
const OWNED_FIELDS = [
  "firstName",
  "lastName",
  "headline",
  "email",
  "phone",
  "location",
] as const;

const pickOwned = (source: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};
  for (const key of OWNED_FIELDS) {
    // `in` rather than a truthiness check: a field the user cleared is "" and
    // must still be written, but a key RHF has never seen must not be.
    if (key in source) out[key] = source[key];
  }
  return out;
};

/** Serialise ONLY the owned fields, so the store-shaped and form-shaped
 *  snapshots are actually comparable. Comparing the whole objects never
 *  matched, so the de-dupe below silently never fired. */
const serializeOwned = (source: Record<string, unknown>) =>
  JSON.stringify(OWNED_FIELDS.map((key) => source[key] ?? ""));

export const PersonalStep = ({ onNext }: { onNext: () => void }) => {
  const personal = useCvStore((state) => state.data.personal);
  const photoShape = useCvStore(
    (state) => state.data.settings.photoShape ?? "round",
  );
  const updateSection = useCvStore((state) => state.updateSection);
  const { handleImport, handleDescribe } = useImport();
  // "Upload your CV" arrival from www (`/builder?import=1`, 2026-11). A file
  // picker cannot be opened without the user's own click, so the page does the
  // next best thing: the import control takes focus and is drawn as the
  // obvious first action. Read once at mount; the parameter is then removed so
  // a reload or a later visit to this step is not "invited" again.
  const [importInvited] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("import") === "1",
  );
  const importButtonRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!importInvited) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("import");
    window.history.replaceState(null, "", url.toString());
    importButtonRef.current?.focus();
  }, [importInvited]);
  const lastSerializedRef = useRef<string>(
    serializeOwned(personal as unknown as Record<string, unknown>),
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The pending (debounced) form→store write, so it can be FLUSHED when this
  // step unmounts. Until 2026-10 the cleanup only cleared the timer, which
  // threw away up to 250 ms of typing when the user hit Continue / Enter /
  // a step bead right after their last keystroke (caught by smoke:builder).
  const flushRef = useRef<(() => void) | null>(null);
  // True once the user explicitly picks "Other city…" in the emirate select.
  const [customLocation, setCustomLocation] = useState(false);
  // Blur-time validity feedback for the required fields (guided feedback).
  const { fieldState, blurField, changeField } = useBlurFeedback();

  // The switch and the shape are ONE setting shared with the Design panel's
  // Photo control (lib/utils/photoSetting.ts, detail sweep F24). Each screen
  // used to write its own half, so "Hidden" there left this switch on with
  // neither shape selected, and switching it on here did nothing.
  const writePhotoSetting = (next: { showPhoto: boolean; photoShape: "round" | "square" }) => {
    const now = useCvStore.getState().data;
    if (now.settings.photoShape !== next.photoShape) {
      updateSection("settings", { ...now.settings, photoShape: next.photoShape });
    }
    if (Boolean(now.personal.showPhoto) !== next.showPhoto) {
      updateSection("personal", { ...now.personal, showPhoto: next.showPhoto } as CvPersonal);
    }
  };
  const storedPhoto = () => {
    const now = useCvStore.getState().data;
    return { showPhoto: now.personal.showPhoto, photoShape: now.settings.photoShape };
  };

  const setPhotoShape = (shape: PhotoShape) => {
    if (shape === "hidden") return; // this step offers Round and Square only
    writePhotoSetting(applyPhotoShape(shape, storedPhoto()));
  };

  const handlePhotoChange = (base64: string | undefined) => {
    const current = useCvStore.getState().data.personal;
    updateSection("personal", { ...current, photo: base64 } as CvPersonal);
  };

  const handleToggleChange = (show: boolean) => {
    const stored = storedPhoto();
    writePhotoSetting(
      applyPhotoChoice(show ? storedPhotoShape(stored.photoShape) : "hidden", stored),
    );
  };

  // Infer the job domain from the headline (Phase 1 personalization). Runs on
  // headline blur; respects a manual pick (domainSource "user") and only
  // auto-applies a HIGH-confidence guess — a low-confidence result clears the
  // domain so the DomainChip prompts the user rather than guessing wrong.
  const maybeInferDomain = (headlineValue: string) => {
    if (!canTailorByDomain()) return;
    const current = useCvStore.getState().data.settings;
    if (current.domainSource === "user") return;
    const { family, confidence } = inferRoleFamily(headlineValue);
    const nextDomain = confidence === "high" ? family : undefined;
    if (current.domain === nextDomain) return;
    updateSection("settings", {
      ...current,
      domain: nextDomain,
      domainSource: "inferred",
    });
  };

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CvPersonal>({
    resolver: zodResolver(personalSchema),
    defaultValues: personal,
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
      personal as unknown as Record<string, unknown>,
    );
    if (serialized === lastSerializedRef.current) return;
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    flushRef.current = null;
    lastSerializedRef.current = serialized;
    reset(personal);
  }, [personal, reset]);

  useEffect(() => {
    const subscription = watch((value) => {
      const nextSerialized = serializeOwned(value as Record<string, unknown>);
      if (nextSerialized === lastSerializedRef.current) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      const commit = () => {
        if (nextSerialized !== lastSerializedRef.current) {
          lastSerializedRef.current = nextSerialized;
          // Merge THIS step's fields over the live store instead of replacing
          // the whole personal slice (audit A-W1-014). Fields this step does
          // not own — photo and showPhoto, which are written directly to the
          // store by handlePhotoChange / handleToggleChange — are absent from
          // the form's snapshot, so the old whole-slice write silently wiped a
          // photo the user had just uploaded.
          const current = useCvStore.getState().data.personal;
          const merged = {
            ...current,
            ...pickOwned(value as Record<string, unknown>),
          } as CvPersonal;
          // What the store will hold, so the store → form effect above
          // recognises this write as the form's own.
          lastSerializedRef.current = serializeOwned(
            merged as unknown as Record<string, unknown>,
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

  // First-screen diagnostics (analytics audit 2026-12: 44% of the people who
  // open this screen never reach the next one). Categories only: which GROUP
  // of fields was touched last, which button was pressed, which required
  // field stopped Continue. Never a value. See lib/analyticsEvents.ts.
  const lastGroupRef = useRef<FieldGroup>("none");
  const continuedRef = useRef(false);
  const noteField = (target: EventTarget | null): FieldGroup | null => {
    const el = target as (HTMLElement & { name?: string }) | null;
    if (!el || typeof el.closest !== "function") return null;
    const tagged = el.closest<HTMLElement>("[data-field-group]")?.dataset.fieldGroup;
    const typed = /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
    if (!tagged && !typed) return null; // a button: not a field
    const group = (FIELD_GROUPS as readonly string[]).includes(tagged ?? "")
      ? (tagged as FieldGroup)
      : fieldGroupOf(el.name);
    lastGroupRef.current = group;
    return group;
  };
  const submitStep = handleSubmit(
    () => {
      continuedRef.current = true;
      trackStep1Action("next_clicked", readEntryPath(), { fieldGroup: lastGroupRef.current });
      onNext();
    },
    (failed) => {
      trackStep1Action("error_shown", readEntryPath(), {
        fieldGroup: lastGroupRef.current,
        error: step1Error(Object.keys(failed), !(watch("email") ?? "").trim()),
      });
    },
  );
  // `left`: the tab was closed or sent elsewhere with this screen still up
  // and Continue not yet through. Once per tab. A step reached by the
  // progress bar is not a leave; builder_step records that.
  useEffect(() => {
    const onHide = () => {
      if (continuedRef.current) return;
      trackStep1ActionOnce("left", readEntryPath(), { fieldGroup: lastGroupRef.current });
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  const initials = `${personal.firstName?.charAt(0) ?? ""}${
    personal.lastName?.charAt(0) ?? ""
  }`;

  return (
    <form
      onSubmit={submitStep}
      onFocusCapture={(e) => noteField(e.target)}
      onInput={(e) => {
        const group = noteField(e.target);
        if (group) trackStep1ActionOnce("type_started", readEntryPath(), { fieldGroup: group });
      }}
      style={{ display: "flex", flexDirection: "column", gap: 22 }}
    >
      <StepHeader stepId="personal" />

      {/* Import row — one picker for PDF and DOCX, routed by extension in
          BuilderShell (the DOCX adapter was unreachable until the 2026-06
          wave-3 work). LinkedIn paste-import was a dead placeholder (see
          git history for removal). */}
      <div>
        <ImportButton
          icon="upload"
          label={
            importInvited
              ? "Choose your CV file to import (PDF / DOCX)"
              : "Import existing CV (PDF / DOCX)"
          }
          onClick={() => {
            trackStep1Action("import_clicked", readEntryPath());
            handleImport();
          }}
          invited={importInvited}
          buttonRef={importButtonRef}
        />
        <p
          style={{
            marginTop: 6,
            fontSize: 11.5,
            color: "var(--ff-faint)",
            textAlign: "center",
            lineHeight: 1.5,
          }}
        >
          Your file is read in this browser — it is never uploaded.
        </p>
        {/* No CV file to import: say it in plain words instead (2026-12-08,
            behind NEXT_PUBLIC_DESCRIBE_CV). Unlike the file above, the text
            IS sent to our AI provider; the dialog says so above its button. */}
        {DESCRIBE_CV_ON && (
          <div style={{ marginTop: 10 }} data-testid="describe-entry">
            <ImportButton
              icon="edit"
              label="No CV yet? Describe yourself in your own words"
              onClick={() => {
                trackStep1Action("describe_clicked", readEntryPath());
                handleDescribe();
              }}
            />
            <p
              style={{
                marginTop: 6,
                fontSize: 11.5,
                color: "var(--ff-faint)",
                textAlign: "center",
                lineHeight: 1.5,
              }}
            >
              Type a few sentences and get a draft to check. Uses AI.
            </p>
          </div>
        )}
      </div>

      {/* OR divider */}
      <div
        style={{
          position: "relative",
          textAlign: "center",
          margin: "8px 0 4px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: 0,
            right: 0,
            height: 1,
            background: "var(--ff-line)",
          }}
        />
        <span
          style={{
            position: "relative",
            background: "var(--ff-paper)",
            padding: "0 14px",
            fontFamily: "var(--font-body)",
            fontSize: 10,
            color: "var(--ff-faint)",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          Or fill by hand
        </span>
      </div>

      {/*
        Core contact fields render BEFORE the photo + tip card at every
        viewport — the required action (name, headline, phone, email) is the
        primary task; the optional photo and the rotating tip are supporting
        material that follows. Previously this wrapper used
        `flex-col-reverse xl:flex-col` to keep desktop in the old DOM order,
        which left the bug: on desktop the photo + tip card sat above the
        contact fields. Fix is the physically reorder the DOM children so
        order is consistent at all widths; the responsive flex-reverse is
        gone and no breakpoint needs to stay in sync.
      */}
      <div className="flex flex-col" style={{ gap: 22 }}>
        {/* Core fields grid — primary, ALWAYS first */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 16,
          }}
          className="ff-core-fields"
        >
        <Field
          label="First name"
          required
          error={errors.firstName?.message}
          feedback={{
            state: fieldState("firstName"),
            message: "First name is still empty — you can come back anytime",
          }}
        >
          <input
            className="cv-input"
            placeholder="e.g. Muhammad"
            autoComplete="given-name"
            spellCheck={false}
            {...register("firstName")}
            onChange={(e) => {
              e.target.value = sanitizeNameLive(e.target.value);
              register("firstName").onChange(e);
              changeField("firstName", fieldValidators.firstName(e.target.value));
            }}
            onBlur={(e) => {
              e.target.value = sanitizeName(e.target.value);
              register("firstName").onChange(e);
              register("firstName").onBlur(e);
              blurField("firstName", fieldValidators.firstName(e.target.value));
            }}
          />
        </Field>
        <Field
          label="Last name"
          required
          error={errors.lastName?.message}
          feedback={{
            state: fieldState("lastName"),
            message: "Last name is still empty — you can come back anytime",
          }}
        >
          <input
            className="cv-input"
            placeholder="e.g. Al-Rashidi"
            autoComplete="family-name"
            spellCheck={false}
            {...register("lastName")}
            onChange={(e) => {
              e.target.value = sanitizeNameLive(e.target.value);
              register("lastName").onChange(e);
              changeField("lastName", fieldValidators.lastName(e.target.value));
            }}
            onBlur={(e) => {
              e.target.value = sanitizeName(e.target.value);
              register("lastName").onChange(e);
              register("lastName").onBlur(e);
              blurField("lastName", fieldValidators.lastName(e.target.value));
            }}
          />
        </Field>
        <Field
          label="Headline"
          hint="Write the job title you want next."
          error={errors.headline?.message}
          htmlFor="personal-headline"
        >
          <input
            id="personal-headline"
            className="cv-input"
            placeholder="e.g. Senior Operations Manager"
            autoComplete="organization-title"
            {...register("headline")}
            onChange={(e) => {
              e.target.value = sanitizeJobTitleLive(e.target.value);
              register("headline").onChange(e);
            }}
            onBlur={(e) => {
              e.target.value = sanitizeJobTitle(e.target.value);
              register("headline").onChange(e);
              register("headline").onBlur(e);
              maybeInferDomain(e.target.value);
            }}
          />
          <DomainChip />
        </Field>
        {/* Emirate select (audit UX-9): emirate is a primary recruiter
            filter on Bayt/NaukriGulf, but location was a bare free-text
            input. The select writes into the SAME personal.location string —
            no store-shape change — with an "Other" escape to free text. */}
        <Field label="City / Emirate" leftIcon="pin">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {/* The Field label can't associate here — Field only wires
                htmlFor to a SINGLE child, and this select sits inside a
                composite <div> (select + "Other" input), so the generated id
                lands on the div. Explicit aria-label keeps the control named
                (Lighthouse select-name). */}
            <select
              data-field-group="location"
              className="cv-select"
              aria-label="City / Emirate"
              style={{ paddingLeft: ICON_INPUT_PAD }}
              value={
                EMIRATE_OPTIONS.includes(watch("location") ?? "")
                  ? (watch("location") as string)
                  : customLocation || (watch("location") ?? "").trim() !== ""
                    ? "__other__"
                    : ""
              }
              onChange={(e) => {
                if (e.target.value === "__other__") {
                  setCustomLocation(true);
                } else {
                  setCustomLocation(false);
                  setValue("location", e.target.value, { shouldDirty: true });
                }
              }}
            >
              <option value="">Select your emirate…</option>
              {EMIRATE_OPTIONS.map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
              <option value="__other__">Other city…</option>
            </select>
            {(customLocation ||
              ((watch("location") ?? "").trim() !== "" &&
                !EMIRATE_OPTIONS.includes(watch("location") ?? ""))) && (
              <input
                className="cv-input"
                placeholder="e.g. Muscat, Oman"
                aria-label="Other city"
                autoComplete="address-level2"
                {...register("location")}
                onChange={(e) => {
                  e.target.value = sanitizeLocationLive(e.target.value);
                  register("location").onChange(e);
                }}
                onBlur={(e) => {
                  e.target.value = sanitizeLocation(e.target.value);
                  register("location").onChange(e);
                  register("location").onBlur(e);
                }}
              />
            )}
          </div>
        </Field>
        {/* Not marked required: the schema allows an empty phone, and the
            label must not overstate (audit UX-19). The +971 tip still nudges
            users to add one. */}
        <Field label="Phone" leftIcon="phone">
          <input
            className="cv-input"
            placeholder="+971 50 123 4567"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            style={{ paddingLeft: ICON_INPUT_PAD }}
            {...register("phone")}
            onChange={(e) => {
              e.target.value = sanitizePhoneLive(e.target.value);
              register("phone").onChange(e);
            }}
            onBlur={(e) => {
              e.target.value = sanitizePhone(e.target.value);
              register("phone").onChange(e);
              register("phone").onBlur(e);
            }}
          />
        </Field>
        <Field
          label="Email"
          leftIcon="mail"
          required
          error={errors.email?.message}
          feedback={{
            state: fieldState("email"),
            message: (watch("email") ?? "").trim()
              ? "Email doesn't look complete yet"
              : "Email is still empty — you can come back anytime",
          }}
        >
          <input
            className="cv-input"
            placeholder="yourname@email.com"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            style={{ paddingLeft: ICON_INPUT_PAD }}
            {...register("email")}
            onChange={(e) => {
              e.target.value = sanitizeEmail(e.target.value);
              register("email").onChange(e);
              changeField("email", fieldValidators.email(e.target.value));
            }}
            onBlur={(e) => {
              register("email").onBlur(e);
              blurField("email", fieldValidators.email(e.target.value));
            }}
          />
        </Field>
        </div>

        {/* Photo + Today's Tip side-by-side — supporting material, ALWAYS after the core fields */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.1fr 1fr",
            gap: 12,
          }}
          className="ff-photo-tip-grid"
        >
          {/* display: contents, so the grid still sees PhotoUpload as its
              child; the attribute only tells the first-screen diagnostics
              that these controls are the photo group. */}
          <div data-field-group="photo" style={{ display: "contents" }}>
            <PhotoUpload
              photo={personal.photo}
              showPhoto={photoChoice({ showPhoto: personal.showPhoto, photoShape }) !== "hidden"}
              photoShape={storedPhotoShape(photoShape)}
              onPhotoChange={handlePhotoChange}
              onToggleChange={handleToggleChange}
              onShapeChange={setPhotoShape}
              initials={initials}
            />
          </div>
          <TodaysTipCard stepId="personal" />
        </div>
      </div>

      {/* UAE essentials + extras live on their own step now — see
          UAEEssentialsStep. Continue → routes there next. */}

      {/* Footer — shared NavigationButtons so step 1's Continue matches the
          shape/position of every other step. nextType="submit" keeps Enter-key
          implicit submission working (a form with only type="button" controls
          ignores Enter); handleSubmit preventDefaults the click so onNext
          never double-fires. */}
      <NavigationButtons nextType="submit" onNext={submitStep} />

      <style>{`
        @media (max-width: 900px) {
          .ff-photo-tip-grid { grid-template-columns: 1fr !important; }
          .ff-core-fields { grid-template-columns: 1fr !important; }
          .ff-uae-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </form>
  );
};

/* ─── Helpers ─── */
const ImportButton = ({
  icon,
  label,
  onClick,
  invited = false,
  buttonRef,
}: {
  icon: "upload" | "linkedin" | "edit";
  label: string;
  onClick: () => void;
  /** The visitor arrived asking to upload a CV: draw this as the first action. */
  invited?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
}) => (
  <button
    ref={buttonRef}
    type="button"
    onClick={onClick}
    style={{
      width: "100%",
      fontFamily: "var(--font-body)",
      fontSize: 13,
      color: invited ? "var(--ff-accent-dark)" : "var(--ff-ink)",
      background: invited ? "var(--ff-accent-soft)" : "var(--ff-card)",
      border: invited
        ? "1px solid var(--ff-accent)"
        : "1px dashed var(--ff-line-strong)",
      // Canonical single-line dashed-CTA metrics (matches .cv-btn-ghost).
      padding: "11px 16px",
      borderRadius: 10,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      cursor: "pointer",
      fontWeight: 500,
      transition: "border-color 120ms, background 120ms, color 120ms",
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.borderColor = "var(--ff-accent)";
      e.currentTarget.style.color = "var(--ff-accent-dark)";
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.borderColor = invited
        ? "var(--ff-accent)"
        : "var(--ff-line-strong)";
      e.currentTarget.style.color = invited ? "var(--ff-accent-dark)" : "var(--ff-ink)";
    }}
  >
    <Icon name={icon} size={14} />
    {label}
  </button>
);
