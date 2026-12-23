"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Icon } from "../builder/Icon";
import BuildCheckPair from "../ui/BuildCheckPair";
import { ProCard } from "../pro/ProCard";
import { APPLICATION_PACK_ON } from "../../lib/config/applicationPack";
import { track } from "../../lib/analytics";
import { defaultCvData, useCvStore } from "../../lib/store/cvStore";
import { buildHeatmap } from "../../lib/jdMatch/heatmap";
import { matchRequirementsToCv } from "../../lib/jdMatch/match";
import { SAMPLE_AD, SAMPLE_REQUIREMENTS, sampleCv } from "../../lib/jdMatch/sample";
import { stashJdCarry } from "../../lib/jdMatch/carry";
import { markJdReturn } from "../../lib/jdMatch/returnToMatch";
import { hasUsableContent, mapParsedToCv } from "../../lib/importers/fieldMapper";
import type { ParsedDocument } from "../../lib/importers/adapter";

const MappingReview = dynamic(() => import("../import/MappingReview").then((m) => m.MappingReview), { ssr: false });

/**
 * The first screen of JD Match for someone with no CV in this browser (6C,
 * 2026-12-20). It used to say "First, you'll need a CV to match" and stop.
 *
 * One screen: what the tool does in three lines, a box for the job ad, and
 * three ways to bring a CV (a file, pasted text, or building one). A made-up
 * example shows the result before anything is pasted, with nothing sent.
 *
 *   - A file goes through the builder's own import (the tested path for PDF
 *     and Word, read in the browser) and the person is brought back here
 *     with the ad still in the box.
 *   - Pasted text is read in the browser by the same parser and shown on the
 *     same review screen before anything is kept.
 * Nothing of the CV leaves the browser either way.
 */
const MIN_CV_CHARS = 200;

const card: React.CSSProperties = { background: "var(--ff-card)", borderRadius: "var(--radius-card)", padding: "22px 20px", boxShadow: "var(--shadow-float)" };
const label: React.CSSProperties = { display: "block", fontSize: 13, fontWeight: 600, color: "var(--ff-ink)", marginBottom: 6 };
const area: React.CSSProperties = { width: "100%", padding: 12, borderRadius: 12, border: "1px solid var(--ff-line)", background: "var(--ff-card)", fontFamily: "var(--font-body)", fontSize: 14, lineHeight: 1.5, color: "var(--ff-ink)", resize: "vertical" };

export const JdLanding = ({ jobText, onJobText, below }: { jobText: string; onJobText: (next: string) => void; below?: React.ReactNode }) => {
  const router = useRouter();
  const importCvVersion = useCvStore((s) => s.importCvVersion);
  const [showSample, setShowSample] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [cvText, setCvText] = useState("");
  const [parsed, setParsed] = useState<ParsedDocument | null>(null);
  const [note, setNote] = useState("");

  const sample = useMemo(() => {
    const result = matchRequirementsToCv(SAMPLE_REQUIREMENTS, sampleCv(defaultCvData));
    return { result, heat: buildHeatmap(SAMPLE_AD, result.terms) };
  }, []);

  const toBuilder = (href: string, id: string) => {
    if (jobText.trim()) stashJdCarry(jobText.trim());
    markJdReturn();
    track("cta_click", { cta_id: id, cta_location: "jd_match_landing" });
    router.push(href);
  };

  const readPasted = async () => {
    setNote("");
    if (cvText.trim().length < MIN_CV_CHARS) {
      setNote("That is too short to read as a CV. Paste the whole text of your CV.");
      return;
    }
    const { parseTextToDocument } = await import("../../lib/importers/textParser");
    const doc = parseTextToDocument(cvText);
    if (!hasUsableContent(mapParsedToCv(doc))) {
      track("cv_import_failed", { file_type: "pasted_text", error_reason: "mapping_empty" });
      setNote("We could not find a name, a job or a school in that text. Paste the whole CV, or upload the file instead.");
      return;
    }
    setParsed(doc);
  };

  if (parsed) {
    return (
      <MappingReview
        source="pasted text"
        parsed={parsed}
        onConfirm={(partial, mode) => {
          importCvVersion(partial, mode);
          track("cv_import", { file_type: "pasted_text", merge_mode: mode });
          setParsed(null);
          setCvText("");
        }}
        onCancel={() => setParsed(null)}
      />
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", padding: "20px 16px", overflowY: "auto" }} data-testid="jd-landing">
      <div style={{ margin: "0 auto", width: "100%", maxWidth: 620, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={card}>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 700, color: "var(--ff-ink)", margin: "0 0 6px", letterSpacing: "-0.01em" }}>
            Match your CV to a job ad
          </h1>
          <ol style={{ margin: "0 0 14px", paddingLeft: 20, listStyle: "decimal", fontSize: 14, lineHeight: 1.6, color: "var(--ff-ink-2)" }}>
            <li>Paste the ad of a job you are applying for.</li>
            <li>Add your CV: a file, pasted text, or build one here.</li>
            <li>See which of the ad&apos;s words your CV shows and which it does not, then fix the gaps that are true for you.</li>
            {APPLICATION_PACK_ON && (
              <li>
                Press <strong>Tailor my CV</strong>: MakeMyCV Pro rewords your lines for this ad, and you keep or skip each change. Your first one is free.
              </li>
            )}
          </ol>

          <label htmlFor="jd-landing-ad" style={label}>
            The job ad
          </label>
          <textarea
            id="jd-landing-ad"
            value={jobText}
            onChange={(e) => onJobText(e.target.value)}
            rows={5}
            maxLength={12000}
            placeholder="Paste the text of the job ad here"
            style={area}
          />
          <button
            type="button"
            className="cv-btn-ghost"
            style={{ marginTop: 8, width: "auto" }}
            data-testid="jd-sample-toggle"
            aria-expanded={showSample}
            onClick={() => {
              if (!showSample) track("cta_click", { cta_id: "jd_match_sample_open", cta_location: "jd_match_landing" });
              setShowSample((v) => !v);
            }}
          >
            <Icon name="lightbulb" size={14} />
            {showSample ? "Hide the example" : "No ad to hand? See an example first"}
          </button>

          <p style={{ ...label, margin: "16px 0 8px" }}>Your CV</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" className="cv-btn-primary" style={{ flex: "1 1 180px" }} data-testid="jd-landing-upload" onClick={() => toBuilder("/builder?import=1", "jd_match_landing_upload_cv")}>
              <Icon name="upload" size={14} />
              Upload my CV (PDF / Word)
            </button>
            <button
              type="button"
              className="cv-btn-secondary"
              style={{ flex: "1 1 180px" }}
              data-testid="jd-landing-paste"
              aria-expanded={pasting}
              onClick={() => {
                if (!pasting) track("cta_click", { cta_id: "jd_match_landing_paste_cv", cta_location: "jd_match_landing" });
                setPasting((v) => !v);
              }}
            >
              Paste my CV text
            </button>
            <button type="button" className="cv-btn-secondary" style={{ flex: "1 1 180px" }} data-testid="jd-landing-build" onClick={() => toBuilder("/builder", "jd_match_landing_build_cv")}>
              <Icon name="plus" size={14} />
              Build my UAE CV — free
            </button>
          </div>

          {pasting && (
            <div style={{ marginTop: 12 }}>
              <label htmlFor="jd-landing-cv" style={label}>
                The text of your CV
              </label>
              <textarea
                id="jd-landing-cv"
                value={cvText}
                onChange={(e) => setCvText(e.target.value)}
                rows={7}
                maxLength={30000}
                placeholder="Open your CV, select everything, copy, and paste it here"
                aria-describedby="jd-landing-cv-note"
                style={area}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginTop: 8 }}>
                <button type="button" className="cv-btn-primary" style={{ width: "auto" }} data-testid="jd-landing-read" onClick={() => void readPasted()}>
                  Read my CV
                </button>
                <span id="jd-landing-cv-note" role="status" style={{ flex: "1 1 220px", fontSize: 12.5, lineHeight: 1.5, color: note ? "var(--ff-warn)" : "var(--ff-muted)" }}>
                  {note || "You will see what was read, and can correct it, before anything is kept."}
                </span>
              </div>
            </div>
          )}

          <p style={{ fontSize: 12, color: "var(--ff-muted)", lineHeight: 1.5, margin: "14px 0 0" }}>
            Your CV stays in your browser: a file or pasted text is read here and never uploaded. Only the job ad&apos;s text is sent to be read
            by AI, and it is not kept.
          </p>
        </div>

        {showSample && (
          <div style={card} data-testid="jd-sample">
            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ff-accent-dark)" }}>
              Example · the job ad and the CV are made up
            </p>
            <p style={{ margin: "6px 0 0", fontSize: 15, fontWeight: 600, color: "var(--ff-ink)" }}>
              This made-up CV shows {sample.result.matchedCount} of the {sample.result.totalRequirements} things this made-up ad asks for
            </p>
            <p style={{ margin: "4px 0 10px", fontSize: 12.5, lineHeight: 1.5, color: "var(--ff-muted)" }}>
              <span style={{ background: "var(--ff-accent-soft)", color: "var(--ff-accent-dark)", padding: "0 4px", borderRadius: 4, fontWeight: 600 }}>Shown in the CV</span>{" "}
              <span style={{ background: "var(--ff-warn-soft)", color: "var(--ff-warn)", padding: "0 4px", borderRadius: 4, fontWeight: 600, textDecoration: "underline dotted" }}>Not found in the CV</span>
            </p>
            <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.6, color: "var(--ff-ink-2)", background: "var(--ff-paper)", borderRadius: 10, padding: 12 }} data-testid="jd-sample-text">
              {sample.heat.segments.map((s, i) =>
                s.status ? (
                  <mark
                    key={i}
                    data-heat={s.status}
                    style={
                      s.status === "matched"
                        ? { background: "var(--ff-accent-soft)", color: "var(--ff-accent-dark)", padding: "0 2px", borderRadius: 4 }
                        : { background: "var(--ff-warn-soft)", color: "var(--ff-warn)", padding: "0 2px", borderRadius: 4, textDecoration: "underline dotted" }
                    }
                  >
                    {s.text}
                    <span className="sr-only">{s.status === "matched" ? " (shown in the CV)" : " (not found in the CV)"}</span>
                  </mark>
                ) : (
                  <span key={i}>{s.text}</span>
                ),
              )}
            </p>
            <p style={{ margin: "10px 0 0", fontSize: 13, lineHeight: 1.5, color: "var(--ff-ink-2)" }}>
              With your own CV, each word that is not found comes with a way to add it where it is true for you, and nothing is added that is not.
            </p>
            <button
              type="button"
              className="cv-btn-secondary"
              style={{ marginTop: 10, width: "auto" }}
              data-testid="jd-sample-use"
              onClick={() => {
                onJobText(SAMPLE_AD);
                track("cta_click", { cta_id: "jd_match_sample_use_ad", cta_location: "jd_match_landing" });
              }}
            >
              Put this made-up ad in the box to try it
            </button>
          </div>
        )}

        <div style={card}>
          <BuildCheckPair tool="jd_match" hasCv={false} note="Not applying for a particular job yet? Start with the CV itself." />
        </div>
        {APPLICATION_PACK_ON && <ProCard id="jd_match_intro" newTab />}
        {below}
      </div>
    </div>
  );
};
