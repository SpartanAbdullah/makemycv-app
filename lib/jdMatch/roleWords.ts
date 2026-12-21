// "Does the CV say the job title I am aiming for?" (checker 3B, 2026-12-20)
//
// A recruiter's search starts with the job title. The report can say, with no
// AI and nothing sent anywhere, which words of a title the person typed appear
// in the places a title is read from (the headline and the job titles) and
// which appear nowhere in the CV. It describes the document, never the person.

import type { CvData } from "../types/cv";
import { extractCvCorpus, normalizeText } from "./extractCvText";

const SMALL = new Set(["a", "an", "the", "of", "and", "or", "for", "in", "at", "to", "with", "on", "jr", "sr"]);

export type RoleWord = { word: string; where: "title" | "elsewhere" | "nowhere" };

export function roleWords(role: string, cv: CvData): RoleWord[] {
  const words = [...new Set(normalizeText(role).split(" ").filter((w) => w.length >= 2 && !SMALL.has(w)))].slice(0, 8);
  if (words.length === 0) return [];
  const titles = ` ${normalizeText([cv.personal.headline, ...cv.experience.map((e) => e.role)].filter(Boolean).join(" "))} `;
  const all = ` ${normalizeText(extractCvCorpus(cv))} `;
  return words.map((word) => ({
    word,
    where: titles.includes(` ${word} `) ? "title" : all.includes(` ${word} `) ? "elsewhere" : "nowhere",
  }));
}
