// A place is not a skill (checker 3B, 2026-12-20).
//
// The model that reads a job ad sometimes returns where the job is ("Dubai",
// "UAE", "Abu Dhabi") among the keywords. Listed as a missing keyword, the
// page then offered to add "Dubai" to the person's skills, and a CV that does
// not say "Dubai" lost match points for it. Where someone lives is a detail
// of the CV's header, never a skill, so place names are taken out of what the
// ad "asks for" before anything is matched or offered.
//
// Only a term that IS a place is removed ("Dubai", "Dubai, UAE", "based in
// Abu Dhabi"). A term that merely contains one ("UAE Labour Law", "Dubai
// Municipality approvals", "GCC experience") is knowledge and stays.

import type { JdRequirements } from "./types";

const PLACES = [
  // UAE
  "uae", "u.a.e", "u.a.e.", "united arab emirates", "emirates", "dubai", "abu dhabi", "sharjah", "ajman",
  "ras al khaimah", "rak", "fujairah", "umm al quwain", "al ain", "jebel ali", "difc", "adgm", "jlt", "deira",
  "bur dubai", "business bay", "dubai marina", "mussafah", "northern emirates",
  // Gulf and region
  "gcc", "gulf", "middle east", "mena", "ksa", "saudi arabia", "saudi", "riyadh", "jeddah", "dammam", "qatar",
  "doha", "kuwait", "kuwait city", "bahrain", "manama", "oman", "muscat",
  // Common origin countries named in ads
  "india", "pakistan", "philippines", "egypt", "jordan", "lebanon", "uk", "united kingdom",
];
const PLACE_SET = new Set(PLACES);

/** Words that may stand around a place without making the term anything more than a place. */
const FILLER = /\b(based|located|location|in|at|the|city|area|region|office|onsite|on-site|emirate|of|and|or|only)\b/g;

export function isLocationTerm(term: string): boolean {
  const cleaned = term
    .toLowerCase()
    .replace(/[()[\]]/g, " ")
    .replace(FILLER, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return false;
  // "Dubai, UAE" / "Dubai - UAE" / "Dubai / Abu Dhabi": every part is a place.
  const parts = cleaned.split(/\s*[,/|–-]\s*|\s{2,}/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 0 && parts.every((p) => PLACE_SET.has(p))) return true;
  // "dubai uae" with no separator.
  let rest = ` ${cleaned} `;
  for (const place of [...PLACES].sort((a, b) => b.length - a.length)) {
    rest = rest.split(` ${place} `).join("  ");
  }
  return rest.trim() === "";
}

/** The same requirements with place names taken out of every list. */
export function withoutLocations(requirements: JdRequirements): JdRequirements {
  const keep = (list: string[]) => list.filter((t) => !isLocationTerm(t));
  return {
    ...requirements,
    hardSkills: keep(requirements.hardSkills),
    tools: keep(requirements.tools),
    certifications: keep(requirements.certifications),
    softSkills: keep(requirements.softSkills),
    keywords: keep(requirements.keywords),
  };
}
