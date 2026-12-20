# Arabic, NOC, licence and visa: fit audit (21 Dec 2026)

What was looked at: how an Arabic or Urdu name and header render in all 14
templates; and where the UAE details a recruiter screens on (visa, notice
period, nationality, driving licence, NOC, professional licences) can be
entered, are checked, are printed and are read by the import.

Made-up people only. The header pictures (42 of them, three personas on each
template) are in `_cowork/arabic-audit-2026-12/` on the owner's machine;
`scripts/arabic-header-audit.mjs` makes them again and prints the measures.

**No rendering bug was found that is unambiguous, so no template was
changed.** One stale sentence in `CLAUDE.md` was corrected. Everything else
below is a gap or a question, each for a decision.

## 1. Arabic and Urdu names in the header

Measured on the preview page for every template with the personas
`arabic-name` ("Omar Al-Hashimi · عمر الفارسي"), `urdu-name` and
`bilingual`:

| Check | Result (42 headers) |
|---|---|
| Any text outside the page | 0 |
| Any text cut off by its box | 0 |
| A missing-letter box (□ or �) | 0 |
| Arabic letters set in the Arabic face (Vazirmatn) | 42 of 42 |
| Name on one line | 35. On two or three lines in the three sidebar templates (Executive, Onyx, Sandstone): the sidebar is narrow and a Latin + Arabic name is long. It wraps between words, never inside one. |
| PDF text layer (existing `npm run smoke:arabic`) | 98 of 98 files pass: every Arabic word is in the PDF's text in reading order |

So the header is sound. Four things are worth knowing:

| # | Finding | Kind | Suggested |
|---|---|---|---|
| A1 | In the three sidebar templates a bilingual name takes two or three lines, and the Arabic half can break after its first word ("ليلى" / "المنصوري"). Readable, not pretty. | Cosmetic | Offer "Arabic name on its own line" as a rule for sidebars: both names whole. A design call. |
| A2 | The CV's root says `lang="en"` whatever script the text is in. A screen reader reads Arabic text with an English voice; some ATS and PDF readers use the language tag too. | Accessibility gap | Mark Arabic runs `lang="ar"` (the code already finds them for the font). Not done: it touches every text run, and Urdu, Farsi and Arabic share the script. |
| A3 | A paragraph that mixes an English sentence and then an Arabic one (the bilingual summary) is laid out left to right, so the Arabic sentence's full stop sits at its right-hand end, where an Arabic reader expects the sentence to begin. | Needs a native reader's eye | If confirmed: put each language in its own paragraph in the summary box (a line break), which the layout already handles correctly. I did not change it because I cannot judge it as a reader. |
| A4 | The made-up Arabic personas used for these checks pair unrelated names (Latin "Sara Mahmoud" with Arabic "سارة الحوسني"). They are test data and never shown to a visitor. | Tidiness | Align them when the fictional-samples work (#92) lands, which rewrites that file. |

There is one **name box per language**: none. The builder has First name and
Last name; someone who wants both scripts types both into them ("Omar عمر").
That works and prints, but nothing tells them it is allowed, and the import
puts an Arabic name wherever it finds it.

## 2. The UAE details, end to end

| Detail | Builder | Checker | Templates and PDF | Import | JD Match |
|---|---|---|---|---|---|
| Visa status | A list of 12 (UAE National … Outside UAE, available to relocate), or an older free-text value kept as it is | Checked, with points; a Gulf blocker in 3A | Printed by all 14 ("Visa: …") | Read from a labelled line ("Visa status:", "Residence visa:") | **Not recognised as a field.** An ad that asks for "own visa" or "transferable visa" is treated as a keyword gap. |
| Notice period / availability | A list of 5 (Immediate … 90 days); the seniority draft (#94) adds 4 and 6 months | Checked, with points | Printed by all 14 ("Available: …") | Read from "Notice period:", "Availability:", "Joining:" | Recognised: points at the field instead of offering a keyword |
| Nationality | Free text | Shown, no points (adding points is a rubric change) | Printed by all 14 unless the person switches it off (#94 adds the switch) | Read from "Nationality:" | Not recognised |
| Driving licence | A list: Light Vehicle, Heavy Vehicle, Motorcycle, International licence, None | Optional check | Printed as "Driving licence: Light Vehicle" when set and not "None" | Read from a labelled line | Recognised; an international licence is never taken to answer "UAE driving licence" |
| Date of birth | Free text | Not checked | Printed by 10 of 14 (list in `capabilities.ts`); #94 makes it off by default | Read, shown in the import review with Remove | Not used |
| **NOC** (no-objection certificate) | **No field anywhere** | Not checked | Not printed | Not read | Not recognised |
| Professional licences (DHA, DOH, MOHAP, RERA, NEBOSH, PMP…) | Entered as certifications; adding one from a suggestion asks "do you hold this?" first | Not checked as a licence | Printed in Certifications | Read as certifications | A missing one can be added only after the same question |
| Licence number / expiry | No field (a certification has a name, an issuer and a date) | - | - | - | - |

## 3. Gaps, in order of how often they will bite

| # | Gap | Who it affects | Why it matters | Smallest fix | Decision needed |
|---|---|---|---|---|---|
| G1 | **No NOC anywhere.** The blog on www mentions NOC in several posts; the builder has nowhere to say "NOC available". | People on a family or spouse visa, and anyone changing employer mid-contract | UAE ads ask for it by name ("NOC required", "husband's NOC"). Today the only place to write it is the summary. | One more line in UAE Essentials: "NOC" with "Available" / "Not needed" / blank, printed as "NOC: Available" beside the visa. | A new printed field: yes or no. It touches 14 templates, the PDF and Word, like the Education city did. |
| G2 | **JD Match treats visa wording in an ad as a skill.** "Own visa", "transferable visa", "valid UAE residence" become gaps with "Add to skills". | Everyone matching against a UAE ad | A visa is not a skill, and the page offers to print it as one. Same family as "a place is not a skill" (fixed in the 3B draft). | Recognise visa and NOC phrases in `uaeFieldFor()` and point at the UAE Essentials field, as it does for the licence. | None; safe to build. Not built here: it changes match results and belongs with 3B's place filter. |
| G3 | The licence list does not say "UAE". The label in the builder is "UAE driving licence", but the CV prints "Driving licence: Light Vehicle". | Drivers, sales, field roles | Ads ask for a "valid UAE driving licence"; a recruiter searching that phrase will not find "Light Vehicle". | Print "UAE driving licence: Light Vehicle" for the three UAE classes; leave "International licence" as it is. | Wording on the printed CV: yes or no. |
| G4 | No licence number or expiry for a professional licence. | Nurses, doctors, brokers, safety officers | DHA / DOH and RERA are checkable against a register; recruiters ask for the number at screening. | An optional "Licence or registration no." on a certification. | A new printed field. Also a privacy question: a number is an identifier. |
| G5 | The root `lang` is always English (A2). | Arabic-script CVs read by screen readers and some parsers | Wrong pronunciation; possible mis-detection of language | Tag Arabic runs. | Engineering only; needs a careful pass and the PDF equivalent. |
| G6 | Nothing says a name may be typed in two scripts. | Arabic speakers | They may not try, or may put the Arabic name in the headline. | One helper line under the name boxes. | Wording. Step 1 is under the 1B experiment: wait for the read. |
| G7 | Visa list has no "Spouse / dependent visa (NOC available)" wording and "Family sponsorship" is the only family option. | Dependants | They look for the words they use | Covered by G1. | With G1. |

## 4. How the checker treats an Arabic CV

Scored with the builder's own engine, same made-up person on the Classic
template: the English version scores 89, the `arabic-name` version 89, the
`bilingual` version 92 and the `arabic-only` version 86. So an Arabic name or
a bilingual CV is not marked down. The checker's own page says nothing about
language: an Arabic-only CV is read by a prompt and word lists written for
English, and three points is the whole difference on this one sample. That
is one sample, not a measurement; a real Arabic-only CV with Arabic bullets
throughout was not tested.

## 5. What was changed on this branch

- `CLAUDE.md`: the sentence "Every rendered template root carries
  `.cv-print`" was wrong (six of the fourteen do; all fourteen carry
  `.cv-bidi`, and the stylesheet's own comment says so). Corrected, because
  the next person to write a print rule would rely on it.
- `scripts/arabic-header-audit.mjs`: the audit, so it can be run again.

Nothing a visitor sees was changed.
