"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "../builder/Icon";
import {
  APPLICATION_LIMITS,
  cleanApplicationTitle,
  type SavedApplication,
} from "../../lib/applications";

/**
 * "Your applications" on JD Match (2026-12-06, part of the application pack:
 * the panel renders this only behind NEXT_PUBLIC_APPLICATION_PACK).
 *
 * A person applies to several jobs and needs to find the exact CV they sent
 * to each. Every accepted pack is saved on this device (lib/applications.ts)
 * and listed here: its title (editable), the date, how many changes were
 * kept, and four actions per row: the CV as a PDF, the CV as a Word file,
 * the job ad it was written for, and Delete.
 *
 * This component owns no data and produces no file. A download is handed to
 * the panel, which runs it through the page's one download function, so the
 * completeness gate, the export record and the file name all apply
 * (`applications.test.ts` fails if a second path appears here).
 *
 * Nothing moves under a pointer that is still down: a rename changes no
 * layout, the ad opens below its own button, and the delete question takes
 * the place of the row's buttons only after the click that asked for it.
 *
 * Since 2026-12-07 the list can be the account's (lib/account/store.ts, behind
 * NEXT_PUBLIC_PRO_ACCOUNTS). This component still owns no data and talks to
 * no server: the panel hands it the list, says where that list is kept
 * (`where`), and passes the sign-in entry as `account`, which is drawn at the
 * foot of the section so that nothing above it moves when it arrives.
 */

export type ApplicationExportState = {
  /** The application whose file is being made, or was just made. */
  id: string;
  status: "busy" | "done" | "error";
  message?: string;
} | null;

type Props = {
  applications: SavedApplication[];
  /** True when the current CV has a photo: downloads pick that one up. */
  photoNote: boolean;
  /** Any download running on the page: one file at a time. */
  busy: boolean;
  exportState: ApplicationExportState;
  onDownload: (application: SavedApplication, kind: "pdf" | "docx") => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  /** The page's post-download card, when the download started here. */
  afterDownload?: React.ReactNode;
  /** Where the list is kept: this browser (the default), or the signed-in account. */
  where?: "device" | "account";
  /** How many the list keeps, for the sentence under the heading. */
  limit?: number;
  /** Sign in / sign out, drawn at the foot of the section. */
  account?: React.ReactNode;
  /** Show the section with no rows (a signed-in person with nothing saved yet). */
  showWhenEmpty?: boolean;
};

/** The list's heading. The pack card links to it by this id. */
export const APPLICATIONS_HEADING_ID = "applications-heading";

const card: React.CSSProperties = {
  padding: 18,
  borderRadius: 16,
  background: "var(--ff-card)",
  boxShadow: "var(--shadow-float)",
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const heading: React.CSSProperties = {
  fontFamily: "var(--font-display)",
  fontSize: 17,
  fontWeight: 700,
  color: "var(--ff-ink)",
  margin: 0,
  outline: "none",
};

const quiet: React.CSSProperties = { fontSize: 12.5, color: "var(--ff-muted)", lineHeight: 1.55, margin: 0 };
const body: React.CSSProperties = { fontSize: 13.5, color: "var(--ff-ink-2)", lineHeight: 1.55, margin: 0 };

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const formatDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : DATE.format(d);
};

/**
 * The application's name as a field. It is saved when the field is left or
 * Enter is pressed; Escape puts the saved name back. An empty name becomes
 * "Application" rather than a row nobody can tell apart.
 */
export const ApplicationTitleField = ({
  title,
  label,
  onRename,
}: {
  title: string;
  label: string;
  onRename: (title: string) => void;
}) => {
  const [draft, setDraft] = useState(title);
  // The stored title changed somewhere else (the same record's other field):
  // follow it. Adjusting state while rendering is React's own pattern for
  // "reset when a prop changes"; an effect would paint the stale name first.
  const [seen, setSeen] = useState(title);
  if (seen !== title) {
    setSeen(title);
    setDraft(title);
  }
  const [renamed, setRenamed] = useState(false);

  const commit = () => {
    const next = cleanApplicationTitle(draft);
    setDraft(next);
    if (next === title) return;
    onRename(next);
    setRenamed(true);
  };

  return (
    <>
      <input
        type="text"
        className="cv-input"
        data-application-title
        aria-label={label}
        value={draft}
        maxLength={APPLICATION_LIMITS.title}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setDraft(e.target.value);
          setRenamed(false);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            setDraft(title);
          }
        }}
        style={{ minHeight: 44, fontWeight: 600 }}
      />
      {/* Said, not shown: the field itself is the visible confirmation, and a
          line appearing on blur would move whatever is being clicked next. */}
      <span role="status" className="sr-only">
        {renamed ? `Renamed to ${title}.` : ""}
      </span>
    </>
  );
};

const Row = ({
  application,
  position,
  total,
  busy,
  exportState,
  onDownload,
  onRename,
  onDelete,
}: {
  application: SavedApplication;
  position: number;
  total: number;
  busy: boolean;
  exportState: ApplicationExportState;
  onDownload: (kind: "pdf" | "docx") => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) => {
  const adId = useId();
  const [adOpen, setAdOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const keepRef = useRef<HTMLButtonElement | null>(null);
  const deleteRef = useRef<HTMLButtonElement | null>(null);
  const wasConfirming = useRef(false);

  // The button that was pressed is gone in both directions: into the question
  // the keyboard lands on "Keep it" (never on the destructive button), and
  // out of it, back on Delete.
  useEffect(() => {
    if (confirming) keepRef.current?.focus();
    else if (wasConfirming.current) deleteRef.current?.focus();
    wasConfirming.current = confirming;
  }, [confirming]);

  const { title, changes } = application;
  const date = formatDate(application.createdAt);
  const mine = exportState?.id === application.id ? exportState : null;

  return (
    <li
      data-application-row
      style={{
        listStyle: "none",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        padding: 12,
        borderRadius: 12,
        border: "1px solid var(--ff-line)",
        background: "var(--ff-paper)",
      }}
    >
      <ApplicationTitleField
        title={title}
        label={`Name of application ${position} of ${total}`}
        onRename={onRename}
      />
      <p data-application-meta style={quiet}>
        {date && <time dateTime={application.createdAt}>{date}</time>}
        {date ? " · " : ""}
        {changes} change{changes === 1 ? "" : "s"} kept
      </p>

      {confirming ? (
        <div
          role="group"
          aria-label={`Delete ${title}?`}
          data-application-confirm
          onKeyDown={(e) => {
            if (e.key === "Escape") setConfirming(false);
          }}
          style={{ display: "flex", flexDirection: "column", gap: 8 }}
        >
          <p style={body}>Delete this application? It cannot be brought back.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              ref={keepRef}
              type="button"
              className="cv-btn-secondary cv-btn--sm"
              style={{ minHeight: 44 }}
              onClick={() => setConfirming(false)}
            >
              Keep it
            </button>
            <button
              type="button"
              className="cv-btn-secondary cv-btn--sm"
              style={{
                minHeight: 44,
                color: "var(--severity-error-text)",
                borderColor: "var(--severity-error-border)",
              }}
              onClick={onDelete}
            >
              Delete it
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cv-btn-primary cv-btn--sm"
            style={{ minHeight: 44 }}
            aria-label={`Download CV, ${title}`}
            disabled={busy}
            onClick={() => onDownload("pdf")}
          >
            <Icon name="download" size={13} />
            Download CV
          </button>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            aria-label={`Word, ${title}`}
            disabled={busy}
            onClick={() => onDownload("docx")}
          >
            Word
          </button>
          <button
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            aria-expanded={adOpen}
            aria-controls={adId}
            aria-label={`${adOpen ? "Hide the job ad" : "Show the job ad"}, ${title}`}
            onClick={() => setAdOpen((v) => !v)}
          >
            {adOpen ? "Hide the job ad" : "Show the job ad"}
          </button>
          <button
            ref={deleteRef}
            type="button"
            className="cv-btn-secondary cv-btn--sm"
            style={{ minHeight: 44 }}
            aria-label={`Delete, ${title}`}
            onClick={() => setConfirming(true)}
          >
            <Icon name="trash" size={13} />
            Delete
          </button>
        </div>
      )}

      {/* Always rendered, so a finished download never changes the row's height. */}
      <p role="status" data-application-status style={{ ...quiet, minHeight: 20 }}>
        {mine?.status === "busy" ? (
          "Preparing your CV…"
        ) : mine?.status === "error" ? (
          <span style={{ color: "var(--ff-red)" }}>{mine.message ?? "Download failed. Please try again."}</span>
        ) : mine?.status === "done" ? (
          "Downloaded. It is the CV saved with this application."
        ) : (
          ""
        )}
      </p>

      <div
        id={adId}
        data-application-ad
        hidden={!adOpen}
        role="region"
        aria-label={`Job ad, ${title}`}
        // Scrolls when the ad is long, so the keyboard has to be able to reach it.
        tabIndex={adOpen ? 0 : -1}
        style={{
          ...body,
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          maxHeight: 260,
          overflowY: "auto",
          padding: "10px 12px",
          borderRadius: 8,
          background: "var(--ff-sunken)",
        }}
      >
        {adOpen ? application.jobText : null}
      </div>
    </li>
  );
};

export const SavedApplications = ({
  applications,
  photoNote,
  busy,
  exportState,
  onDownload,
  onRename,
  onDelete,
  afterDownload,
  where = "device",
  limit = APPLICATION_LIMITS.records,
  account,
  showWhenEmpty = false,
}: Props) => {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  // Set by a delete in this visit. It keeps the section on screen after the
  // last row goes, so the keyboard and a screen reader are not left on a
  // control that no longer exists.
  const [deleted, setDeleted] = useState(false);

  if (applications.length === 0 && !deleted && !showWhenEmpty) {
    // Nothing saved in this browser. With accounts on, the way in to an
    // account still has to be on the page: someone who signed in on another
    // device has theirs there.
    if (!account) return null;
    // Keyed, like the same block at the foot of the full list below, so the
    // entry is one component across signing in and out (it keeps its state,
    // and the keyboard can be put back on its button).
    return (
      <section data-saved-applications="account-only" aria-label="Your account" style={card}>
        <div key="account" data-application-account>
          {account}
        </div>
      </section>
    );
  }

  const total = applications.length;

  return (
    <section data-saved-applications aria-labelledby={APPLICATIONS_HEADING_ID} style={card}>
      <h2 id={APPLICATIONS_HEADING_ID} ref={headingRef} tabIndex={-1} style={heading}>
        Your applications
      </h2>
      <p style={quiet}>
        {where === "account"
          ? `Saved in your account, the latest ${limit}, so you can open them on any device.`
          : `Saved in this browser only, the latest ${limit}.`}{" "}
        Each one keeps your CV as it was when you accepted the changes, and the job ad it was written for.
        {photoNote && (
          <span data-application-photo-note>
            {" "}
            Your photo is not kept with them: a download uses the photo on your current CV.
          </span>
        )}
      </p>
      {/* Said to a screen reader after every delete; shown only when the list
          is empty, where there is no row left to make the point. */}
      <p role="status" data-application-list-status className={total === 0 ? undefined : "sr-only"} style={body}>
        {deleted
          ? total === 0
            ? where === "account"
              ? "Deleted. No saved applications in your account."
              : "Deleted. No saved applications on this device."
            : "Deleted."
          : ""}
      </p>
      {total === 0 && !deleted && (
        <p data-application-empty style={body}>
          No saved applications yet. One is saved each time you accept the changes for a job.
        </p>
      )}
      {total > 0 && (
        <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {applications.map((application, i) => (
            <Row
              key={application.id}
              application={application}
              position={i + 1}
              total={total}
              busy={busy}
              exportState={exportState}
              onDownload={(kind) => {
                setDeleted(false);
                onDownload(application, kind);
              }}
              onRename={(title) => onRename(application.id, title)}
              onDelete={() => {
                setDeleted(true);
                // The row is about to go; the heading is the nearest thing
                // that stays.
                headingRef.current?.focus();
                onDelete(application.id);
              }}
            />
          ))}
        </ul>
      )}
      {afterDownload}
      {account && (
        <div key="account" data-application-account style={{ paddingTop: 12, borderTop: "1px solid var(--ff-line)" }}>
          {account}
        </div>
      )}
    </section>
  );
};
