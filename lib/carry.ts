/**
 * What a page on www may hand to the builder (6B, 2026-12-20).
 *
 * Someone who worked out a 30-day notice period, read the nurse CV example
 * or typed their name into the resignation letter used to arrive at an empty
 * builder and start again. This is the whole of what may come with them, and
 * how.
 *
 * TWO CHANNELS, split by what the value is:
 *
 * 1. `?carry=<word>` in the address, for things that say nothing about the
 *    person. Every word is on a closed list below: a notice period of 14, 30,
 *    60 or 90 days, one of the ten example job titles, the city Dubai.
 *    Anything else is ignored, not guessed at. The word is taken out of the
 *    address as soon as it is read, and analytics never sees it: it is not in
 *    KEPT_QUERY_KEYS (lib/pageLocation.ts), so cleanPageUrl() drops it, and
 *    Clarity does not record an address with a query name it does not know.
 *
 * 2. A message between the two tabs, for what IS about the person: the name,
 *    job title and company typed into the resignation letter. Never in an
 *    address, never in a cookie, never through a server. The letter page
 *    opens the builder itself (`?carry=letter`, a word that says only "ask
 *    me"), the builder asks the tab that opened it, and that tab answers with
 *    `postMessage` to this app's origin only. The builder takes an answer
 *    only from a page of www (`CARRY_SITE_ORIGINS`) and only from the tab
 *    that opened it. It happens on one press of a button on the letter page
 *    that says what it does; a tab opened any other way has nobody to ask
 *    and carries nothing.
 *
 * WHAT IS DONE WITH IT: a value goes only into a field that is EMPTY. Nothing
 * a person already has on their CV is ever replaced. What was added is said
 * in a toast with an Undo. No analytics event carries a value or says which
 * field was filled.
 *
 * Pure and tested (carry.test.ts); components/builder/CarryIntake.tsx is the
 * part that touches the page.
 */
import type { CvData, CvExperience } from "./types/cv";
import { AVAILABILITY_OPTIONS } from "./data/uaeOptions";
import { sanitizeCompanyName, sanitizeJobTitle, sanitizeName } from "./sanitize";

export const CARRY_PARAM = "carry";

/** The pages of www a carried message is accepted from. */
export const CARRY_SITE_ORIGINS = ["https://www.makemycv.ae", "https://makemycv.ae"] as const;

/** The two message types. The builder sends the first; www answers with the second. */
export const CARRY_READY = "mmcv:carry-ready";
export const CARRY_MESSAGE = "mmcv:carry";
export const CARRY_VERSION = 1;

/**
 * The example pages on www (lib/cv-role-examples.ts there), slug to the job
 * title as that page writes it. A page added on www needs a line here, or its
 * button opens the builder with nothing carried.
 */
export const CARRY_ROLES: Record<string, string> = {
  accountant: "Accountant",
  "sales-executive": "Sales Executive",
  "customer-service-agent": "Customer Service Agent",
  nurse: "Nurse",
  "civil-engineer": "Civil Engineer",
  "hr-officer": "HR Officer",
  "logistics-coordinator": "Logistics Coordinator",
  receptionist: "Receptionist",
  "real-estate-agent": "Real Estate Agent",
  "hotel-front-desk-agent": "Hotel Front Desk Agent",
};

/** The notice periods the calculator can hand over, as the UAE Essentials step words them. */
export const CARRY_NOTICE: Record<string, (typeof AVAILABILITY_OPTIONS)[number]> = {
  notice_14: "2 weeks notice",
  notice_30: "30 days notice",
  notice_60: "60 days notice",
  notice_90: "90 days notice",
};

export const CARRY_CITIES: Record<string, string> = { city_dubai: "Dubai, UAE" };

export type Carry =
  | { kind: "availability"; value: string }
  | { kind: "headline"; value: string }
  | { kind: "location"; value: string }
  | { kind: "letter" };

/** A word from the address as what it stands for, or null for anything not on the lists. */
export function readCarry(word: string | null | undefined): Carry | null {
  if (!word) return null;
  if (word === "letter") return { kind: "letter" };
  if (has(CARRY_NOTICE, word)) return { kind: "availability", value: CARRY_NOTICE[word] };
  if (has(CARRY_CITIES, word)) return { kind: "location", value: CARRY_CITIES[word] };
  if (word.startsWith("role_")) {
    const slug = word.slice("role_".length);
    if (has(CARRY_ROLES, slug)) return { kind: "headline", value: CARRY_ROLES[slug] };
  }
  return null;
}

/** Own keys only: "constructor" and "__proto__" are not on any list. */
function has(list: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(list, key);
}

const empty = (value?: string | null) => !value || value.trim() === "";

export type CarryResult = {
  /** The sections to write, or none when nothing was empty. */
  personal?: CvData["personal"];
  experience?: CvExperience[];
  /** What was added, in the words the toast uses. */
  added: string[];
};

/** A closed-list value into its field, if that field is empty. */
export function applyCarry(cv: CvData, carry: Exclude<Carry, { kind: "letter" }>): CarryResult {
  const personal = cv.personal;
  if (carry.kind === "availability") {
    if (!empty(personal.availability)) return { added: [] };
    return { personal: { ...personal, availability: carry.value }, added: [`availability (${carry.value})`] };
  }
  if (carry.kind === "headline") {
    if (!empty(personal.headline)) return { added: [] };
    return { personal: { ...personal, headline: carry.value }, added: [`headline (${carry.value})`] };
  }
  if (!empty(personal.location)) return { added: [] };
  return { personal: { ...personal, location: carry.value }, added: [`city (${carry.value})`] };
}

export type LetterDetails = { fullName: string; jobTitle: string; company: string };

const MAX_LENGTH = 80;

/**
 * What www sent, checked. Null unless it is exactly the message this app
 * asks for. Each field is cut to 80 characters and passed through the same
 * filter as the builder's own field for it, so nothing reaches the CV this
 * way that could not be typed there.
 */
export function readLetterMessage(data: unknown): LetterDetails | null {
  if (!data || typeof data !== "object") return null;
  const message = data as Record<string, unknown>;
  if (message.type !== CARRY_MESSAGE || message.v !== CARRY_VERSION) return null;
  const details = message.details;
  if (!details || typeof details !== "object") return null;
  const d = details as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value.slice(0, MAX_LENGTH) : "");
  const read: LetterDetails = {
    fullName: sanitizeName(text(d.fullName)).trim(),
    jobTitle: sanitizeJobTitle(text(d.jobTitle)).trim(),
    company: sanitizeCompanyName(text(d.company)).trim(),
  };
  return read.fullName || read.jobTitle || read.company ? read : null;
}

/** "Sana Khan" → first "Sana", last "Khan"; one word is a first name; the rest of three is the last name. */
export function splitName(fullName: string): { firstName: string; lastName: string } {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  return { firstName: words[0] ?? "", lastName: words.slice(1).join(" ") };
}

/**
 * The letter's details into the CV: the name when the CV has no name at all,
 * the job title and company into the FIRST role card when that card has
 * neither. A CV with a name keeps it; a first role with a title or a company
 * is left alone.
 */
export function applyLetter(cv: CvData, details: LetterDetails): CarryResult {
  const added: string[] = [];
  let personal: CvData["personal"] | undefined;
  let experience: CvExperience[] | undefined;

  if (details.fullName && empty(cv.personal.firstName) && empty(cv.personal.lastName)) {
    personal = { ...cv.personal, ...splitName(details.fullName) };
    added.push("name");
  }

  const first = cv.experience[0];
  if (first && empty(first.role) && empty(first.company) && (details.jobTitle || details.company)) {
    experience = [
      { ...first, role: details.jobTitle || first.role, company: details.company || first.company },
      ...cv.experience.slice(1),
    ];
    if (details.jobTitle) added.push("job title");
    if (details.company) added.push("company");
  }

  return { personal, experience, added };
}

/** "Added from the notice calculator: availability (30 days notice)." */
export function carryToast(source: string, added: readonly string[]): string {
  const list = added.length <= 1 ? added.join("") : `${added.slice(0, -1).join(", ")} and ${added[added.length - 1]}`;
  return `Added from ${source}: ${list}.`;
}

export const CARRY_SOURCES: Record<Carry["kind"], string> = {
  availability: "the notice calculator",
  headline: "the CV example",
  location: "the Dubai CV page",
  letter: "your resignation letter",
};
