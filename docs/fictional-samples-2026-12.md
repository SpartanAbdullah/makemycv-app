# Sample CVs name no real organisation; tips cite a page or nothing (2026-12-21)

**Status: built, NOT released.** Branch `fictional-samples` in both repositories, draft pull
requests off `main`. They merge only on the owner's word after the 28 Dec read. The blog
byline is not touched. No builder logic, analytics, score, parser or title is touched.

Principle (owner + Muse): a real company beside invented figures is a claim about that
company, so it is replaced with a made-up one. Universities too. A citation is a link a
reader can open, or it is not printed; accurate government guidance is named and linked.

## 1. Inventory: `lib/data/preview-profiles.ts` (line numbers on `main`)

This file feeds the 14 template previews, their Arabic, Urdu and bilingual variants, the
gallery pictures on www and the PDF checks.

| Real organisation | Used as | Lines | Invented figures beside it | What happened |
|---|---|---|---|---|
| Emirates NBD | employer | 60 | yes | → Tareef Bank |
| Al-Futtaim Group | employer | 75 | yes | → Rimal Motors Group |
| KPMG Lower Gulf | employer | 89 | yes | → Qaws Audit & Advisory |
| American University of Sharjah | employer, named in text, school | 104, 356, 381, 396 | yes | → Sidra Valley University |
| CFA Institute | certificate issuer | 129 | no | kept: a real credential and its issuer, no figures attached |
| Careem | employer | 160, 773 | yes | → NasimRide |
| Mashreq Bank | employer | 175 | yes | → Mishkat Bank |
| University of Sharjah | school | 191 | yes | → Ghaf Valley University |
| Google | certificate issuer | 216 | no | kept: a real credential and its issuer, no figures attached |
| Meta | certificate issuer | 222 | no | kept: a real credential and its issuer, no figures attached |
| Aldar Properties | employer | 253 | yes | → Zahra Bay Properties |
| Emaar Properties | employer | 268 | yes | → Ramla Developments |
| Majid Al Futtaim | employer, named in text | 283, 357, 367 | yes | → Qantara Malls |
| London Business School | school | 299 | yes | → Thames Bridge Business School |
| American University of Beirut | school | 307 | yes | → Cedar Coast University |
| INSEAD | certificate issuer | 331 | yes | → Thames Bridge Business School |
| Coursera | certificate issuer | 422 | no | kept: a real credential and its issuer, no figures attached |
| Address Downtown | employer | 470 | yes | → Hotel Lazord Downtown |
| Atlantis The Palm | employer | 485 | yes | → Mahara Bay Resort |
| Rotana Hotels | employer | 499 | yes | → Safa Tree Hotels |
| Lebanese American University | school | 514 | yes | → Levant Coast University |
| AHLEI | certificate issuer | 541 | no | kept: a real credential and its issuer, no figures attached |
| Dubai Corporation for Ambulance Services | certificate issuer | 547 | no | → "Accredited first-aid training centre, Dubai" |
| ALEC Engineering & Contracting | employer | 640 | yes | → Sanad Ridge Contracting |
| Khansaheb Civil Engineering | employer | 655 | yes | → Hajar Peak Civil Engineering |
| Descon Engineering | employer | 669 | yes | → Indus Ridge Engineering |
| University of the Punjab | school | 684 | yes | → Ravi Plains University |
| Chartered Institute of Procurement | certificate issuer | 713 | no | kept: a real credential and its issuer, no figures attached |
| Institute for Supply Management | certificate issuer | 719 | no | kept: a real credential and its issuer, no figures attached |
| Network International | employer | 758 | yes | → QafilaPay |
| Apple Pay | named in text | 767 | yes | → "mobile-wallet" (Apple Pay and Samsung Pay) |
| Careem Pay | named in text | 780 | yes | → NasimRide Pay |
| Infosys | employer | 787 | yes | → Nilgiri Softworks |
| Tata Consultancy Services | employer | 801 | yes | → Shevaroy Systems |
| TCS | named in text | 809 | yes | → "the company" |
| Anna University | school | 816 | yes | → Coromandel Coast Institute of Technology |
| Amazon Web Services | certificate issuer | 848 | no | kept: a real credential and its issuer, no figures attached |
| Scrum Alliance | certificate issuer | 854 | no | kept: a real credential and its issuer, no figures attached |
| United Arab Emirates | employer, named in text, school | 882, 908, 923 | yes | → Hafeet Technical University |
| e& | named in text | 883 | yes | → Wameed Telecom |
| e& (Etisalat) | employer | 894 | yes | → Wameed Telecom |
| Cisco Networking Academy | certificate issuer | 954 | no | kept: a real credential and its issuer, no figures attached |
| مجموعة الخليج القابضة | employer | 1102 | yes | → مجموعة رمال للسيارات (Rimal Motors Group) |
| شركة الإمارات للتطوير العقاري | employer | 1110 | yes | → زهرة باي العقارية (Zahra Bay Properties) |
| ديلويت الشرق الأوسط | employer | 1118 | yes | → قوس للتدقيق والاستشارات (Qaws Audit & Advisory) |
| بنك المشرق | employer | 1126 | yes | → بنك مشكاة (Mishkat Bank) |
| شركة أبوظبي الوطنية للطاقة | employer | 1134 | yes | → سند ريدج للمقاولات (Sanad Ridge Contracting) |
| مجموعة الفطيم | employer | 1142 | yes | → قنطرة مولز (Qantara Malls) |
| جامعة الإمارات العربية المتحدة | school | 1185, 1259 | yes | → جامعة حفيت التقنية (Hafeet Technical University) |
| AICPA | certificate issuer | 1210 | no | kept: a real credential and its issuer, no figures attached |
| الهيئة الاتحادية للضرائب | certificate issuer | 1211 | no | kept: a real credential and its issuer, no figures attached |
| جامعة الشارقة | school | 1250 | yes | → جامعة وادي الغاف (Ghaf Valley University) |
| گلف لاجسٹکس سروسز | employer | 1312 | yes | → ڈھاؤ لائن لاجسٹکس (Dhow Line Logistics) |
| ٹرک اینڈ ڈیلیوری کمپنی | employer | 1312 | yes | → سینڈ لائن ڈیلیوریز (Sandline Deliveries) |

Other real names in the app, **not samples and not changed**:

| Where | What | Figures | Why kept |
|---|---|---|---|
| `components/builder/steps/ExperienceStep.tsx:511` | placeholder "e.g. Emaar Properties" | no | an example of what to type, about no one; changing it is the owner's call |
| `components/builder/steps/EducationStep.tsx:288` | placeholder "e.g. American University of Sharjah" | no | the same |
| `components/coverletter/CoverLetterPanel.tsx:231` | placeholder "e.g. Emirates NBD" | no | the same |
| `lib/describe/prompt.ts:47-50` | "Carrefour", "Lulu" in the AI's instructions | no | never shown to a visitor; an AI prompt |
| `lib/templates/harvard.tsx`, `lib/templates/index.tsx:460` | a template called "Harvard" | no | a template name; renaming it changes addresses and the site |
| `lib/ai/skillGuard.ts`, `lib/data/domainSkills.ts`, tips | SAP, Oracle, Power BI, Opera, Bayut and other products | no | tools a person lists as skills |
| code comments in the parser and elsewhere | real names in explanations | no | not shown to anyone |

## 2. The map

Each name was searched for (20 to 21 Dec 2026, one or two quoted web searches each, no
trade-licence register). "Clear" means the searches found no organisation of that name;
it does not prove none exists.

| Sector | Was | Now | What the search found |
|---|---|---|---|
| Banking | Emirates NBD | Tareef Bank | nothing |
| Banking | Mashreq Bank | Mishkat Bank | nothing. "Fanar Bank" was dropped: Fanar Advisors is a real UAE firm working with a bank |
| Automotive group | Al-Futtaim Group | Rimal Motors Group | no motor business; Rimal Engineering Products (building materials) is unrelated |
| Audit | KPMG Lower Gulf | Qaws Audit & Advisory | nothing |
| Ride-hailing | Careem | NasimRide | nothing. **"NoorRide" was dropped: Noor Ride is a real electric-cab app in Dubai** |
| Property | Aldar Properties | Zahra Bay Properties | nothing; "Al Zahra" is a common place name |
| Property | Emaar Properties | Ramla Developments | nothing; "Ramla" is a place name |
| Malls | Majid Al Futtaim | Qantara Malls | nothing. "Mirqab Malls" was dropped: Mirqab Mall is real, in Doha |
| Hotel | Address Downtown | Hotel Lazord Downtown | nothing. "Qamar" was dropped (the former Qamardeen Hotel, Downtown Dubai) |
| Resort | Atlantis The Palm | Mahara Bay Resort | nothing. "Coral Crescent" was dropped (Coral Hotels & Resorts is real) |
| Hotel group | Rotana Hotels | Safa Tree Hotels | nothing; unrelated "Safa" hotels exist abroad |
| Contracting | ALEC | Sanad Ridge Contracting | nothing |
| Civil engineering | Khansaheb | Hajar Peak Civil Engineering | nothing; "Al Hajar" contractors exist, Hajar being the mountain range |
| Engineering (Lahore) | Descon | Indus Ridge Engineering | nothing; other "Indus" firms exist |
| Payments | Network International | QafilaPay | nothing |
| IT services (India) | Infosys | Nilgiri Softworks | nothing |
| IT services (India) | Tata Consultancy Services | Shevaroy Systems | nothing. "Sahyadri Systems" was dropped (real Sahyadri software firms) |
| Telecom | e& (Etisalat) | Wameed Telecom | nothing. "Barq Telecom" was dropped (BARQ Systems is real) |
| Logistics (Urdu persona) | generic names | Dhow Line Logistics, Sandline Deliveries | nothing |
| University (Sharjah) | American University of Sharjah | Sidra Valley University | nothing in the UAE |
| University (Sharjah) | University of Sharjah | Ghaf Valley University | nothing; Ghaf Private School is a Dubai school, not a university |
| University (Al Ain) | United Arab Emirates University | Hafeet Technical University | nothing |
| Business school (London) | London Business School, INSEAD | Thames Bridge Business School | nothing; London Bridge Business School is a near name |
| University (Beirut) | American University of Beirut | Cedar Coast University | nothing |
| University (Lebanon) | Lebanese American University | Levant Coast University | nothing |
| University (Lahore) | University of the Punjab | Ravi Plains University | nothing |
| Engineering college (Chennai) | Anna University | Coromandel Coast Institute of Technology | nothing |

Roles, dates and figures are unchanged: they were already invented and plausible, and now
belong to made-up employers. `lib/data/sampleNames.ts` holds the map and a list of real
names; `sampleNames.test.ts` fails if a real one comes back, in Latin or Arabic script.

**Arabic and Urdu.** The Arabic persona's six employers and two universities and the Urdu
persona's two employers use the same map in their own script. Before, they named Deloitte,
Mashreq, TAQA, Al-Futtaim, UAEU and the University of Sharjah in Arabic.

**Labelling.** The site's sample card already carried "Sample CV · fictional person, company
and figures". The two galleries on www now carry one line under the pictures saying the
previews are samples and the people, employers, universities and figures are made up. The
preview pages themselves carry no label: they are screenshot sources, and a label inside
the page would be drawn into the CV.

## 3. Tips (`lib/data/tips.ts`, 36 tips)

A citation is now a name and an address, printed as a link.

**Kept, with a link (5):**

| Tip | Source | Change to the words |
|---|---|---|
| UAE mobile format | TDRA, "Porting Numbers" (names the six mobile prefixes) | now states the prefixes the page states; "recruiters dial WhatsApp, not landlines" cut |
| First read of a CV | Ladders, 2018 eye-tracking press release | "six seconds" corrected to the study's 7.4 seconds; "mirrored in 2024 LinkedIn UAE recruiter survey" cut |
| Start bullets with a verb | Harvard FAS Mignone Center, resume guide (live page; the 2023 PDF is gone) | "action verb, not passive wording", which is what the page says |
| Degree attestation | UAE Government portal u.ae, "Preparing to work" | "most government roles require it before shortlist" replaced by the portal's own point: some jobs need attested certificates for residency and employment procedures |
| Healthcare licence | Dubai Health Authority, Sheryan portal | "clears the first ATS gate" cut; says DHA registers and licenses in Dubai |

**Citation cut, claim softened to advice (20).** Sources with no page to open, or pages
that do not say what the tip said:

- "From our review of UAE … listings on Bayt / LinkedIn / Naukrigulf, 2024" (10 tips) and
  "From hands-on reviews of UAE operations CVs" (1): our own observation, with nothing
  published behind it.
- Bayt employer survey, recruiter panel and recruiter survey (3); Jobscan ATS benchmark;
  Workable parser benchmark; ILO hiring brief; LinkedIn talent insights; Naukrigulf search
  trends: none could be found as a page that states the claim.
- Harvard guide on "three to five bullets per role": the guide gives no number.

**Never had a citation, wording checked and softened where it stated a fact (11).** For example "get noticeably more interview
callbacks" (bilingual candidates) and "ATS systems sometimes penalise it" are gone.

What "softened" means: the tip is advice in our own voice. It no longer says what
recruiters or software do as a measured fact. `tips.test.ts` fails on a tip without a
source that carries a statistic, "callbacks", "penalise", "study" or "survey", on any
"our review", and on a citation that is not one of the five listed pages.

MOFA and DOH are not linked by name. The u.ae page states the attestation point more
plainly than MOFA's service page, which does not mention employment. DOH's plain statement
is in a 2017 manual; the tip now speaks of Dubai only.

## 4. Checks

- Grep and tests: no real organisation in the 14 previews or in any Arabic, Urdu or
  bilingual variant; 126 preview pages opened in a browser and their text checked.
- All 14 templates render: `smoke:pdf` (every template, three lengths), `smoke:arabic`
  (98 of 98), and the gallery captures.
- `tsc`, lint (11), `npm test` (6 suites), `next build`.
- Gallery before and after: `_cowork/fictional-samples-2026-12-21/` in the parent folder.

## 5. Deviations and open points

- **NoorRide is a real company's name.** It is on the live home page today, beside invented
  figures. Both branches use NasimRide. Whether the home page waits for 28 Dec with the
  rest is the owner's call.
- **Certificates keep their real names and issuers** (CFA, Google Ads, Meta Blueprint, AWS,
  CIPS, CPSM, Scrum Alliance, Cisco, AHLEI, Coursera, AICPA, the Federal Tax Authority). A
  made-up person holds them, but no figure is attached to the issuer.
- **Three placeholders still show a real name** ("e.g. Emaar Properties"). Not samples and
  not figures, so they are listed and left.
- **The emails end in `@email.ae`**, which may be a real domain. Not in the brief; left.
- **The names were searched, not cleared legally.** A trade-licence check was not done.
- `scripts/capture-previews.js` falls back to the system Chrome; the captured PNGs in
  `artifacts/template-previews/` are refreshed.
