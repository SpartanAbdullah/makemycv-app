// The builder's ten steps as four parts (guided start, 2026-12-21).
//
// "STEP 01 / 10" told a first-time visitor that nine more screens stood
// between them and a CV. The steps are the same ten and every one is still
// a button in the bar; what changes is how the journey is described: four
// parts, the last of which is the download. Pure, so the bar, the heading
// read out to a screen reader and the tests share one list.

import { builderSteps, type BuilderStep } from "./utils/steps";

export type BuilderPhase = {
  id: "about" | "background" | "strengths" | "finish";
  /** Shown in the bar and read out: sentence case, no number in it. */
  label: string;
  steps: readonly BuilderStep["id"][];
};

export const BUILDER_PHASES: readonly BuilderPhase[] = [
  { id: "about", label: "About you", steps: ["personal", "uaeEssentials", "summary"] },
  { id: "background", label: "Work and education", steps: ["experience", "education"] },
  { id: "strengths", label: "Skills and extras", steps: ["skills", "languages", "certifications", "projects"] },
  { id: "finish", label: "Review and download", steps: ["review"] },
];

export const totalPhases = BUILDER_PHASES.length;

/** Index of the part a step belongs to. An unknown step is in the first. */
export function phaseIndexOf(stepId: string): number {
  const i = BUILDER_PHASES.findIndex((p) => (p.steps as readonly string[]).includes(stepId));
  return i === -1 ? 0 : i;
}

/** "Part 2 of 4": the one counter the builder prints. */
export const formatPhaseCounter = (index: number) => `Part ${index + 1} of ${totalPhases}`;

/** Every step is in exactly one part, in the builder's own order. */
export function phasesCoverSteps(): boolean {
  const flat = BUILDER_PHASES.flatMap((p) => p.steps);
  return flat.length === builderSteps.length && builderSteps.every((s, i) => flat[i] === s.id);
}
