"use client";

import Link from "next/link";
import { track } from "@/lib/analytics";

/**
 * How every tool page ends (6C, 2026-12-20): the two next steps at the same
 * weight, as on www's tools since 6A. Someone with a CV has no use for
 * "build", and someone without one cannot "check", so both are always there
 * and neither is a dead end: the builder opens empty or on the saved CV, and
 * the checker takes a file.
 *
 * `cta_click` with a closed-list id: `<tool>_end_build_cv` and
 * `<tool>_end_check_cv`, location `tool_end`. Nothing about the person.
 */
export const PAIR_TOOLS = ["cover_letter", "linkedin_message", "jd_match"] as const;
export type PairTool = (typeof PAIR_TOOLS)[number];

export default function BuildCheckPair({ tool, hasCv, note }: { tool: PairTool; hasCv: boolean; note?: string }) {
  return (
    <div data-testid="build-check-pair" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {note && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--ff-ink-2)" }}>{note}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <Link
          href="/builder"
          className="cv-btn-primary"
          style={{ flex: "1 1 200px", textDecoration: "none", justifyContent: "center" }}
          onClick={() => track("cta_click", { cta_id: `${tool}_end_build_cv`, cta_location: "tool_end" })}
        >
          {hasCv ? "Open my CV" : "Build my CV"}
        </Link>
        <Link
          href="/resume-checker"
          className="cv-btn-primary"
          style={{ flex: "1 1 200px", textDecoration: "none", justifyContent: "center" }}
          onClick={() => track("cta_click", { cta_id: `${tool}_end_check_cv`, cta_location: "tool_end" })}
        >
          Check my CV
        </Link>
      </div>
    </div>
  );
}
