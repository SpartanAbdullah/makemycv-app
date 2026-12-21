// The JD Match result as plain text, for "Copy result" (6C, 2026-12-20).
//
// What is copied is what the page shows: the role, how many of the ad's
// requirements the CV shows, and the two lists of the ad's own words. It goes
// to the person's clipboard and nowhere else. No percentage is promised.

import type { JdMatchResult } from "./types";

export function resultAsText(result: JdMatchResult): string {
  const shown = result.terms.filter((t) => t.matched).map((t) => t.term);
  const missing = result.terms.filter((t) => !t.matched).map((t) => t.term);
  const lines = [
    `JD Match${result.jobTitle ? `: ${result.jobTitle}` : ""}`,
    `My CV shows ${result.matchedCount} of the ${result.totalRequirements} things this job ad asks for.`,
  ];
  if (shown.length) lines.push(`Shown in my CV: ${shown.join(", ")}.`);
  if (missing.length) lines.push(`Not found in my CV: ${missing.join(", ")}.`);
  return lines.join("\n");
}
