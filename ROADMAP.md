# MakeMyCV Roadmap

Last updated: 2026-12-08
Source of truth for shipped features, active work, and backlog. Update on every completed task.

---

## 🔴 Must do next (blocking)

- [ ] Store migration: tell the user when a saved CV could not be migrated. `lib/store/migrate.ts` already
  versions the payload (`version: 3`, sequential v1→v2→v3, failures hand back the original) — the old
  "wipe on older storeVersion" idea is superseded by converting instead of wiping. What is still missing
  is (a) a visible notice when `outcome.status === "failed"` (today only a console.warn) with a
  "download backup / start over" choice, and (b) a fixture test that a v1 payload with every legacy
  field round-trips. (Audit 2026-10, U2.)
- [ ] After the 2026-10-24 CSP fix (WP-1): confirm from production that `/builder` sends GA4
  `collect` requests and that `cv_export` reaches GA4 Realtime; then check every `track()` name has a
  published GTM trigger + tag.

---

## 🟡 In active pipeline (agreed, not yet started)

- [ ] Weight tuning with real CVs — run 3–5 real CVs through the scoring engine and adjust weights if anything scores wrong. Characterization tests pin current behaviour, so changes are safe to make deliberately.
- [ ] Collect real social proof (stats, testimonials, hired-at logos) for the upload page hero + report page. Needs: real analytics for stats, a consent form for testimonials, verified hiring data for logos. GA4 now records `cv_export`, so the stats half is finally possible.

---

## 🟢 Next up

- [ ] Builder detail sweep (owner's request, 8 Dec 2026): go through every builder step, every template in preview, PDF and Word, and the Design panel with a set of realistic CVs, and list the small things a careful user would notice (a label that should be bold, a control that does nothing, two outputs that disagree). Findings go in one list with a picture each; fixes are batched. **First batch released 9 Dec 2026 (PR #69): the ten fix-first items, 20 of the 71 findings.** **Next three released 11 Dec 2026 (PR #71):** a hint for an end date before the start (part of F14), and two overlaps on the Review step (F12, F13). Second batch of ten live since 11 Dec (PR #72, main 7d4e201): F26 and F54 to F62 (fields that keep their place, one wording for examples, lists and marks). Third batch of six on `stagingmmc` since 11 Dec, not released: F16, F34, F37, F53, F63, F66 (a focused field clears the phone pill, no skills offered on no basis, the preview matches the PDF in three places). The other 32 findings, the rest of F14, F16, F55 and F62, and the questions for the owner are open. Tracker row 22 in the parent folder's `docs/growth-roadmap-2026-11/TRACKER.md`.
- [ ] Mobile builder polish pass
- [ ] DOCX support for the ATS Checker (still PDF-only — the builder exports DOCX, the checker cannot read it)
- [ ] Original / MakeMyCV template switcher inside the ATS Checker report page
- [ ] Author page + E-E-A-T improvements for Google Discover eligibility

---

## 🔵 Blocked on an account system

These cannot start until auth exists; auth itself is unscheduled.

- [ ] Account system (prerequisite for everything below)
- [ ] Saved CV system
- [ ] Server-side AI job-description optimization

---

## 📚 Long-term strategic backlog

- [x] 2026-10-24 — 11th and 12th CV templates: Gulf Standard (UAE format: labelled personal details, passport photo) and Banner (accent header band, photo, single column); 12 shipped
- [x] 2026-10-25 — 13th and 14th CV templates: Chronicle (single-column timeline: date gutter, accent rail, no photo dependency) and Harvard (zero-colour serif, education first, one-page graduate format); 14 shipped
- [ ] Arabic / RTL support for UAE-market CVs

---

## ⏸️ On hold — owner decision, do not start without asking

New features have been on hold since 5 Nov 2026, until the paid-test checkpoint; the owner lifts
the hold one item at a time. These three came out of a user's email of 26 Nov 2026 and were put on
hold on 28 Nov 2026 (see `DECISION_LOG.md`, 2026-11-28). Revisit if more users ask, or after the
paid-test checkpoint — and ask the owner first.

- [ ] **Custom or renamable sections** (backlog F1). Let a user replace a section heading with one
  that fits them (Volunteering, Awards, Publications …). Today an empty Projects section is already
  left off every template and the PDF; what is missing is a user-named section. Large: a new section
  type in the store, a builder step, all 14 live templates, every `CVDocument.tsx` layout and the
  Word export.
- [ ] **User section reordering** (backlog F2). Order is fixed per template; the only automatic change
  is skills-first for IT roles (`lib/data/sectionOrder.ts`). `settings.sectionOrder` is seeded in the
  store but nothing reads a user's choice and there is no control. Two-column templates cannot simply
  reorder. Large: every template in both render paths plus the Word export.
- [ ] **A hint line for the General / Technical switch** in the Skills step. The switch shipped
  5 Dec 2026 inside the panel that opens when a skill is tapped; nothing on the step says so. The
  owner chose not to add a hint. Add one only if users don't find the switch.

---

## ✅ Shipped

### 2026-12 — Detail sweep, first batch (tracker item 22; PR #69, released 9 Dec 2026)
- [x] 2026-12-09 — Builder: the name-like fields keep brackets, #, +, / and & as typed; the Word export has one name ("Word") and says it is a plain layout that does not follow the template; the full-page preview has its own header; the Review step names the empty detail instead of a missing section; the photo is one setting on two screens; the Design panel's controls are named for screen readers; one wording pass (one word per score, one name per step, "Continue →" on every step, Skills can be skipped).
- [x] 2026-12-09 — PDF: no stray hyphen on the Professional PDFs; a long name, email or link wraps inside the sidebar at full size on Executive, Onyx, Sandstone and Corporate; no page ends on a bare section heading or a bare bullet dot, on all 14 templates.

### 2026-12 — Highlights and bold labels (user feedback of 8 Dec 2026; PR #67, released 8 Dec 2026)
- [x] 2026-12-08 — The personal-details labels (Visa, Available, Driving licence, Nationality) print in bold on ATS Clean, preview and PDF, and in the Word export.
- [x] 2026-12-08 — A "Highlights" switch in the Design panel for ATS Clean and Classic: skills in boxes, labels and section headings in a colour the user picks. Off by default; the layout and the text do not change.
- [x] 2026-12-08 — The same direction across the other templates: bold personal-details labels on Harvard, Professional and Professional Photo; the Highlights switch on Banner, Chronicle, Gulf Standard, Professional and Professional Photo (skills in boxes) and on Modern (a colour the user picks, in place of its fixed emerald). Eight of 14 templates have the switch; five already had boxes and colour by design; Harvard stays plain.

### 2026-12 — Skills layout and Technical Skills (backlog F3, F4; PR #50, 5 Dec 2026)
- [x] 2026-12-05 — Skills print as separate items (no skill split across lines, a lighter separator) on Banner, Chronicle, Gulf Standard, Harvard, ATS Clean, Classic and Professional, preview and PDF.
- [x] 2026-12-05 — Technical skills under their own heading on every template (and in the Word export); a General / Technical switch for any skill in the Skills step.

### 2026-10 — Audit fixes (WP-1…WP-9, PR #22 from `stagingmmc`)
- [x] 2026-10-24 — Feedback loop: one-tap ratings + consented quotes, double opt-in email list (Supabase EU + Resend), Consent Mode v2 banner, tip/share/support events, UTM on shares. Needs env vars + GTM tags before it shows (see COWORK_CHANGELOG).
- [x] 2026-10-24 — Cover letter v1 at `/cover-letter`: written from a disclosed CV excerpt, `{{number}}` placeholders, copy / .docx, entry points on Review and under the JD Match score
- [x] 2026-10-24 — PDF export embeds Inter / Bricolage / Instrument Serif, carries title + author, no CSP violation
- [x] 2026-10-24 — Accessibility: Headline labelled, skip link, roving step beads, AA contrast for faint text and the wordmark, template cards un-nested; axe-core runs in `smoke:builder`
- [x] 2026-10-24 — Housekeeping: roadmap drift, Sentry webpack options, stray OG note
- [x] 2026-10-24 — GA4 collection hosts allowed in the CSP (no app event had reached GA4 since 2026-08-10); CSP violations reported to Sentry
- [x] 2026-10-24 — Builder: single click on Continue always works (no blur-time layout shift); last keystrokes flushed on step change; toasts replace instead of stack; `npm run smoke:builder`
- [x] 2026-10-24 — AI suggestions never invent figures: `{{number}}` placeholders the user must fill
- [x] 2026-10-24 — Parser reads the builder's own UAE-essentials line; values map to the select options; checker accepts DOCX; DOCX export prints the UAE line
- [x] 2026-10-24 — Review step warns only about required sections; checker timing copy matches reality
- [x] 2026-10-09 — `stagingmmc` → `main` merged and deployed (PR #21), including the Haiku 5.5 migration

### 2026-08 — Premium reskin & instrumentation
- [x] 2026-08-20 — Premium design reskin: Outfit UI face, 3D-glass pill CTAs, floating-paper cards, glass logo lockup, mono retired from labels. CV output deliberately untouched via `--cv-font-*` decoupling.
- [x] 2026-08-20 — All five font families self-hosted (`app/fonts/app.ts`) — removes the build-time gstatic dependency that broke a sibling-repo deploy.
- [x] 2026-08-18 — Score delta pill wired (before/after movement, not just a static number)
- [x] 2026-08-17 — GA4 / GTM analytics + `cv_export` north-star event
- [x] 2026-08-04 — Import parser: letter-spaced headings no longer break section detection
- [x] 2026-08-03 — Builder guidance pass: fresh-grad Experience help, Education "Skip for now", preview empty-state ghost, pristine score-chip coaching
- [x] 2026-08-02 — CI (GitHub Actions: typecheck, lint, test on every push)
- [x] 2026-08-02 — `npm test` runtime cut from ~1 hour to ~6 seconds (19 tsc runs collapsed into one)
- [x] 2026-08-02 — ESLint to green (1570 problems → 0 errors)
- [x] 2026-08-02 — Sentry error tracking, analytics and a health endpoint
- [x] 2026-08-02 — Closed two silent CV data-loss paths; CV backup and restore added
- [x] 2026-08-02 — Stopped retaining client IPs; closed the rate-limiter fail-open
- [x] 2026-08-02 — New twin-peaks brand mark; SEO entity deferred to www.makemycv.ae

### 2026-07 — Consistency, templates & density
- [x] 2026-07-12 — Chrome-less template preview route + capture pipeline for all 10 templates
- [x] 2026-07-12 — Global daily AI spend cap + bounded KV-outage fallbacks
- [x] 2026-07-12 — Characterization test suite for the unified scoring engine
- [x] 2026-07-07 — Site-wide UI consistency pass (design-system foundations, button size tiers, one modal grammar, unified top bars, touch floors, 31 verified low-severity fixes)
- [x] 2026-07-07 — Emerald everywhere: the checker migrated off blue to one brand accent
- [x] 2026-07-03/04 — Design & Font panel: page margins, font size, line height and section spacing wired across every template and the PDF
- [x] 2026-07-03 — Professional, Onyx & Sandstone templates + contrast-safe colour intelligence for any accent
- [x] 2026-07-02 — Domain personalization (infer role family → confirm → tailored AI, bullets, skills)

### 2026-06 — JD Match
- [x] 2026-06-15 — JD Match: heatmap, guided Coach, per-job tailored CV + non-destructive download, split-view one-click fixes
- [x] 2026-06-14 — Premium top-bar buttons + score dial; segmented-focus stepper; industry-standard form semantics
- [x] 2026-06-13 — Import fix: two-column PDFs no longer import languages & certifications as skills

### 2026-04 — ATS Checker v1
- [x] 2026-04-19 — ATS Checker v1 (upload, parse, report, KV storage, 24h TTL) + client-side PDF parsing
- [x] 2026-04-19 — Unified score engine (`computeScore`): same score in Checker and Builder for the same CV
- [x] 2026-04-19 — Upload and report page visual polish; design tokens in globals.css

### 🧹 Cleanup (all four items closed)
- [x] 2026-06 — Removed the `@deprecated calculateScore` / `computeCheckerScore` shims from `lib/scoreEngine.ts`
- [x] 2026-08-20 — Removed the `upgradeStored()` legacy-KV adapter from `lib/resumeChecker/storage.ts` (24h TTL rolled over months ago)
- [x] 2026-08-20 — Removed the legacy alias fields (`category`, `label` on `ScoreCategory`; `status`, `issueCount` on `ScoreReport`) and migrated the two remaining consumers to `.id` / `.issueCounts`
- [x] 2026-08-20 — Removed ~20 dead CSS tokens (sidebar set, legacy back-compat aliases, retired blue palette, `--font-brand`)

---

## 🗄️ Superseded — do not revive without re-reading the decision

- ~~Pro Gate + payment integration (Lemon Squeezy / Paddle)~~ — superseded by the 2026-05-31 pivot to **free + voluntary support (tip jar)**. UAE trade-licence risk; see `DECISION_LOG.md`. The Pro/coupon scaffolding stays in the code deliberately — do not delete it.
- ~~Job Description Matching (server-side, needs auth)~~ — shipped 2026-06 as **client-side JD Match**; only `{jobText}` reaches the server, so no auth was needed.
- ~~Resume Tailoring section~~ — shipped as part of JD Match (per-job tailored CV + download).
- ~~AI Bullet Improvement~~ — shipped (`/api/ai-improve`, 3 free uses, spend-capped).
- ~~5th CV template~~ — shipped and passed; there are 10.
- ~~Static template thumbnail generation~~ — shipped 2026-07-12 (`scripts/capture-previews.js`, 10 PNGs in `artifacts/template-previews/`).
- ~~Marketing-site `/resume-checker` SEO landing page~~ — tracked in the sibling `makemycv-site` repo, not here.

---

## 🏛️ Governance

**How we use this file:**

1. Every commit that ships a feature should move its item to `✅ Shipped` with the date.
2. Every new task gets added to the appropriate section (🔴/🟡/🟢/🔵/📚) with one line of context. Something the owner has decided not to build yet goes under ⏸️ On hold, with the date and the revisit rule, so no session starts it by accident.
3. When starting a new Claude Code session, reference this file: "Read ROADMAP.md first — then work on [task]."
4. Update `Last updated` on every meaningful change.
5. When a backlog item is overtaken by a decision or shipped in a different shape, move it to 🗄️ Superseded with the reason — don't silently delete it.
6. If an item stays in 🟡 (active pipeline) for more than 2 weeks, it either ships or moves back to 🟢/🔵 honestly.

**Principles:**

- Ship first, polish in public. Every day an item sits in "must do next" is a day of lost signal.
- No item in `✅ Shipped` without a commit/date. If you can't point to code, it didn't ship.
- The backlog is finite. If this file grows past 80 items, we have a focus problem, not a backlog problem.
- This file drifted four months once (2026-04 → 2026-08) and grew a backlog of things that were already built. Stale is worse than short.
