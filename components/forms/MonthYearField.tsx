"use client";

import { useId, useState } from "react";
import { MONTH_SHORT, readMonthYear, writeMonthYear } from "../../lib/utils/dateOrder";

/**
 * A month and a year (4A, 2026-12-20), for the Experience step's dates.
 *
 * The date used to be one free-text box ("e.g. Jan 2024"). On a phone that
 * is a full keyboard and a guess at the format. Here the month is a list and
 * the year is a box that opens the number keyboard (`inputMode="numeric"`).
 *
 * What is stored has not changed: one string, printed as it is. The control
 * writes "Mar 2021" (or "2021" when no month is chosen) and writes nothing
 * while the year is unfinished, so half a date is never saved or printed.
 *
 * A date already on the CV in words the control cannot read ("Summer 2019",
 * "Expected 2027", from an older session or an import) is shown as the text
 * it is, in a plain box, and is never changed for the person. "Type it
 * instead" and "Pick month and year" switch between the two.
 *
 * Not inside `Field`: `Field` ties its label to ONE control (CLAUDE.md, "One
 * control per Field"). This is a labelled group of two, so it draws the same
 * label and helper lines itself.
 */

type Draft = {
  /** The stored value this draft stands for. A different `value` prop means it came from outside. */
  forValue: string;
  typed: boolean;
  month: number | null;
  year: string;
};

const draftFrom = (value: string): Draft => {
  const read = readMonthYear(value);
  if (value.trim() && !read) return { forValue: value, typed: true, month: null, year: "" };
  return { forValue: value, typed: false, month: read?.month ?? null, year: read ? String(read.year) : "" };
};

const linkStyle: React.CSSProperties = {
  alignSelf: "flex-start",
  marginTop: 6,
  padding: 0,
  background: "none",
  border: "none",
  cursor: "pointer",
  fontFamily: "var(--font-body)",
  fontSize: 12,
  lineHeight: "18px",
  color: "var(--ff-muted)",
  textDecoration: "underline",
  textUnderlineOffset: 2,
};

export const MonthYearField = ({
  label,
  value,
  onChange,
  required,
  optional,
  error,
  present,
  field,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  required?: boolean;
  optional?: boolean;
  /** Red line under the control; set by Continue, never on blur. */
  error?: string;
  /** "I currently work here" is ticked: the end date is "Present" and not editable. */
  present?: boolean;
  /** For tests and the fix queue: which date this is. */
  field: string;
}) => {
  const labelId = useId();
  const errorId = useId();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(value));

  // The stored value changed without this control writing it (an import, an
  // Undo, "Swap the dates", a reset): start again from what is stored.
  let shown = draft;
  if (draft.forValue !== value) {
    shown = draftFrom(value);
    setDraft(shown);
  }

  const write = (next: Omit<Draft, "forValue">) => {
    const stored = next.typed ? next.year : writeMonthYear(next.month, next.year);
    setDraft({ ...next, forValue: stored });
    if (stored !== value) onChange(stored);
  };

  const describedBy = error ? { "aria-describedby": errorId } : {};
  const invalid = error ? { "aria-invalid": true as const } : {};
  const inputClass = `cv-input${error ? " cv-input-error" : ""}`;

  return (
    <div className="cv-field" data-date-field={field} style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 8, gap: 8 }}>
        <span
          id={labelId}
          style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 500, color: "var(--ff-ink-2)" }}
        >
          {label}
          {(required || optional) && (
            <span style={{ color: "var(--ff-muted)", marginLeft: 6, fontSize: 12, fontWeight: 400 }}>
              {required ? "required" : "optional"}
            </span>
          )}
        </span>
      </div>

      {present ? (
        <input className="cv-input" value="Present" disabled readOnly aria-labelledby={labelId} />
      ) : shown.typed ? (
        <input
          className={inputClass}
          aria-labelledby={labelId}
          placeholder="e.g. Summer 2021"
          autoComplete="off"
          // In this mode `year` holds the whole text.
          value={shown.forValue}
          onChange={(e) => write({ typed: true, month: null, year: e.target.value })}
          {...describedBy}
          {...invalid}
        />
      ) : (
        <div role="group" aria-labelledby={labelId} style={{ display: "flex", gap: 8 }}>
          <select
            className={`${inputClass} cv-select`}
            aria-label={`${label}, month`}
            style={{ flex: "1 1 55%", minWidth: 0 }}
            value={shown.month === null ? "" : String(shown.month)}
            onChange={(e) =>
              write({ typed: false, month: e.target.value === "" ? null : Number(e.target.value), year: shown.year })
            }
            {...describedBy}
            {...invalid}
          >
            <option value="">Month</option>
            {MONTH_SHORT.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <input
            className={inputClass}
            aria-label={`${label}, year`}
            style={{ flex: "1 1 45%", minWidth: 0 }}
            // The number keyboard on a phone. Not type="number": that adds
            // spinner arrows, accepts "e" and drops what it cannot parse.
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            placeholder="Year"
            autoComplete="off"
            value={shown.year}
            onChange={(e) =>
              write({ typed: false, month: shown.month, year: e.target.value.replace(/\D/g, "").slice(0, 4) })
            }
            {...describedBy}
            {...invalid}
          />
        </div>
      )}

      {error && (
        <span id={errorId} style={{ fontSize: 12, color: "var(--ff-red)", marginTop: 6 }}>
          {error}
        </span>
      )}

      {!present &&
        (shown.typed ? (
          <button
            type="button"
            style={linkStyle}
            onClick={() => {
              // A text the list cannot hold is cleared only by this press.
              const read = readMonthYear(shown.forValue);
              write({ typed: false, month: read?.month ?? null, year: read ? String(read.year) : "" });
            }}
          >
            Pick month and year
          </button>
        ) : (
          <button
            type="button"
            style={linkStyle}
            onClick={() => {
              const stored = writeMonthYear(shown.month, shown.year);
              setDraft({ forValue: stored, typed: true, month: null, year: stored });
            }}
          >
            Type it instead
          </button>
        ))}
    </div>
  );
};
