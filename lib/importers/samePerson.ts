// Is the file being imported the CV of the person whose CV is saved here?
// (2026-12-13, bug 2 of the trust-bug report.)
//
// The import review preselected "Add to my current CV" whenever anything was
// saved. On a shared computer (a typing centre, a family laptop) the next
// person's file was then added under the previous person's name, email and
// photo. Preselecting "Replace" for everyone is not the answer either: it
// was the default until 2026-11 and it deleted people's own CVs in one click.
// So the default follows what the two CVs say about who they belong to:
//
//   same       → "Add to my current CV" preselected, as before.
//   different  → "Replace my current CV" preselected. Nothing is removed
//                until the person presses the button, which then says so.
//   unsure     → nothing preselected; the person chooses, both options shown.
//
// "different" is the verdict that can cost someone their own CV, so it needs
// two things at once: names that share no word, and an email, phone or
// LinkedIn address that differs with none that agrees. Anything less is
// "unsure". A wrong "unsure" costs one tap; a wrong "same" is what happened
// before this file existed.
//
// Everything here runs in the browser on the two CVs already in memory.
// Nothing is sent anywhere and the verdict is not an analytics parameter.

export type PersonIdentity = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  linkedin?: string;
};

export type PersonVerdict = "same" | "different" | "unsure";

export type PersonComparison = {
  verdict: PersonVerdict;
  /** The two names as written, for the sentence on screen. "" when absent. */
  savedName: string;
  importedName: string;
};

type Signal = "match" | "conflict" | "unknown";

const TITLES = new Set(["mr", "mrs", "ms", "miss", "dr", "eng", "engr", "prof", "sheikh", "sayed", "syed"]);

/** One word of a name, folded so spelling variants of the same name agree:
 *  accents and case dropped; for words of five letters or more the vowels
 *  and doubled letters too ("Mohammed" / "Muhammad" / "Mohamed" → "mhmd",
 *  "Abdullah" / "Abdallah" → "bdlh"). Short words are kept whole: "Ali" and
 *  "Ola" must not agree. */
function nameKey(word: string): string {
  const w = word
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  if (!/^[a-z]+$/.test(w) || w.length < 5) return w;
  const skeleton = w.replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
  return skeleton.length >= 2 ? skeleton : w;
}

export function nameWords(first?: string, last?: string): string[] {
  return `${first ?? ""} ${last ?? ""}`
    .split(/[^\p{L}\p{M}]+/u)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !TITLES.has(w.toLowerCase()))
    .map(nameKey);
}

function normalizeEmail(email?: string): string {
  return (email ?? "").trim().toLowerCase();
}

/** The last nine digits: "+971 50 123 4567", "00971501234567" and
 *  "050 123 4567" are one number. Under seven digits is not a phone number. */
function normalizePhone(phone?: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 7 ? digits.slice(-9) : "";
}

function normalizeLinkedin(url?: string): string {
  const m = (url ?? "").toLowerCase().match(/linkedin\.com\/in\/([^/?#\s]+)/);
  return m ? m[1].replace(/\/+$/, "") : "";
}

function compareValue(a: string, b: string): Signal {
  if (!a || !b) return "unknown";
  return a === b ? "match" : "conflict";
}

type NameSignal = "match" | "partial" | "conflict" | "unknown";

/** match: every word of the shorter name is in the longer one ("Layla" and
 *  "Layla Haddad", "Layla Haddad" and "Layla M. Haddad"). partial: they share
 *  a word but each has one the other lacks ("Mohammed Ali" and "Mohammed
 *  Khan"). conflict: no word in common. */
function compareNames(a: string[], b: string[]): NameSignal {
  if (a.length === 0 || b.length === 0) return "unknown";
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const longSet = new Set(long);
  const shared = short.filter((w) => longSet.has(w)).length;
  if (shared === short.length) return "match";
  return shared > 0 ? "partial" : "conflict";
}

const displayName = (p: PersonIdentity) =>
  `${(p.firstName ?? "").trim()} ${(p.lastName ?? "").trim()}`.trim();

export function comparePerson(saved: PersonIdentity, imported: PersonIdentity): PersonComparison {
  const savedName = displayName(saved);
  const importedName = displayName(imported);
  const name = compareNames(
    nameWords(saved.firstName, saved.lastName),
    nameWords(imported.firstName, imported.lastName),
  );
  const contacts: Signal[] = [
    compareValue(normalizeEmail(saved.email), normalizeEmail(imported.email)),
    compareValue(normalizePhone(saved.phone), normalizePhone(imported.phone)),
    compareValue(normalizeLinkedin(saved.linkedin), normalizeLinkedin(imported.linkedin)),
  ];
  const contactMatch = contacts.includes("match");
  const contactConflict = contacts.includes("conflict");

  let verdict: PersonVerdict;
  if (name === "conflict") {
    // Two names with no word in common. Clearly someone else only when a
    // contact detail differs as well and none agrees; a shared email under
    // two names (a typing centre's own address) is a question, not an answer.
    verdict = contactConflict && !contactMatch ? "different" : "unsure";
  } else if (name === "match") {
    verdict = "same";
  } else if (name === "partial") {
    // "Mohammed Ali" and "Mohammed Khan": only a shared contact detail settles it.
    verdict = contactMatch ? "same" : "unsure";
  } else {
    // One side has no name. A shared contact detail is enough for "same";
    // nothing else is enough for anything.
    verdict = contactMatch && !contactConflict ? "same" : "unsure";
  }
  return { verdict, savedName, importedName };
}
