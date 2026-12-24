"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { stashCoverLetterSeed } from "../coverletter/CoverLetterPanel";
import { stashLinkedinMessageSeed } from "../linkedin/LinkedinMessagePanel";
import { bindCvStorage, useCvStore } from "../../lib/store/cvStore";
import { useJdMatch } from "../../hooks/useJdMatch";
import { inferRoleFamily } from "../../lib/data/roleFamily";
import { canTailorByDomain } from "../../lib/utils/entitlements";
import { useBulletRewrite } from "../../hooks/useBulletRewrite";
import { matchRequirementsToCv } from "../../lib/jdMatch/match";
import {
  applyPendingChanges,
  hasCertification,
  hasSkill,
  type PendingChange,
} from "../../lib/jdMatch/applyFix";
import { jdAddNeedsCredentialGuard } from "../../lib/jdMatch/credentialGuard";
import { isCvEmpty } from "../../lib/utils/cvContent";
import { createId } from "../../lib/utils/id";
import { Icon } from "../builder/Icon";
import { Logo } from "../Logo";
import { SegmentedViewToggle } from "../ui/SegmentedViewToggle";
import {
  JD_BAND_LABELS,
  JD_CATEGORY_LABELS,
  JD_MIN_TEXT,
  type JdCategory,
  type JdCategoryResult,
} from "../../lib/jdMatch/types";
import type { CvData, CvExperience } from "../../lib/types/cv";
import { buildHeatmap } from "../../lib/jdMatch/heatmap";
import { UAE_FIELD_LABELS, uaeFieldFor } from "../../lib/jdMatch/uaeFields";
import { buildTailoredCv } from "../../lib/jdMatch/tailorCv";
import { ACCEPT_COPY, acceptTarget, afterAccept, afterUndo, baseFor } from "../../lib/jdMatch/jobVersion";
import { downloadCV } from "../../hooks/useDownloadCV";
import { takeJdCarry } from "../../lib/jdMatch/carry";
import { buildChecks } from "../../lib/resumeChecker/checks";
import {
  declineTerm,
  declinedTerms,
  declinedTermsOnServer,
  isDeclined,
  offerable,
  restoreTerm,
  subscribeDeclined,
} from "../../lib/jdMatch/declined";
import { JdLanding } from "./JdLanding";
import BuildCheckPair from "../ui/BuildCheckPair";
import { resultAsText } from "../../lib/jdMatch/resultText";
import { exportToDocx } from "../../lib/utils/docxExport";
import { recordCvExport, recordCvExportStarted } from "../../lib/exportRecord";
import type { ExportAsk, ExportSentence } from "../../lib/exportAsks";
import {
  getFirstIncompleteSection,
  getMissingItems,
  getUnfilledBlanks,
} from "../../lib/validation/cvRequirements";
import { ExportGateDialog } from "../builder/ExportGateDialog";
import { DownloadSupportCard } from "../builder/DownloadSupportCard";
import { canAskAfterExport } from "../feedback/RatingStrip";
import { JdCvPreview, type JdChange } from "./JdCvPreview";
import { JdHeatmap } from "./JdHeatmap";
import { JdCoach } from "./JdCoach";
import { JdTailor } from "./JdTailor";
import { PassInterestPrompt } from "./PassInterestPrompt";
import { ApplicationPack, type PackMissingTerm, type PackPhase } from "./ApplicationPack";
import { APPLICATION_PACK_ON } from "../../lib/config/applicationPack";
import { KARAK_CREDITS_ON } from "../../lib/config/karakCredits";
import { noteScores } from "../../lib/dashboard/client";
import { CreditsPill } from "../credits/CreditsPill";
import { TailorPriceLine } from "../credits/TailorPriceLine";
import { DashboardLink } from "../nav/DashboardLink";
import { UnlessMember } from "../nav/UnlessMember";
import { FeedbackCard } from "../feedback/FeedbackCard";
import { ProCard } from "../pro/ProCard";
import { ProNavLink } from "../pro/ProNavLink";
import { useTailorPlan } from "../../hooks/useTailorPlan";
import { buildTailorRequest, excerptIsTailorable, TAILOR_LIMITS } from "../../lib/tailor/payload";
import {
  isCompoundTerm,
  keptCount,
  missingTermCategory,
  packChanges,
  planToPackItems,
  type PackItem,
} from "../../lib/tailor/staged";
import { track } from "../../lib/analytics";
import {
  trackFix,
  trackFixBatch,
  trackJdMatchCompleted,
  type FixType,
} from "../../lib/analyticsEvents";
import { SavedApplications, type ApplicationExportState } from "./SavedApplications";
import { useSavedApplications } from "../../hooks/useSavedApplications";
import {
  DEFAULT_APPLICATION_TITLE,
  createApplication,
  hasPhoto,
  withCurrentPhoto,
  type SavedApplication,
} from "../../lib/applications";
import { PackPriceQuestion, PackPriceThanks } from "./PackPricePrompt";
import { AccountEntry } from "../account/AccountEntry";
import { useAccount } from "../../hooks/useAccount";
import { PRO_ACCOUNTS_ON } from "../../lib/config/proAccounts";
import { ACCOUNT_LIMITS, mergeApplications } from "../../lib/account/shared";
import {
  removeFromAccount,
  renameInAccount,
  sendToAccount,
  syncDeviceApplications,
} from "../../lib/account/store";
import { usePackPrice } from "../../hooks/usePackPrice";
import { ProcessSteps } from "../ui/ProcessSteps";

/** A staged change as one of the fixed fix kinds (lib/analyticsEvents.ts). */
const fixTypeOf = (change: PendingChange): FixType => {
  switch (change.kind) {
    case "skill":
    case "cert":
      return "keyword_gap";
    case "bullet":
      return "weak_bullet";
    case "summary":
      return "weak_summary";
    default:
      return "other";
  }
};

// isCvEmpty (lib/utils/cvContent.ts): a visitor who landed on /jd-match before
// building or importing has nothing to match a job against, so we guide them
// to the builder instead of letting them "match" an empty CV.

const BAND_COLOR: Record<string, string> = {
  strong: "var(--ff-accent)",
  good: "var(--ff-accent)",
  partial: "var(--ff-warn)",
  low: "var(--ff-red)",
};

// Which fix affordance each JD category gets on its MISSING chips: all non-cert
// buckets add as a skill; certifications add as a certification; hard skills and
// domain keywords (better evidenced in experience) ALSO offer a truthful weave.
const ADD_SKILL_CATEGORIES: JdCategory[] = ["hardSkills", "tools", "softSkills", "keywords"];
const WEAVE_CATEGORIES: JdCategory[] = ["hardSkills", "keywords"];
const canAddSkill = (c: JdCategory) => ADD_SKILL_CATEGORIES.includes(c);
const canAddCert = (c: JdCategory) => c === "certifications";
const canWeave = (c: JdCategory) => WEAVE_CATEGORIES.includes(c);

// The application pack (NEXT_PUBLIC_APPLICATION_PACK, off by default). `idle`
// is the only state the flag-off page is ever in, so nothing below changes it.
type PackState = {
  phase: PackPhase;
  /** The plan's changes, each one staged in pendingChanges until skipped. */
  items: PackItem[];
  /** What the ad asks for that the CV does not show. Listed, never applied. */
  missing: string[];
  /** How many pack changes the last "Accept all" saved. */
  accepted: number;
  /** The saved application that accept created (lib/applications.ts). */
  applicationId: string | null;
  /** The browser refused to store it; the pack card says so. */
  saveFailed: boolean;
  /** Only read for "nothing to change": whether anything was taken for it. */
  charged: boolean;
};
const PACK_IDLE: PackState = {
  phase: "idle",
  items: [],
  missing: [],
  accepted: 0,
  applicationId: null,
  saveFailed: false,
  charged: false,
};

/** Which buttons started the last download: the post-download card goes under them. */
type DownloadOrigin = "tailor" | "pack" | "application";

/**
 * Where "Accept all" writes on this page, and every sentence that says so
 * (lib/jdMatch/jobVersion.ts). With Karak Credits off it is the builder's
 * CV, as before; with them on it is a version for this job, and the
 * builder's CV is never written from here.
 */
const ACCEPT_TARGET = acceptTarget(KARAK_CREDITS_ON);
const COPY = ACCEPT_COPY[ACCEPT_TARGET];

/** The two control names inside those sentences, in bold, as the introduction has always drawn them. */
const emphasise = (text: string) =>
  text.split(/(Undo|Download for this job)/).map((part, i) =>
    part === "Undo" || part === "Download for this job" ? (
      <strong key={i} style={{ color: "var(--ff-ink-2)" }}>{part}</strong>
    ) : (
      part
    ),
  );

/** What a staged change is, in a few words, for the "Accept all" tooltip. */
const describePending = (c: PendingChange): string =>
  c.kind === "bullet"
    ? "Rewrite a bullet"
    : c.kind === "cert"
      ? `Add certification “${c.term}”`
      : c.kind === "summary"
        ? "Re-word the summary"
        : c.kind === "skillOrder"
          ? "Re-order the skills"
          : `Add skill “${c.term}”`;

/** The exact text a staged change puts on the CV, to tint in the preview ("" = nothing to tint). */
const highlightOf = (c: PendingChange): string =>
  c.kind === "bullet" || c.kind === "summary" ? c.text : c.kind === "skillOrder" ? "" : c.term;

/**
 * JD Match — split view . Left: paste a JD, see the score + matched/missing
 * keywords, and apply one-click fixes. Right: the user's live full-A4 CV.
 *
 * Fixes are STAGED, not saved instantly: "Add" and "Weave" push a pending
 * change that is replayed onto the CV preview (highlighted) and reflected in the
 * score, but the store is only mutated on "Accept all" — so the user can review
 * with the eye toggle and "Discard all" to revert. Privacy is unchanged: the CV
 * never leaves the browser; only JD text and a single bullet+keyword+role are
 * ever sent.
 */
export const JdMatchPanel = () => {
  const router = useRouter();
  const cv = useCvStore((s) => s.data);
  const cvEmpty = useMemo(() => isCvEmpty(cv), [cv]);
  const hydrated = useCvStore((s) => s.hydrated);
  const isPro = useCvStore((s) => s.isPro);
  const setData = useCvStore((s) => s.setData);
  const { run, requirements, isLoading, error, clear } = useJdMatch();
  const [jobText, setJobText] = useState("");
  // The exact JD text we analysed, snapshotted at analyse time, so the heatmap
  // highlights against the analysed text even if the user edits the box after.
  const [analyzedText, setAnalyzedText] = useState("");
  const [weave, setWeave] = useState<{ category: JdCategory; term: string } | null>(null);
  // The bullet weaver scrolls into view when opened (Coach / heatmap / chip).
  const weaverRef = useRef<HTMLDivElement | null>(null);
  // Per-job tailoring: focus the skills section on this job for the downloaded
  // copy (master CV untouched). keptSkills = irrelevant skills the user restored.
  const [focusSkills, setFocusSkills] = useState(false);
  const [keptSkills, setKeptSkills] = useState<Set<string>>(new Set());
  const [tailorDownloading, setTailorDownloading] = useState(false);
  const [tailorError, setTailorError] = useState<string | null>(null);
  // Brief "downloaded ✓" confirmation after a successful tailored export.
  const [tailorDone, setTailorDone] = useState(false);
  const tailorRef = useRef<HTMLDivElement | null>(null);
  // One-shot "scroll to this section once it has rendered" (robust on mobile
  // where the work column mounts only after the view switch).
  const [scrollIntent, setScrollIntent] = useState<null | "weaver" | "tailor">(null);
  // Staged fixes (committed only on Accept all). The working CV = base + these.
  const [pendingChanges, setPendingChanges] = useState<PendingChange[]>([]);
  const [showChanges, setShowChanges] = useState(true);
  // Most recent staged change — drives the confirmation note + the CV flash.
  const [lastChange, setLastChange] = useState<JdChange | null>(null);
  // Brief "saved to your CV" notice after Accept all.
  const [savedCount, setSavedCount] = useState<number | null>(null);
  // What "Accept all" replaced, for an exact Undo, with the CV score either
  // side of it. Memory only; gone when the notice goes.
  const [accepted, setAccepted] = useState<{
    before: CvData;
    /** This job's version before that Accept (null: there was none), and the application it saved, for an exact Undo. */
    jobBefore: CvData | null;
    applicationId: string | null;
    scoreBefore: number;
    scoreAfter: number;
  } | null>(null);
  // This job's version of the CV (Karak Credits on): what Accept all keeps
  // instead of writing the builder's CV. Memory only; the kept copy is the
  // saved application. Always null with the switch off.
  const [jobCv, setJobCv] = useState<CvData | null>(null);
  const [resultCopied, setResultCopied] = useState(false);
  // Split on desktop; a toggle swaps work / CV below. Starts false so SSR and
  // the first client render agree (no hydration mismatch), then upgrades.
  const [isDesktop, setIsDesktop] = useState(false);
  const [mobileView, setMobileView] = useState<"work" | "cv">("work");
  const [backPrompt, setBackPrompt] = useState(false);
  // A licence / certification waiting for "I hold it" before it is staged.
  const [pendingCredential, setPendingCredential] = useState<{
    category: JdCategory;
    term: string;
  } | null>(null);

  // Application pack: the plan as reviewable items, and where the last
  // download was started (so the post-download card appears next to it).
  const tailorPlan = useTailorPlan();
  const [pack, setPack] = useState<PackState>(PACK_IDLE);
  const [downloadOrigin, setDownloadOrigin] = useState<DownloadOrigin>("tailor");
  // Saved applications (device-local; nothing is read with the pack off) and
  // the pack price question (asks only with its own flag on as well).
  const applications = useSavedApplications(APPLICATION_PACK_ON);
  // Pro accounts (NEXT_PUBLIC_PRO_ACCOUNTS, off by default). A signed-in
  // person's list is the account's, plus anything still waiting in this
  // browser to be sent. Signed out, it is the browser's list, as before.
  const account = useAccount();
  const signedIn = PRO_ACCOUNTS_ON && account.status === "in";
  const applicationList = useMemo(
    () => (signedIn ? mergeApplications(account.applications, applications.list) : applications.list),
    [signedIn, account.applications, applications.list],
  );
  const packPrice = usePackPrice();
  // Bumped whenever the pack is left, so a plan that arrives for an ad the
  // user has already moved on from is dropped instead of staged.
  const packRun = useRef(0);
  // Karak Credits (held, off): the match score when tailoring began, for the dashboard.
  const packScoreBefore = useRef<number | null>(null);

  // Standalone page: hydrate the store ourselves (idempotent). See Phase A.
  useEffect(() => {
    bindCvStorage();
    // 3B: a job ad pasted on a checker report arrives in the box. Nothing is
    // analysed until the person presses the button.
    const carried = takeJdCarry();
    if (carried) setJobText(carried);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Scroll to a section once it has actually rendered. Re-runs as the relevant
  // state settles; clears the intent only once the target node exists, so the
  // scroll never fires against an unmounted ref (e.g. mobile view switch).
  useEffect(() => {
    if (!scrollIntent) return;
    const node = scrollIntent === "weaver" ? weaverRef.current : tailorRef.current;
    if (node) {
      node.scrollIntoView({ behavior: "smooth", block: "center" });
      setScrollIntent(null);
    }
  }, [scrollIntent, weave, focusSkills, mobileView]);

  // Working CV = base store CV + staged changes (pure replay). The preview and
  // the score both reflect this so fixes are visible before they are saved.
  const workingCv = useMemo(
    () => applyPendingChanges(baseFor(ACCEPT_TARGET, cv, jobCv), pendingChanges),
    [cv, jobCv, pendingChanges],
  );

  // Exact texts to tint in the CV preview — each staged skill/cert term and
  // each rewritten bullet. Empty when changes are hidden.
  const highlights = useMemo(
    () =>
      showChanges ? pendingChanges.map(highlightOf).filter(Boolean) : [],
    [showChanges, pendingChanges],
  );

  const result = useMemo(
    () => (requirements ? matchRequirementsToCv(requirements, workingCv) : null),
    [requirements, workingCv],
  );
  // Terms the person has said are not true of them (lib/jdMatch/declined.ts).
  // They stay listed as missing, and nothing offers to add them again.
  const declined = useSyncExternalStore(subscribeDeclined, declinedTerms, declinedTermsOnServer);

  /**
   * Remember the job being targeted so the rest of the builder can rank
   * against it — the Skills step uses it to promote what THIS posting asks
   * for above what is merely common in the domain.
   *
   * An effect rather than a call inside onAnalyze because run() is async:
   * requirements only exist once the server has extracted them. Updating an
   * external store from an effect is the sanctioned use of one.
   */
  const setJdTarget = useCvStore((s) => s.setJdTarget);
  useEffect(() => {
    if (requirements) setJdTarget(requirements);
  }, [requirements, setJdTarget]);

  // jd_match_completed: once per analysis, when the first score for it
  // exists. The band only ("low" … "strong"), never the number, and nothing
  // of the ad or the CV. `result` also changes as fixes are staged; the ref
  // keeps those from counting as new analyses.
  const reportedRequirements = useRef<typeof requirements>(null);
  useEffect(() => {
    if (!requirements || !result || reportedRequirements.current === requirements) return;
    reportedRequirements.current = requirements;
    trackJdMatchCompleted(result.terms.length > 0 ? "scored" : "no_requirements", result.band);
  }, [requirements, result]);

  // Heatmap of the analysed JD (terms located in the text). Recomputes with the
  // result, so spans flip green as fixes stage.
  const heatmap = useMemo(
    () => (result && analyzedText ? buildHeatmap(analyzedText, result.terms) : null),
    [result, analyzedText],
  );

  // Categories shown as chips BELOW the heatmap = only the terms NOT already
  // highlighted in the JD text (so every term appears exactly once).
  const unlocatedCategories = useMemo(() => {
    if (!result) return [];
    const located = heatmap?.located ?? new Set<string>();
    return result.categories
      .map((cat) => ({
        ...cat,
        matched: cat.matched.filter((t) => !located.has(t)),
        missing: cat.missing.filter((t) => !located.has(t)),
      }))
      .filter((c) => c.matched.length + c.missing.length > 0);
  }, [result, heatmap]);

  // The CV the eye-toggle is showing: staged (working) or the base "before".
  const sourceCv = showChanges ? workingCv : cv;

  // Per-job tailored copy (skills focused on the JD), built from whatever the
  // eye-toggle currently shows; the master CV in the store is untouched.
  const reqTerms = useMemo(() => result?.terms.map((t) => t.term) ?? [], [result]);
  const tailored = useMemo(
    () => (result ? buildTailoredCv(sourceCv, reqTerms, keptSkills) : null),
    [result, sourceCv, reqTerms, keptSkills],
  );

  // What the right-hand preview shows — and EXACTLY what a download exports, so
  // the file always matches what the user sees.
  const previewCv = focusSkills && tailored ? tailored.tailoredCv : sourceCv;

  // Only roles with a non-empty bullet are weave targets — we never rewrite an
  // empty bullet (that would be fabricating). Read from the working CV so a
  // weave operates on already-staged text.
  const weavableRoles = useMemo(
    () => workingCv.experience.filter((r) => r.bullets.some((b) => b.trim())),
    [workingCv],
  );

  const hasPending = pendingChanges.length > 0;
  // A human summary of what's staged, so "Accept all (N)" is never opaque —
  // e.g. after "Clear" removes the per-chip context (review finding).
  const pendingSummary = pendingChanges.map(describePending).join("  ·  ");
  const tooShort = jobText.trim().length < JD_MIN_TEXT;
  const disabled = tooShort || isLoading || !hydrated;
  const fixable = isPro && hydrated;
  const hasGaps = result ? result.matchedCount < result.totalRequirements : false;
  const showWork = isDesktop || mobileView === "work";
  const showPreview = isDesktop || mobileView === "cv";

  // ── Application pack ─────────────────────────────────────────────────────
  // Leave the pack: its staged changes were written for the ad that was
  // analysed, so they go with it. Other staged fixes stay, as they always did.
  const resetPack = () => {
    packRun.current += 1;
    if (pack.phase === "idle" && !tailorPlan.error) return;
    const ids = new Set(pack.items.map((i) => i.id));
    if (ids.size > 0) setPendingChanges((prev) => prev.filter((c) => !ids.has(c.id)));
    tailorPlan.clear();
    setPack(PACK_IDLE);
  };

  // What the ad asks for when the route had nothing to say about it: JD
  // Match's own gaps, as they stand now.
  const jdGaps = () =>
    offerable((result?.terms ?? []).filter((t) => !t.matched), declined)
      .map((t) => t.term)
      .slice(0, TAILOR_LIMITS.missing);

  const startPack = async () => {
    if (tailorPlan.isLoading || !analyzedText) return;
    packPrice.carryOn(); // the thanks after the price question has been read
    track("pack_started");
    // The plan is written from the CV as it stands on screen, staged fixes
    // included, so every "before" is what the user is looking at.
    const base = workingCv;
    const request = buildTailorRequest(base, analyzedText);
    const nothing = (missing: string[], charged = false) => {
      track("pack_nothing_to_change");
      setPack({ ...PACK_IDLE, phase: "nothing", missing, charged });
    };
    if (!excerptIsTailorable(request.cv)) {
      // No summary, no bullet and fewer than two skills: nothing to re-word.
      nothing(jdGaps());
      return;
    }
    const runId = (packRun.current += 1);
    packScoreBefore.current = result?.score ?? null;
    const outcome = await tailorPlan.run(request);
    if (runId !== packRun.current) return; // the user moved on while it ran
    if (!outcome) return; // the hook holds the error; the card shows it
    if (outcome.kind === "nothing") {
      nothing(jdGaps());
      return;
    }
    const items = planToPackItems(outcome.plan, base, createId);
    if (items.length === 0) {
      nothing(outcome.plan.missing.length > 0 ? outcome.plan.missing : jdGaps(), outcome.charged);
      return;
    }
    setSavedCount(null);
    setShowChanges(true); // a plan nobody can see is not reviewable
    setPendingChanges((prev) => [...prev, ...packChanges(items)]);
    setPack({ ...PACK_IDLE, phase: "plan", items, missing: outcome.plan.missing });
    track("pack_plan_shown", { changes: items.length });
    // One more plan shown in this browser (lib/packPrice.ts). The price
    // question, when its flag is on, is asked from the second pack onwards.
    packPrice.notePlanShown();
  };

  const keepPackItem = (item: PackItem) => {
    setSavedCount(null);
    setPendingChanges((prev) => (prev.some((c) => c.id === item.id) ? prev : [...prev, item.change]));
  };
  const skipPackItem = (item: PackItem) => {
    trackFix("fix_skipped", fixTypeOf(item.change), "jd_match");
    setPendingChanges((prev) => prev.filter((c) => c.id !== item.id));
  };

  // Called by everything that saves the staged list. Counts what the user
  // kept of the plan and moves the card on to "Your application pack".
  // Keeps the CV on screen as a saved application: the copy for this job.
  // Returns its id, or null when neither this browser nor the account took it.
  const keepApplication = (changes: number, scoreBefore: number | null): { id: string; saved: boolean } => {
    const application = createApplication({
      id: createId(),
      now: new Date(),
      title: result?.jobTitle,
      jobText: analyzedText,
      changes,
      cv: workingCv,
    });
    const savedHere = applications.save(application);
    if (signedIn) {
      if (savedHere) void syncDeviceApplications();
      else void sendToAccount(application);
      // Karak Credits: two numbers for the dashboard's card. Never the ad or
      // the CV. It waits for the account to hold the application.
      if (KARAK_CREDITS_ON) void noteScores(application.id, scoreBefore, result?.score ?? null);
    }
    const saved = savedHere || signedIn;
    if (saved) track("application_saved");
    return { id: application.id, saved };
  };

  // The one place this page writes the builder's CV. With Karak Credits on
  // `writesMain` is false for every accept and every undo, so it never runs.
  const writeMain = (next: { main: CvData; writesMain: boolean }) => {
    if (!next.writesMain) return;
    setData(next.main);
  };

  const notePackAccepted = (): string | null => {
    if (pack.phase !== "plan") return null;
    const kept = keptCount(pack.items, pendingChanges);
    if (kept === 0) {
      setPack(PACK_IDLE);
      return null;
    }
    track("pack_accepted", { changes: kept });
    // The CV being saved right now is the one sent for this job: keep a copy
    // with the ad (the photo is left out; see lib/applications.ts). Signed
    // in, the account is where it is kept.
    const { id, saved } = keepApplication(kept, packScoreBefore.current);
    setPack({
      ...PACK_IDLE,
      phase: "done",
      missing: pack.missing,
      accepted: kept,
      applicationId: saved ? id : null,
      saveFailed: !saved,
    });
    return saved ? id : null;
  };

  const onAnalyze = () => {
    if (disabled) return;
    setWeave(null);
    setLastChange(null);
    setSavedCount(null);
    setMobileView("work");
    setFocusSkills(false);
    setKeptSkills(new Set());
    setTailorError(null);
    resetPack();
    // Another analysis is another job: its version starts from the builder's CV.
    setJobCv(null);
    setAccepted(null);
    setAnalyzedText(jobText.trim());
    run(jobText.trim());

    // Conservative domain handoff (Phase 3): if the user hasn't set/confirmed a
    // domain yet, infer it from the JD and pre-select — only on a high-confidence
    // match (a mixed JD ties → low confidence → we skip). Never overrides a
    // manual pick; the builder's DomainChip lets them change it either way.
    if (canTailorByDomain()) {
      const settings = useCvStore.getState().data.settings;
      if (settings.domainSource !== "user" && !settings.domain) {
        const { family, confidence } = inferRoleFamily(jobText);
        if (confidence === "high") {
          useCvStore
            .getState()
            .updateSection("settings", {
              ...settings,
              domain: family,
              domainSource: "inferred",
            });
        }
      }
    }
  };

  const stageAdd = (category: JdCategory, term: string) => {
    const isCert = category === "certifications";
    trackFix("fix_started", "keyword_gap", "jd_match");
    setSavedCount(null);
    setShowChanges(true); // a just-applied fix should always be visible
    setPendingChanges((prev) => [
      ...prev,
      isCert
        ? { id: createId(), kind: "cert", term }
        : { id: createId(), kind: "skill", term },
    ]);
    setLastChange({
      kind: isCert ? "cert" : "skill",
      text: term,
      label: isCert
        ? `Staged: added “${term}” to your Certifications`
        : `Staged: added “${term}” to your Skills`,
    });
  };

  // Every "Add" in this panel (missing chips, the coach, the heatmap) arrives
  // here, so this is the one place the licence guard has to stand. A licence
  // or certification is staged only after an explicit "I hold it" — the same
  // rule, and the same words, as the Skills step (audit 2026-11 A2).
  const handleAdd = (category: JdCategory, term: string) => {
    if (jdAddNeedsCredentialGuard(category, term)) {
      setPendingCredential({ category, term });
      return;
    }
    stageAdd(category, term);
  };

  // The pack's "the ad also asks for these" list. A tick is the page's own
  // Add (licence guard included); clearing it takes the staged add back.
  const togglePackMissing = (m: PackMissingTerm, next: boolean) => {
    if (next) {
      handleAdd(m.category, m.term);
      return;
    }
    setLastChange(null);
    setPendingChanges((prev) =>
      prev.filter((c) => !((c.kind === "skill" || c.kind === "cert") && c.term === m.term)),
    );
  };

  // Open the bullet weaver AND bring it into view — the guided flow should never
  // leave the next action off-screen (founder feedback: no auto-scroll today).
  const openWeave = (category: JdCategory, term: string) => {
    trackFix("fix_started", "weak_bullet", "jd_match");
    setWeave({ category, term });
    setMobileView("work");
    setScrollIntent("weaver");
  };

  // Keep a hidden (irrelevant) skill on the tailored copy. Re-tailoring clears
  // any stale "downloaded ✓" confirmation.
  const keepSkill = (name: string) => {
    setTailorDone(false);
    setKeptSkills((prev) => new Set(prev).add(name));
  };
  const toggleFocus = (next: boolean) => {
    setTailorDone(false);
    setFocusSkills(next);
  };

  // Download the per-job copy (focused when the toggle is on) — NEVER mutates the
  // store, so the master CV keeps every skill. Pure data → exporter, like the
  // builder's own fallback export.
  //
  // The same three things the builder's download does (product audit 2026-11,
  // E5 — this button used to do none of them): it counts as an export
  // (lib/exportRecord.ts), it stops at the completeness gate first, and it
  // shows the post-download card afterwards.
  const [exportGateKind, setExportGateKind] = useState<"pdf" | "docx" | null>(null);
  // The saved application the last download was for (null = the CV in the
  // preview). Its snapshot goes through the same gate, record and file name.
  const [exportApplication, setExportApplication] = useState<SavedApplication | null>(null);
  // A snapshot has no photo of its own: it is exported with the current one.
  const cvToExport = (application: SavedApplication | null): CvData =>
    application ? withCurrentPhoto(application.cv, cv) : previewCv; // export exactly what the preview shows
  const [supportCard, setSupportCard] = useState<{
    ask: ExportAsk;
    sentence: ExportSentence;
  } | null>(null);
  // Where "Go back and fix" (or the back button) lands in the builder.
  const [leaveHref, setLeaveHref] = useState("/builder");

  const runTailoredDownload = async (kind: "pdf" | "docx", application: SavedApplication | null = null) => {
    const data = cvToExport(application);
    const templateId = data.settings.templateId ?? "classic";
    setTailorError(null);
    setTailorDone(false);
    setTailorDownloading(true);
    setSupportCard(null);
    recordCvExportStarted(kind, templateId);
    try {
      if (kind === "docx") await exportToDocx(data);
      else await downloadCV(data, "pro", templateId);
      setTailorDone(true);
      if (application) track("application_download", { format: kind });
      setSupportCard(recordCvExport(kind, templateId, canAskAfterExport, data.personal.email));
    } catch {
      setTailorError("Download failed — please try again.");
    } finally {
      setTailorDownloading(false);
    }
  };

  const downloadTailored = async (
    kind: "pdf" | "docx",
    origin: DownloadOrigin = "tailor",
    application: SavedApplication | null = null,
  ) => {
    setDownloadOrigin(origin);
    setExportApplication(application);
    const data = cvToExport(application);
    // This file is about to go to an employer: missing required content and
    // unfilled blanks ("__", "[your industry]") are named before it exists,
    // exactly as in the builder. Never a hard block — "Export anyway" stays.
    if (getMissingItems(data).length > 0 || getUnfilledBlanks(data).length > 0) {
      setExportGateKind(kind);
      return;
    }
    await runTailoredDownload(kind, application);
  };

  // "Your applications": a saved CV goes out through the same function as
  // every other download on this page. There is no second path.
  const downloadApplication = (application: SavedApplication, kind: "pdf" | "docx") =>
    downloadTailored(kind, "application", application);

  // A record can be in the browser, in the account, or (for a moment) both.
  const renameApplication = (id: string, title: string) => {
    applications.rename(id, title);
    if (signedIn) renameInAccount(id, title);
  };

  const deleteApplication = (id: string) => {
    const here = applications.remove(id);
    const there = signedIn && removeFromAccount(id);
    if (here || there) track("application_deleted");
  };

  // Jump to the download panel and turn focus on (Coach hand-off / done-state).
  const goToDownload = () => {
    setFocusSkills(true);
    setMobileView("work");
    setScrollIntent("tailor");
  };

  const handleApplyWeave = (
    experienceId: string,
    bulletIndex: number,
    text: string,
  ) => {
    const change: PendingChange = {
      id: createId(),
      kind: "bullet",
      experienceId,
      bulletIndex,
      text,
    };
    const role = workingCv.experience.find((e) => e.id === experienceId);
    const term = weave?.term;
    // Does the woven wording surface the keyword literally? (The matcher is
    // literal/alias-based; a paraphrase reads well but won't flip the chip.)
    const nextWorking = applyPendingChanges(cv, [...pendingChanges, change]);
    const stillMissing =
      !!term &&
      !!requirements &&
      matchRequirementsToCv(requirements, nextWorking).categories.some((c) =>
        c.missing.includes(term),
      );
    setSavedCount(null);
    setShowChanges(true); // a just-applied fix should always be visible
    setPendingChanges((prev) => [...prev, change]);
    setLastChange({
      kind: "bullet",
      text,
      label: `Staged: rewrote a bullet in “${role?.role?.trim() || "your experience"}”`,
      warning: stillMissing
        ? `Heads up — “${term}” reads as a close paraphrase here, not the exact keyword, so its chip stays a gap. Weave it again and pick the variant that uses “${term}” word-for-word if you want it to count toward the match.`
        : undefined,
    });
    setWeave(null);
  };

  // Accept, for the button and for the leave dialog. Where it is written is
  // decided by lib/jdMatch/jobVersion.ts:
  //   switch off  the builder's CV, with the CV score either side (3B);
  //   switch on   a version for this job: kept on this page and as a saved
  //               application with the match score either side. The
  //               builder's CV is not written.
  const commitAccepted = (n: number) => {
    const next = afterAccept(ACCEPT_TARGET, { main: cv, job: jobCv }, workingCv);
    if (next.writesMain) {
      notePackAccepted();
      // 3B: the CV as it was, kept in memory so Undo can put it back exactly,
      // and the CV score before and after, counted, never promised.
      const signals = useCvStore.getState().parseSignals;
      setAccepted({
        before: cv,
        jobBefore: null,
        applicationId: null,
        scoreBefore: buildChecks(cv, { mode: "builder", parseSignals: signals }).total,
        scoreAfter: buildChecks(workingCv, { mode: "builder", parseSignals: signals }).total,
      });
    } else {
      // The match score for this job before these changes and with them.
      const base = baseFor(ACCEPT_TARGET, cv, jobCv);
      const matchBefore = requirements ? matchRequirementsToCv(requirements, base).score : 0;
      const fromPack = pack.phase === "plan" && keptCount(pack.items, pendingChanges) > 0;
      const applicationId = fromPack ? notePackAccepted() : keepApplication(n, matchBefore).id;
      setAccepted({ before: cv, jobBefore: jobCv, applicationId, scoreBefore: matchBefore, scoreAfter: result?.score ?? matchBefore });
      setJobCv(next.job);
    }
    writeMain(next); // commit → autosaves → the builder/PDF reflect it (never with a job version)
  };

  // Undo the last Accept, exactly. Switch off: the builder's CV as it was.
  // Switch on: this job's version as it was (none, or the one before), and
  // the application that Accept saved is removed. The builder's CV was not
  // written and is not written now.
  const undoAccepted = () => {
    if (!accepted) return;
    const back = afterUndo(ACCEPT_TARGET, { main: accepted.before, job: accepted.jobBefore });
    if (!back.writesMain) {
      setJobCv(back.job);
      if (accepted.applicationId) {
        applications.remove(accepted.applicationId);
        if (signedIn) removeFromAccount(accepted.applicationId);
        if (pack.phase === "done" && pack.applicationId === accepted.applicationId) setPack(PACK_IDLE);
      }
    }
    writeMain(back);
    setAccepted(null);
    setSavedCount(null);
  };

  const acceptAll = () => {
    if (!hasPending) return;
    const n = pendingChanges.length;
    trackFixBatch("fix_accepted", "jd_match", pendingChanges.map(fixTypeOf));
    commitAccepted(n);
    setPendingChanges([]);
    setLastChange(null);
    setWeave(null);
    setSavedCount(n);
  };

  const discardAll = () => {
    trackFixBatch("fix_skipped", "jd_match", pendingChanges.map(fixTypeOf));
    if (pack.phase === "plan") {
      packRun.current += 1;
      tailorPlan.clear();
      setPack(PACK_IDLE);
    }
    setPendingChanges([]);
    setLastChange(null);
    setWeave(null);
    setSavedCount(null);
  };

  const leaveTo = (href: string) => {
    setLeaveHref(href);
    if (hasPending) setBackPrompt(true);
    else router.push(href);
  };
  const goBack = () => leaveTo("/builder");

  // Post-download card. Same component and the same row rule as the builder;
  // the "next step" row offers the letter and the message, since this IS the
  // job match. It renders under whichever buttons produced the file.
  // The job the last download was for: the saved application's own ad when
  // the file came from "Your applications", this page's analysis otherwise.
  const exportedFor =
    downloadOrigin === "application" && exportApplication
      ? {
          jobTitle:
            exportApplication.title === DEFAULT_APPLICATION_TITLE ? undefined : exportApplication.title,
          jobText: exportApplication.jobText,
        }
      : { jobTitle: result?.jobTitle ?? undefined, jobText: analyzedText };
  const supportCardNode = supportCard && (
    <div
      style={{
        marginTop: 12,
        borderRadius: 12,
        overflow: "hidden",
        border: "1px solid var(--ff-accent-ring)",
      }}
    >
      <DownloadSupportCard
        open
        ask={supportCard.ask}
        sentence={supportCard.sentence}
        onDismiss={() => setSupportCard(null)}
        nextLabel="Next for this job:"
        shareTailor={false}
        nextLinks={[
          {
            id: "post_export_cover_letter",
            href: "/cover-letter",
            label: "Write the cover letter",
            onClick: () => stashCoverLetterSeed(exportedFor),
          },
          {
            id: "post_export_linkedin_message",
            href: "/linkedin-message",
            label: "Message the recruiter",
            onClick: () => stashLinkedinMessageSeed({ jobText: exportedFor.jobText }),
          },
        ]}
      />
    </div>
  );

  // The pack's list of what the ad also asks for, with where each term stands.
  const packMissing: PackMissingTerm[] = offerable(pack.missing, declined).map((term) => {
    const category = missingTermCategory(term, result?.terms ?? []);
    const staged = pendingChanges.some(
      (c) => (c.kind === "skill" || c.kind === "cert") && c.term === term,
    );
    const onCv = category === "certifications" ? hasCertification(cv, term) : hasSkill(cv, term);
    return {
      term,
      category,
      status: uaeFieldFor(term)
        ? "field"
        : staged
          ? "staged"
          : onCv
            ? "onCv"
            : isCompoundTerm(term)
              ? "choice"
              : "open",
    };
  });
  const packKeptIds = new Set(pendingChanges.map((c) => c.id));

  // The application this pack was saved as, while it is still in the list.
  const packApplication = pack.applicationId
    ? applicationList.find((a) => a.id === pack.applicationId) ?? null
    : null;
  // A download from "Your applications" reports under its own row, not as the
  // preview's download in the pack card or the "Download for this job" block.
  const fromApplication = downloadOrigin === "application";
  const applicationExport: ApplicationExportState =
    fromApplication && exportApplication
      ? tailorDownloading
        ? { id: exportApplication.id, status: "busy" }
        : tailorError
          ? { id: exportApplication.id, status: "error", message: tailorError }
          : tailorDone
            ? { id: exportApplication.id, status: "done" }
            : null
      : null;

  // Sign in / sign out, at the foot of the list. Not drawn until the server
  // has said whether this browser is signed in, so the list never shows an
  // empty box in its place.
  const accountEntry =
    PRO_ACCOUNTS_ON && (account.status === "in" || account.status === "out") ? (
      <AccountEntry deviceCount={applications.list.length} totalCount={applicationList.length} />
    ) : null;

  // "Your applications": the CV sent to each job. Not rendered at all with
  // the pack switched off, and nothing while the list is empty (unless
  // accounts are on: then the way in to an account stands in its place).
  const applicationsSection = APPLICATION_PACK_ON && hydrated && (
    <SavedApplications
      applications={applicationList}
      photoNote={hasPhoto(cv)}
      busy={tailorDownloading}
      exportState={applicationExport}
      onDownload={downloadApplication}
      onRename={renameApplication}
      onDelete={deleteApplication}
      afterDownload={fromApplication ? supportCardNode : null}
      where={signedIn ? "account" : "device"}
      limit={signedIn ? ACCOUNT_LIMITS.applications : undefined}
      account={accountEntry}
      showWhenEmpty={signedIn}
    />
  );

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        width: "100%",
      }}
    >
      {/* Top bar — brand + prominent Back (left), change controls (right) */}
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          flexWrap: "wrap",
          rowGap: 8,
          padding: "10px 20px",
          flexShrink: 0,
          background: "var(--ff-card)",
          borderBottom: "1px solid var(--ff-line)",
        }}
      >
        <div className="jd-brand" style={{ display: "flex", alignItems: "center" }}>
          <Logo variant="horizontal" height={32} href={null} />
          <button
            type="button"
            onClick={goBack}
            className="cv-btn-secondary"
            style={{ height: "var(--topbar-control-h)", whiteSpace: "nowrap" }}
          >
            <Icon name="chevron-left" size={14} />
            Back to the builder
          </button>
          <ProNavLink compact newTab />
        </div>
        {/* Before the CV is read the controls hold their place unseen, so the
            page under the bar does not drop when they arrive. */}
        {isPro && !(hydrated && cvEmpty) && (savedCount !== null ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              fontWeight: 600,
              color: "var(--ff-accent-dark)",
            }}
          >
            <Icon name="check" size={14} />
            {savedCount} change{savedCount > 1 ? "s" : ""} {COPY.chip}
          </span>
        ) : (
          <ChangeControls
            ready={hydrated}
            count={pendingChanges.length}
            summary={pendingSummary}
            showChanges={showChanges}
            onToggle={() => setShowChanges((v) => !v)}
            onAccept={acceptAll}
            onDiscard={discardAll}
          />
        ))}
        {/* Karak Credits (held, off): the signed-in balance. Nothing is drawn for a visitor. */}
        {KARAK_CREDITS_ON && (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <UnlessMember>
              <DashboardLink />
            </UnlessMember>
            <CreditsPill />
          </span>
        )}
      </header>

      {hydrated && cvEmpty ? (
        // With accounts on, a person on a new device has no CV here yet but
        // may have applications in their account: the list and the way in
        // sit under the guide.
        <JdLanding jobText={jobText} onJobText={setJobText} below={PRO_ACCOUNTS_ON ? applicationsSection : null} />
      ) : (
      <>
      {!isDesktop && (
        <SegmentedViewToggle
          className="inline-flex lg:hidden"
          ariaLabel="Switch between fixing gaps and your CV"
          options={[
            { value: "work", label: "Fix gaps", icon: "sparkle" },
            { value: "cv", label: "Your CV", icon: "eye" },
          ]}
          value={mobileView}
          onChange={setMobileView}
        />
      )}

      <div
        className="jd-shell"
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          gap: 24,
          width: "100%",
          maxWidth: 1760,
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        {/* LEFT — gap-closing work */}
        {showWork && (
          <div
            className="jd-work"
            // Its width is in globals.css (.jd-work): the server cannot know the
            // screen, and set from isDesktop the column jumped on load. The
            // positioned box keeps the hidden labels inside this scroller.
            style={{ minWidth: 0, overflowY: "auto", overflowX: "hidden", position: "relative" }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 20,
                maxWidth: 600,
                margin: "0 auto",
              }}
            >
              <div>
                <h1
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: 26,
                    fontWeight: 700,
                    color: "var(--ff-ink)",
                    letterSpacing: "-0.01em",
                    marginBottom: 6,
                  }}
                >
                  Match your CV to a job
                </h1>
                <p style={{ fontSize: 14, color: "var(--ff-muted)", lineHeight: 1.55 }}>
                  {/* People now arrive here from the download card for the
                      pack, so the page says first what they came for. */}
                  {APPLICATION_PACK_ON && (
                    <>
                      <strong style={{ color: "var(--ff-ink-2)" }}>Applying for a job?</strong> Paste the ad
                      below. After the match, <strong style={{ color: "var(--ff-ink-2)" }}>Tailor my CV</strong>{" "}
                      prepares the whole application: your CV for this job, then the cover letter and the
                      recruiter message.{" "}
                    </>
                  )}
                  Paste a job description and we&apos;ll find the gaps between it
                  and your CV. Apply one-click fixes and watch them appear on your
                  live CV on the right — they&apos;re <strong style={{ color: "var(--ff-ink-2)" }}>staged for review</strong>,
                  so nothing is saved until you <strong style={{ color: "var(--ff-ink-2)" }}>Accept all</strong>,{" "}
                  <span data-accept-intro>{emphasise(COPY.intro)}</span>{" "}
                  <span data-accept-download>{emphasise(COPY.download)}</span>{" "}
                  If the ad asks for something that is not true for you, press <strong style={{ color: "var(--ff-ink-2)" }}>Not mine</strong>:
                  it will not be offered again.
                  When the AI rewords a bullet to fit the job it won&apos;t invent
                  experience — if your wording can&apos;t honestly back the keyword,
                  it declines. Your CV stays in your browser; only the job text is
                  sent, and we never keep it.
                  {/* With the pack on, that sentence has one exception, and it
                      is said here, where the promise is made, as well as above
                      the button that makes it. */}
                  {APPLICATION_PACK_ON && (
                    <>
                      {" "}
                      The one exception is <strong style={{ color: "var(--ff-ink-2)" }}>Tailor my CV</strong>,
                      which tells you what it sends before you press it.
                    </>
                  )}
                  {/* Karak Credits (held, off): once tailoring has a price,
                      the introduction says it, and what stays free. */}
                  {KARAK_CREDITS_ON && <TailorPriceLine />}
                </p>
              </div>

              {/* Paste box */}
              <div>
                <textarea
                  className="cv-input"
                  value={jobText}
                  onChange={(e) => setJobText(e.target.value)}
                  placeholder="Paste the full job description here…"
                  aria-label="Job description"
                  rows={7}
                  style={{
                    width: "100%",
                    resize: "vertical",
                    minHeight: 130,
                    fontFamily: "var(--font-body)",
                    fontSize: 14,
                    lineHeight: 1.5,
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginTop: 10,
                    gap: 12,
                  }}
                >
                  <span style={{ fontSize: 12, color: "var(--ff-muted)", fontFamily: "var(--font-mono)" }}>
                    {jobText.trim().length} chars
                    {tooShort && jobText.length > 0 ? " · paste a bit more" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={onAnalyze}
                    disabled={disabled}
                    className="cv-btn-primary"
                  >
                    {isLoading ? (
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          border: "2px solid rgba(255,255,255,0.45)",
                          borderTopColor: "#fff",
                          borderRadius: "50%",
                          display: "inline-block",
                          animation: "spin 0.8s linear infinite",
                        }}
                      />
                    ) : (
                      <Icon name="sparkle" size={14} />
                    )}
                    {isLoading ? "Reading the job…" : "Find my gaps"}
                  </button>
                </div>
                {!hydrated && (
                  <p style={{ marginTop: 8, fontSize: 12, color: "var(--ff-muted)" }}>
                    Loading your saved CV…
                  </p>
                )}
                {/* MakeMyCV Pro, one line: what is free here and what Pro is.
                    Under the box, so the box stays where it was on a phone;
                    in a new tab, so staged changes are not lost. */}
                {APPLICATION_PACK_ON && (
                  <div style={{ marginTop: 12, color: "var(--ff-ink-2)" }}>
                    <ProCard id="jd_match_intro" variant="row" newTab />
                  </div>
                )}
              </div>

              {/* Error */}
              {error && (
                <div
                  style={{
                    padding: "12px 14px",
                    borderRadius: 10,
                    background: "#FBEFED",
                    border: "1px solid #F2D2CE",
                  }}
                >
                  <p style={{ fontSize: 13, color: "var(--ff-red)", fontWeight: 500 }}>
                    {error.message}
                  </p>
                  {error.code === "RATE_LIMITED" && error.supportUrl ? (
                    <a
                      href={error.supportUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "var(--ff-accent-dark)",
                        textDecoration: "underline",
                        textUnderlineOffset: 2,
                      }}
                    >
                      Support MakeMyCV
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={onAnalyze}
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: "var(--ff-ink)",
                        background: "none",
                        border: "none",
                        padding: 0,
                        cursor: "pointer",
                        textDecoration: "underline",
                        textUnderlineOffset: 2,
                      }}
                    >
                      Try again
                    </button>
                  )}
                </div>
              )}

              {/* Analysing — surface progress in the results area, not just the
                  button, so the user knows work is happening here. */}
              {isLoading && (
                <div
                  style={{
                    padding: 18,
                    borderRadius: 16,
                    background: "var(--ff-card)",
                    boxShadow: "var(--shadow-float)",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: 15,
                      fontWeight: 700,
                      color: "var(--ff-ink)",
                      marginBottom: 12,
                    }}
                  >
                    Matching the job to your CV
                  </div>
                  <ProcessSteps
                    steps={[
                      "Reading the job",
                      "Pulling out the requirements",
                      "Matching against your CV",
                    ]}
                  />
                  <p
                    style={{
                      fontSize: 12,
                      color: "var(--ff-muted)",
                      lineHeight: 1.5,
                      margin: "16px 0 0",
                      paddingTop: 12,
                      borderTop: "1px solid var(--ff-line)",
                    }}
                  >
                    Only the job text is sent for this — your CV stays in your browser.
                  </p>
                </div>
              )}

              {/* Result */}
              {result && (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  {/* Score header (recomputes live as fixes are staged) */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 18,
                      padding: 18,
                      background: "var(--ff-card)",
                      boxShadow: "var(--shadow-float)",
                      borderRadius: 16,
                    }}
                  >
                    <div
                      title="A private tailoring checklist — recruiters never see this score."
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                        border: `3px solid ${BAND_COLOR[result.band]}`,
                        fontFamily: "var(--font-display)",
                        fontWeight: 700,
                        fontSize: 24,
                        color: "var(--ff-ink)",
                        transition: "border-color 300ms",
                      }}
                    >
                      {result.score}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontFamily: "var(--font-display)",
                          fontSize: 18,
                          fontWeight: 600,
                          color: BAND_COLOR[result.band],
                        }}
                      >
                        {JD_BAND_LABELS[result.band]}
                      </div>
                      <div style={{ fontSize: 13, color: "var(--ff-muted)", marginTop: 2 }}>
                        You already cover {result.matchedCount} of {result.totalRequirements} — let&apos;s tailor the rest
                        {result.jobTitle ? ` · ${result.jobTitle}` : ""}
                      </div>
                      {/* The builder's CV score and this one measure different
                          things; a CV can be "Strong" there and low here. */}
                      <div style={{ fontSize: 12, color: "var(--ff-muted)", marginTop: 4 }}>
                        This compares your CV with this one job ad. It is separate from your CV score in the builder.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetPack();
                        clear();
                      }}
                      style={{
                        alignSelf: "flex-start",
                        background: "none",
                        border: "none",
                        color: "var(--ff-muted)",
                        fontSize: 12,
                        cursor: "pointer",
                        textDecoration: "underline",
                        // Padded hit area — the bare text link was ~15px tall
                        // (audit UI-5 touch-target floor); the negative margin
                        // keeps the layout footprint identical. marginLeft sits
                        // after the shorthand so the auto right-alignment wins.
                        padding: "13px 8px",
                        margin: "-13px -8px",
                        marginLeft: "auto",
                      }}
                    >
                      Clear
                    </button>
                  </div>

                  {/* Eye toggle is hiding staged changes — the preview shows
                      the "before" CV while the score/chips reflect the staged
                      plan; say so to avoid the two panels looking inconsistent. */}
                  {!showChanges && hasPending && (
                    <p
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 12,
                        color: "var(--ff-muted)",
                        lineHeight: 1.5,
                        margin: 0,
                      }}
                    >
                      <Icon name="eye" size={12} />
                      Preview is showing your CV{" "}
                      <strong style={{ color: "var(--ff-ink-2)" }}>before</strong> these
                      fixes — your score already counts the staged changes. Use
                      “Show changes” to see them applied.
                    </p>
                  )}

                  {/* Application pack (flag off = not rendered at all). Near
                      the top of the results: it is the one action that works
                      on the whole CV, and its review is the next thing to
                      read once a plan is staged. */}
                  {APPLICATION_PACK_ON && fixable && (
                    <ApplicationPack
                      phase={pack.phase}
                      loading={tailorPlan.isLoading}
                      error={tailorPlan.error}
                      onStart={startPack}
                      items={pack.items}
                      keptIds={packKeptIds}
                      onKeep={keepPackItem}
                      onSkip={skipPackItem}
                      pendingCount={pendingChanges.length}
                      onAcceptAll={acceptAll}
                      onDiscardAll={discardAll}
                      missing={packMissing}
                      charged={pack.charged}
                      onToggleMissing={togglePackMissing}
                      acceptedCount={pack.accepted}
                      onDownload={() => downloadTailored("pdf", "pack")}
                      downloading={tailorDownloading}
                      downloadDone={tailorDone && !fromApplication}
                      downloadError={fromApplication ? null : tailorError}
                      onCoverLetter={() =>
                        stashCoverLetterSeed({ jobTitle: result.jobTitle ?? undefined, jobText: analyzedText })
                      }
                      onRecruiterMessage={() => stashLinkedinMessageSeed({ jobText: analyzedText })}
                      afterDownload={downloadOrigin === "pack" ? supportCardNode : null}
                      saved={packApplication ? { title: packApplication.title } : null}
                      savedIn={signedIn ? "account" : "device"}
                      saveFailed={pack.saveFailed}
                      onSeeApplications={() =>
                        track("cta_click", { cta_id: "pack_applications", cta_location: "pack_card" })
                      }
                      onRenameSaved={(title) => {
                        if (packApplication) renameApplication(packApplication.id, title);
                      }}
                      priceQuestion={
                        packPrice.stage === "ask" ? <PackPriceQuestion onChoice={packPrice.choose} /> : null
                      }
                      notice={packPrice.stage === "thanks" ? <PackPriceThanks /> : null}
                    />
                  )}

                  {/* Friendly in-flow discovery (CLAUDE.md): the cover letter
                      and the LinkedIn message are offered as a peer would,
                      once there is a role to write for. The role title +
                      pasted ad travel in sessionStorage; the CV never does. */}
                  <p style={{ fontSize: 13, color: "var(--ff-muted)", margin: 0, lineHeight: 1.5 }}>
                    Did you know? You can also get a short cover letter, or a LinkedIn message to the recruiter, written for
                    this role from your CV.{" "}
                    <Link
                      href="/cover-letter"
                      onClick={() => stashCoverLetterSeed({ jobTitle: result.jobTitle ?? undefined, jobText: analyzedText })}
                      style={{ color: "var(--ff-accent-dark)", fontWeight: 600 }}
                    >
                      Write the letter →
                    </Link>{" "}
                    <Link
                      href="/linkedin-message"
                      onClick={() => stashLinkedinMessageSeed({ jobText: analyzedText })}
                      style={{ color: "var(--ff-accent-dark)", fontWeight: 600 }}
                    >
                      Write the message →
                    </Link>
                  </p>

                  {/* Guided coach — the next highest-impact fix, front and centre */}
                  {hydrated && isPro && result.totalRequirements > 0 && (
                    <JdCoach
                      key={analyzedText}
                      terms={result.terms}
                      fixable={fixable}
                      weaveDisabled={weavableRoles.length === 0}
                      onAdd={handleAdd}
                      onWeave={openWeave}
                      doneCta={
                        <button
                          type="button"
                          className="cv-btn-primary cv-btn--sm"
                          onClick={goToDownload}
                        >
                          <Icon name="download" size={13} />
                          Download your tailored CV
                        </button>
                      }
                    />
                  )}

                  {/* JD heatmap — read the job with your matches highlighted */}
                  {heatmap && heatmap.located.size > 0 && (
                    <JdHeatmap
                      segments={heatmap.segments}
                      fixable={fixable}
                      weaveDisabled={weavableRoles.length === 0}
                      onAdd={handleAdd}
                      onWeave={openWeave}
                    />
                  )}

                  {hydrated && !isPro && hasGaps && <ProLockBanner />}

                  {/* Most recent staged fix (or the saved confirmation) */}
                  {savedCount !== null ? (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "12px 14px",
                        borderRadius: 10,
                        background: "var(--ff-accent-soft)",
                        border: "1px solid var(--ff-accent-ring)",
                      }}
                    >
                      <Icon name="check" size={14} color="var(--ff-accent-dark)" />
                      <p data-testid="jd-saved-note" style={{ flex: 1, fontSize: 13, color: "var(--ff-accent-dark)", fontWeight: 600, margin: 0 }}>
                        <span data-accept-saved>{COPY.saved}</span>
                        {accepted && (
                          <span style={{ display: "block", fontWeight: 500, color: "var(--ff-ink-2)", marginTop: 2 }}>
                            {ACCEPT_TARGET === "job"
                              ? accepted.scoreAfter === accepted.scoreBefore
                                ? `Its match with this job is still ${accepted.scoreAfter}.`
                                : `Its match with this job went from ${accepted.scoreBefore} to ${accepted.scoreAfter}.`
                              : accepted.scoreAfter === accepted.scoreBefore
                                ? `Your CV score is still ${accepted.scoreAfter}.`
                                : `Your CV score went from ${accepted.scoreBefore} to ${accepted.scoreAfter}.`}{" "}
                            {COPY.undo}
                          </span>
                        )}
                      </p>
                      {accepted && (
                        <button
                          type="button"
                          data-testid="jd-undo-accept"
                          className="ff-hit-target-v"
                          onClick={undoAccepted}
                          style={miniBtn}
                        >
                          Undo
                        </button>
                      )}
                    </div>
                  ) : (
                    lastChange && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: 10,
                          padding: "12px 14px",
                          borderRadius: 10,
                          background: "var(--ff-accent-soft)",
                          border: "1px solid var(--ff-accent-ring)",
                        }}
                      >
                        <span style={{ color: "var(--ff-accent-dark)", marginTop: 1, flexShrink: 0 }}>
                          <Icon name="check" size={14} />
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 13, color: "var(--ff-accent-dark)", fontWeight: 600, margin: 0 }}>
                            {lastChange.label}
                          </p>
                          {lastChange.warning && (
                            <p style={{ fontSize: 12, color: "var(--ff-muted)", lineHeight: 1.5, margin: "5px 0 0" }}>
                              {lastChange.warning}
                            </p>
                          )}
                        </div>
                        {!isDesktop && (
                          <button
                            type="button"
                            onClick={() => setMobileView("cv")}
                            style={{
                              flexShrink: 0,
                              background: "none",
                              border: "none",
                              color: "var(--ff-accent-dark)",
                              fontSize: 12,
                              fontWeight: 600,
                              cursor: "pointer",
                              textDecoration: "underline",
                              whiteSpace: "nowrap",
                              // Padded hit area — the bare text link was ~15px
                              // tall (audit UI-5 touch-target floor); negative
                              // margin keeps the layout footprint identical.
                              padding: "13px 8px",
                              margin: "-13px -8px",
                            }}
                          >
                            View in CV →
                          </button>
                        )}
                      </div>
                    )
                  )}

                  {/* Remaining terms not found verbatim in the JD text, as chips.
                      (Located terms live in the heatmap above — no duplication.) */}
                  {unlocatedCategories.length > 0 && (
                    <>
                      {heatmap && heatmap.located.size > 0 && (
                        <p
                          style={{
                            fontFamily: "var(--font-body)",
                            fontSize: 10,
                            letterSpacing: "0.08em",
                            textTransform: "uppercase",
                            color: "var(--ff-muted)",
                            margin: "2px 0 -4px",
                          }}
                        >
                          Also detected (not worded the same in the JD)
                        </p>
                      )}
                      {unlocatedCategories.map((cat) => (
                        <CategoryBlock
                          key={cat.category}
                          cat={cat}
                          fixable={fixable}
                          weaveDisabled={weavableRoles.length === 0}
                          activeWeaveTerm={weave?.term ?? null}
                          onAdd={handleAdd}
                          onWeave={openWeave}
                        />
                      ))}
                    </>
                  )}

                  {/* Inline bullet weaver (truthful AI rewrite of one bullet) */}
                  {weave && fixable && weavableRoles.length > 0 && (
                    <div ref={weaverRef}>
                      <BulletWeaver
                        key={weave.term}
                        term={weave.term}
                        roles={weavableRoles}
                        onApply={handleApplyWeave}
                        onClose={() => setWeave(null)}
                      />
                    </div>
                  )}

                  {/* Tailor & download — focus the skills on this job, master kept */}
                  {hydrated && isPro && tailored && (
                    <div ref={tailorRef}>
                      <JdTailor
                        focused={focusSkills}
                        onToggleFocus={toggleFocus}
                        totalSkills={sourceCv.skills.length}
                        hiddenSkills={tailored.hiddenSkills}
                        onKeep={keepSkill}
                        onDownloadPdf={() => downloadTailored("pdf")}
                        onDownloadDocx={() => downloadTailored("docx")}
                        downloading={tailorDownloading}
                        done={tailorDone && !fromApplication}
                        error={fromApplication ? null : tailorError}
                      />
                      {/* Post-download card, in-flow under the buttons that
                          produced the file (supportCardNode, above). */}
                      {downloadOrigin === "tailor" && supportCardNode}
                    </div>
                  )}

                  {/* Last in the column, after every free action: a labelled
                      question about an idea that is not on sale. Renders
                      nothing unless NEXT_PUBLIC_PASS_INTEREST is "1", and
                      never beside the application pack: it asks whether a
                      saved CV per job would be used and says it is "not
                      built yet", which stopped being true the day the pack
                      started saving applications (2026-12-06). */}
                  {!APPLICATION_PACK_ON && <PassInterestPrompt />}

                  {/* 6C: every tool ends with a copy of its result and the
                      same two next steps. */}
                  <div data-testid="jd-result-end" style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 4 }}>
                    <button
                      type="button"
                      className="cv-btn-secondary"
                      style={{ alignSelf: "flex-start", width: "auto" }}
                      data-testid="jd-copy-result"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(resultAsText(result));
                          setResultCopied(true);
                          track("cta_click", { cta_id: "jd_match_copy_result", cta_location: "tool_end" });
                          window.setTimeout(() => setResultCopied(false), 2000);
                        } catch {
                          /* the clipboard is not available: nothing to say that the button does not */
                        }
                      }}
                    >
                      {resultCopied ? "Copied ✓" : "Copy result"}
                    </button>
                    <BuildCheckPair tool="jd_match" hasCv note="Done here? Open your CV in the builder, or run the full ATS check on it." />
                    {APPLICATION_PACK_ON && <ProCard id="jd_match_result" newTab />}
                    {!tailorError && !tailorPlan.error && <FeedbackCard surface="jd_match_result" />}
                  </div>
                </div>
              )}

              {/* Saved applications, outside the result block, so someone
                  coming back sees the list before running a match. */}
              {applicationsSection}
            </div>
          </div>
        )}

        {/* RIGHT — the live CV, stretched to fill, updating as fixes stage */}
        {showPreview && (
          <div
            className="jd-preview"
            style={
              isDesktop
                ? { flex: "1 1 0", minWidth: 0, minHeight: 0, display: "flex" }
                : { flex: 1, minWidth: 0, minHeight: 0, width: "100%", display: "flex" }
            }
          >
            <JdCvPreview
              data={previewCv}
              highlights={highlights}
              lastChange={showChanges ? lastChange : null}
              autoFocusOnMount={!isDesktop}
            />
          </div>
        )}
      </div>
      </>
      )}

      {backPrompt && (
        <BackConfirmDialog
          count={pendingChanges.length}
          onCancel={() => setBackPrompt(false)}
          onDiscard={() => {
            setPendingChanges([]);
            router.push(leaveHref);
          }}
          onAccept={() => {
            commitAccepted(pendingChanges.length);
            setPendingChanges([]);
            router.push(leaveHref);
          }}
        />
      )}

      <ExportGateDialog
        open={exportGateKind !== null}
        missing={exportGateKind ? getMissingItems(cvToExport(exportApplication)) : []}
        blanks={exportGateKind ? getUnfilledBlanks(cvToExport(exportApplication)) : []}
        onClose={() => setExportGateKind(null)}
        onGoFix={() => {
          setExportGateKind(null);
          // Missing required content first; with none, the first line that
          // still has a blank. Staged job-match changes get the usual
          // keep / discard question before the page changes.
          const gated = cvToExport(exportApplication);
          const target =
            getFirstIncompleteSection(gated) ??
            getUnfilledBlanks(gated)[0]?.sectionId ??
            null;
          leaveTo(target ? `/builder?step=${target}` : "/builder");
        }}
        onExportAnyway={async () => {
          const kind = exportGateKind;
          setExportGateKind(null);
          if (kind) await runTailoredDownload(kind, exportApplication);
        }}
      />

      {pendingCredential && (
        <CredentialConfirmDialog
          term={pendingCredential.term}
          onCancel={() => setPendingCredential(null)}
          onConfirm={() => {
            stageAdd(pendingCredential.category, pendingCredential.term);
            setPendingCredential(null);
          }}
        />
      )}
    </div>
  );
};

/* ─── Header change controls: eye-toggle + Accept all + Discard all ────────
   Every control in the top-bar row shares --topbar-control-h and the 10px
   rect radius family (like the builder's .cv-top-btn row), so the bar reads
   as one aligned system rather than mixed heights and pill/rect shapes. */
const ghostPill: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  height: "var(--topbar-control-h)",
  padding: "0 14px",
  borderRadius: 10,
  border: "1px solid var(--ff-line)",
  background: "var(--ff-paper)",
  color: "var(--ff-ink)",
  fontFamily: "var(--font-body)",
  fontSize: 14,
  fontWeight: 500,
  whiteSpace: "nowrap",
};

const ChangeControls = ({
  ready,
  count,
  summary,
  showChanges,
  onToggle,
  onAccept,
  onDiscard,
}: {
  ready: boolean;
  count: number;
  summary: string;
  showChanges: boolean;
  onToggle: () => void;
  onAccept: () => void;
  onDiscard: () => void;
}) => {
  const has = count > 0;
  // Only the unclassed ghostPill needs manual dimming — the classed buttons
  // get theirs from the shared :disabled rules. 0.55 = --disabled-opacity,
  // so all three controls fade to the same depth.
  const dim = (on: boolean): React.CSSProperties => ({
    opacity: on ? 1 : 0.55,
    cursor: on ? "pointer" : "not-allowed",
  });
  return (
    <div
      className="jd-changes"
      style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap", visibility: ready ? undefined : "hidden" }}
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={!has}
        title="Show or hide your staged changes in the preview"
        style={{ ...ghostPill, ...dim(has) }}
      >
        <Icon name="eye" size={14} />
        {showChanges ? "Hide changes" : "Show changes"}
      </button>
      <button
        type="button"
        onClick={onAccept}
        disabled={!has}
        title={has ? `${COPY.tooltip} — ${summary}` : undefined}
        className="cv-btn-primary"
        style={{ height: "var(--topbar-control-h)", padding: "0 14px" }}
      >
        <Icon name="check" size={14} />
        Accept all{has ? ` (${count})` : ""}
      </button>
      <button
        type="button"
        onClick={onDiscard}
        disabled={!has}
        className="cv-btn-secondary"
        style={{ height: "var(--topbar-control-h)", padding: "0 14px" }}
      >
        <Icon name="trash" size={14} />
        Discard all
      </button>
    </div>
  );
};

/* ─── Modal keyboard contract, shared by this panel's dialogs ──────────────
   Focus moves into the dialog, Escape cancels, Tab is trapped inside (mirrors
   ExportGateDialog) so focus can't reach the still-mounted background
   controls — honours aria-modal — and focus returns to the opener on close. */
const useModalKeys = (
  ref: React.RefObject<HTMLDivElement | null>,
  onCancel: () => void,
) => {
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
        return;
      }
      if (e.key === "Tab" && ref.current) {
        const focusables = ref.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === ref.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [ref, onCancel]);
};

/* ─── Licence guard (a credential waits for "I hold it") ──────────────────
   Same words as the Skills step's guard: one rule, one sentence, wherever a
   licence is about to be put on the CV. */
const CredentialConfirmDialog = ({
  term,
  onCancel,
  onConfirm,
}: {
  term: string;
  onCancel: () => void;
  onConfirm: () => void;
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useModalKeys(ref, onCancel);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "var(--surface-overlay)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
      onClick={onCancel}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={`Do you hold ${term}?`}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--ff-card)",
          borderRadius: "var(--radius-2xl)",
          border: "1px solid var(--ff-line)",
          boxShadow: "0 18px 48px rgba(11,15,12,0.22)",
          padding: 24,
          maxWidth: 440,
          width: "100%",
          outline: "none",
        }}
      >
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700, color: "var(--ff-ink)", margin: 0 }}>
          {term}
        </h2>
        <p style={{ fontSize: 13.5, color: "var(--ff-muted)", lineHeight: 1.55, margin: "8px 0 20px" }}>
          This is a licence or certification. Only add it if you hold it, or it
          is genuinely in process — employers verify these.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button type="button" onClick={onCancel} className="cv-btn-secondary cv-btn--sm">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="cv-btn-primary cv-btn--sm">
            <Icon name="check" size={13} />
            I hold it
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── Warn-before-leave dialog (staged changes not yet saved) ───────────── */
const BackConfirmDialog = ({
  count,
  onCancel,
  onDiscard,
  onAccept,
}: {
  count: number;
  onCancel: () => void;
  onDiscard: () => void;
  onAccept: () => void;
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useModalKeys(ref, onCancel);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 80,
        background: "var(--surface-overlay)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
      onClick={onCancel}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Save your staged changes?"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--ff-card)",
          borderRadius: "var(--radius-2xl)",
          border: "1px solid var(--ff-line)",
          boxShadow: "0 18px 48px rgba(11,15,12,0.22)",
          padding: 24,
          maxWidth: 440,
          width: "100%",
          outline: "none",
        }}
      >
        <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 700, color: "var(--ff-ink)", margin: 0 }}>
          Save your staged changes?
        </h2>
        <p style={{ fontSize: 13.5, color: "var(--ff-muted)", lineHeight: 1.55, margin: "8px 0 20px" }}>
          You have {count} staged change{count > 1 ? "s" : ""} that aren&apos;t{" "}
          {COPY.leave}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button type="button" onClick={onCancel} className="cv-btn-secondary cv-btn--sm">
            Cancel
          </button>
          <button type="button" onClick={onDiscard} className="cv-btn-secondary cv-btn--sm">
            Discard &amp; leave
          </button>
          <button type="button" onClick={onAccept} className="cv-btn-primary cv-btn--sm">
            <Icon name="check" size={13} />
            Accept &amp; leave
          </button>
        </div>
      </div>
    </div>
  );
};

/* Mobile work / CV toggle — the shared SegmentedViewToggle (floating dark
 * bottom pill, same presentation as the builder's Edit | Preview control).
 * Rendered only below the desktop split via the isDesktop gate at the call
 * site, so no breakpoint className is needed here. */

/* ─── Locked-state CTA (renders only when isPro is false) ───────────────────
   isPro is force-true today, so this is dead at runtime; built for the
   returning paid tier. Honest, no fake urgency. */
const ProLockBanner = () => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 12,
      padding: "14px 16px",
      borderRadius: 12,
      background: "var(--ff-sunken)",
      border: "1px dashed var(--ff-line-strong)",
    }}
  >
    <Icon name="lock" size={16} color="var(--ff-muted)" />
    <p style={{ fontSize: 13, color: "var(--ff-muted)", lineHeight: 1.55, margin: 0 }}>
      <strong style={{ color: "var(--ff-ink-2)" }}>One-click fixes are a Pro feature.</strong>{" "}
      With Pro you can add a missing skill to your CV in one tap, or weave a
      keyword into a bullet — without ever inventing experience. Pro is
      returning soon.
    </p>
  </div>
);

/* Compact chip action (Add / Weave). The visual stays small by design; the
   ff-hit-target-v class on the buttons extends the tap area vertically toward
   the 44px touch floor without overlapping the 4px-gapped neighbour or the
   chip's term text (audit UI-5). */
const miniBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  padding: "5px 9px",
  borderRadius: 999,
  border: "1px solid var(--ff-accent-ring)",
  background: "var(--ff-accent-soft)",
  color: "var(--ff-accent-dark)",
  fontFamily: "var(--font-body)",
  fontSize: 11,
  fontWeight: 600,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

/* ─── A missing term with its fix affordances ─────────────────────────────── */
const MissingFix = ({
  category,
  term,
  fixable,
  weaveDisabled,
  active,
  onAdd,
  onWeave,
}: {
  category: JdCategory;
  term: string;
  fixable: boolean;
  weaveDisabled: boolean;
  active: boolean;
  onAdd: (category: JdCategory, term: string) => void;
  onWeave: (category: JdCategory, term: string) => void;
}) => {
  const uaeField = uaeFieldFor(term);
  // "Not mine": the person has said this is not true of them. It stays
  // listed (the ad asks for it), and Add and Weave are not offered for it.
  const declinedList = useSyncExternalStore(subscribeDeclined, declinedTerms, declinedTermsOnServer);
  const notMine = isDeclined(term, declinedList);
  const showAdd = !notMine && !uaeField && fixable && (canAddSkill(category) || canAddCert(category));
  const showWeave = !notMine && !uaeField && fixable && canWeave(category);
  const addTitle = canAddCert(category)
    ? `Add “${term}” to your certifications`
    : `Add “${term}” to your skills`;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "5px 8px 5px 11px",
        borderRadius: 999,
        fontSize: 12.5,
        fontFamily: "var(--font-body)",
        background: "var(--ff-card)",
        color: "var(--ff-ink-2)",
        border: active
          ? "1px solid var(--ff-accent)"
          : "1px dashed var(--ff-line-strong)",
      }}
    >
      <span style={notMine ? { color: "var(--ff-muted)" } : undefined}>{term}</span>
      {notMine ? (
        <button
          type="button"
          title={`You said “${term}” is not true for you, so it is not offered again. Press to bring it back.`}
          className="ff-hit-target-v"
          data-declined
          onClick={() => restoreTerm(term)}
          style={miniBtn}
        >
          Not mine · undo
        </button>
      ) : !uaeField && fixable ? (
        <button
          type="button"
          title={`“${term}” is not true for me: do not offer to add it`}
          className="ff-hit-target-v"
          data-decline
          onClick={() => declineTerm(term)}
          style={miniBtn}
        >
          Not mine
        </button>
      ) : null}
      {notMine ? null : !fixable ? (
        <Icon name="lock" size={11} color="var(--ff-faint)" />
      ) : (
        <span style={{ display: "inline-flex", gap: 4 }}>
          {uaeField && (
            <Link
              href="/builder?step=uaeEssentials"
              title={`Set “${UAE_FIELD_LABELS[uaeField]}” in UAE Essentials. Accept your staged changes first.`}
              className="ff-hit-target-v"
              style={{ ...miniBtn, textDecoration: "none" }}
            >
              <Icon name="plus" size={10} />
              Set field
            </Link>
          )}
          {showAdd && (
            <button type="button" title={addTitle} className="ff-hit-target-v" onClick={() => onAdd(category, term)} style={miniBtn}>
              <Icon name="plus" size={10} />
              Add
            </button>
          )}
          {showWeave && (
            <button
              type="button"
              title={weaveDisabled ? "Add an experience bullet first" : `Weave “${term}” into one of your bullets`}
              className="ff-hit-target-v"
              onClick={() => !weaveDisabled && onWeave(category, term)}
              disabled={weaveDisabled}
              style={{
                ...miniBtn,
                background: "transparent",
                opacity: weaveDisabled ? 0.5 : 1,
                cursor: weaveDisabled ? "not-allowed" : "pointer",
              }}
            >
              <Icon name="sparkle" size={10} />
              Weave
            </button>
          )}
        </span>
      )}
    </span>
  );
};

const Chip = ({ label }: { label: string }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      padding: "5px 10px",
      borderRadius: 999,
      fontSize: 12.5,
      fontFamily: "var(--font-body)",
      background: "var(--ff-accent-soft)",
      color: "var(--ff-accent-dark)",
      border: "1px solid var(--ff-accent-ring)",
    }}
  >
    <Icon name="check" size={11} />
    {label}
  </span>
);

const CategoryBlock = ({
  cat,
  fixable,
  weaveDisabled,
  activeWeaveTerm,
  onAdd,
  onWeave,
}: {
  cat: JdCategoryResult;
  fixable: boolean;
  weaveDisabled: boolean;
  activeWeaveTerm: string | null;
  onAdd: (category: JdCategory, term: string) => void;
  onWeave: (category: JdCategory, term: string) => void;
}) => {
  const total = cat.matched.length + cat.missing.length;
  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 8,
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-body)",
            fontSize: 10,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "var(--ff-muted)",
          }}
        >
          {JD_CATEGORY_LABELS[cat.category]}
        </span>
        <span style={{ fontSize: 11, color: "var(--ff-muted)", fontFamily: "var(--font-mono)" }}>
          {cat.matched.length}/{total}
        </span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {cat.missing.map((t) => (
          <MissingFix
            key={`m-${t}`}
            category={cat.category}
            term={t}
            fixable={fixable}
            weaveDisabled={weaveDisabled}
            active={activeWeaveTerm === t}
            onAdd={onAdd}
            onWeave={onWeave}
          />
        ))}
        {cat.matched.map((t) => (
          <Chip key={`y-${t}`} label={t} />
        ))}
      </div>
    </div>
  );
};

/* ─── Inline bullet weaver ──────────────────────────────────────────────────
   Pick a role + an existing non-empty bullet, ask the server for a truthful
   rewrite that surfaces the keyword (only { bullet, keyword, roleTitle } is
   sent), review, and stage it. An empty result is an honest refusal. */
const fieldLabelText: React.CSSProperties = {
  fontFamily: "var(--font-body)",
  fontSize: 10,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: "var(--ff-muted)",
};

const longestNonEmpty = (bullets: string[]): number => {
  let best = -1;
  let bestLen = -1;
  bullets.forEach((b, i) => {
    if (b.trim() && b.length > bestLen) {
      best = i;
      bestLen = b.length;
    }
  });
  return best === -1 ? 0 : best;
};

const BulletWeaver = ({
  term,
  roles,
  onApply,
  onClose,
}: {
  term: string;
  roles: CvExperience[];
  onApply: (experienceId: string, bulletIndex: number, text: string) => void;
  onClose: () => void;
}) => {
  const { rewrite, variants, isLoading, error, clear } = useBulletRewrite();
  const [roleId, setRoleId] = useState(roles[0]?.id ?? "");
  const role = roles.find((r) => r.id === roleId) ?? roles[0];
  const [bulletIndex, setBulletIndex] = useState(() =>
    longestNonEmpty(roles[0]?.bullets ?? []),
  );

  useEffect(() => {
    if (role) setBulletIndex(longestNonEmpty(role.bullets));
    clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleId]);

  const bulletOptions = role
    ? role.bullets.map((text, index) => ({ text, index })).filter((o) => o.text.trim())
    : [];
  const selectedBullet = role?.bullets[bulletIndex] ?? "";

  const onGenerate = () => {
    if (!selectedBullet.trim() || isLoading) return;
    rewrite(selectedBullet, term, role?.role ?? "");
  };

  const refused = variants !== null && variants.length === 0 && !isLoading && !error;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 14,
        padding: 16,
        borderRadius: 12,
        background: "var(--ff-sunken)",
        border: "1px solid var(--ff-line-strong)",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontFamily: "var(--font-display)",
              fontSize: 15,
              fontWeight: 600,
              color: "var(--ff-ink)",
            }}
          >
            <Icon name="sparkle" size={13} />
            Weave “{term}” into a bullet
          </div>
          <div style={{ fontSize: 12, color: "var(--ff-muted)", marginTop: 3, lineHeight: 1.5, maxWidth: 460 }}>
            We only re-word what your bullet already says — if “{term}” can&apos;t
            be added truthfully, we&apos;ll tell you instead of inventing it.
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: "var(--ff-muted)",
            fontSize: 12,
            cursor: "pointer",
            textDecoration: "underline",
            flexShrink: 0,
            // Padded hit area — the bare text link was ~15px tall (audit UI-5
            // touch-target floor); negative margin keeps the layout footprint
            // identical.
            padding: "13px 8px",
            margin: "-13px -8px",
          }}
        >
          Cancel
        </button>
      </div>

      {roles.length > 1 && (
        <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={fieldLabelText}>Role</span>
          {/* .cv-select supplies border/background/radius/custom chevron and
              the accent focus ring; the inline overrides keep the weaver's
              compact scale. Right padding stays >=34px so the class's chevron
              (right 14px, 14px wide) never overlaps the text. */}
          <select
            className="cv-select"
            value={roleId}
            onChange={(e) => setRoleId(e.target.value)}
            style={{ fontSize: 13, padding: "9px 34px 9px 12px" }}
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {(r.role || "Untitled role") + (r.company ? ` · ${r.company}` : "")}
              </option>
            ))}
          </select>
        </label>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={fieldLabelText}>Which bullet to improve?</span>
        {bulletOptions.map((opt) => {
          const selected = opt.index === bulletIndex;
          return (
            <button
              key={opt.index}
              type="button"
              onClick={() => {
                setBulletIndex(opt.index);
                clear();
              }}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                textAlign: "left",
                padding: "9px 11px",
                borderRadius: 10,
                background: "var(--ff-card)",
                border: selected ? "1px solid var(--ff-accent)" : "1px solid var(--ff-line)",
                cursor: "pointer",
                width: "100%",
              }}
            >
              <span style={{ marginTop: 1, flexShrink: 0, color: selected ? "var(--ff-accent)" : "var(--ff-faint)" }}>
                <Icon name={selected ? "check" : "plus"} size={11} />
              </span>
              <span style={{ fontSize: 13, color: "var(--ff-ink-2)", lineHeight: 1.45 }}>{opt.text}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onGenerate}
        disabled={isLoading || !selectedBullet.trim()}
        className="cv-btn-primary cv-btn--sm"
        style={{ alignSelf: "flex-start" }}
      >
        <Icon name="sparkle" size={13} />
        {isLoading ? "Rewriting…" : variants !== null ? "Suggest again" : "Suggest a rewrite"}
      </button>

      {error && (
        <div style={{ padding: "10px 12px", borderRadius: 10, background: "#FBEFED", border: "1px solid #F2D2CE" }}>
          <p style={{ fontSize: 12.5, color: "var(--ff-red)", fontWeight: 500, margin: 0 }}>{error.message}</p>
          {error.code === "RATE_LIMITED" && error.supportUrl && (
            <a
              href={error.supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: 12, fontWeight: 600, color: "var(--ff-accent-dark)", textDecoration: "underline" }}
            >
              Support MakeMyCV
            </a>
          )}
        </div>
      )}

      {refused && (
        <p style={{ fontSize: 12.5, color: "var(--ff-muted)", lineHeight: 1.55, margin: 0 }}>
          We couldn&apos;t add “{term}” to this bullet without inventing
          something that isn&apos;t there. Try a different bullet, or add it as a
          skill instead.
        </p>
      )}

      {variants && variants.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={fieldLabelText}>Pick a rewrite to stage</span>
          {variants.map((v, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 10,
                background: "var(--ff-card)",
                border: "1px solid var(--ff-line)",
              }}
            >
              <span style={{ flex: 1, fontSize: 13, color: "var(--ff-ink-2)", lineHeight: 1.5 }}>{v}</span>
              <button
                type="button"
                onClick={() => role && onApply(role.id, bulletIndex, v)}
                className="cv-btn-primary cv-btn--sm"
                style={{ flexShrink: 0 }}
              >
                Use this
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
