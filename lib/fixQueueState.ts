/**
 * The fix queue's progress in this tab (checker 3A, 2026-12-18).
 *
 * The queue itself is never stored: it is worked out from the CV each time
 * (lib/resumeChecker/checks.ts), so what is on screen always matches the CV.
 * What is kept here is only what the person did with it: which checks were
 * in the queue when it started, which were marked done or skipped, and the
 * score before and after each. No CV text, no name, no report id: check ids
 * from a closed list and scores.
 *
 * It lives in sessionStorage ("makemycv:fixQueue", on CV_SESSION_KEYS in
 * lib/store/cvStore.ts so "Start a new CV" clears it), with a shape version
 * and the rubric version: a record this code cannot read is dropped, not
 * guessed at.
 */
import { CHECK_IDS, isCheckId, type CheckId } from "./resumeChecker/checks";
import { SCORING_RUBRIC_VERSION } from "./scoreEngine";

export const FIX_QUEUE_KEY = "makemycv:fixQueue";
/** Which fix was pressed on the report, carried across the import. */
export const FIX_START_KEY = "makemycv:fixStart";
const SHAPE = 1;

export type FixOutcome = {
  id: CheckId;
  state: "done" | "skipped";
  /** The score when the fix was taken up, and when it was closed. */
  before: number;
  after: number;
};

export type FixQueueState = {
  /** The checks in the queue when it started, in order. */
  ids: CheckId[];
  /** The score when the queue started. */
  startTotal: number;
  outcomes: FixOutcome[];
  /** Closed by the person: kept so the summary does not come back. */
  closed: boolean;
};

let state: FixQueueState | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function parse(raw: string | null): FixQueueState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (v.shape !== SHAPE || v.rubric !== SCORING_RUBRIC_VERSION) return null;
    const ids = Array.isArray(v.ids) ? v.ids.filter(isCheckId) : [];
    if (ids.length === 0 || typeof v.startTotal !== "number") return null;
    const outcomes = (Array.isArray(v.outcomes) ? v.outcomes : []).filter(
      (o): o is FixOutcome =>
        Boolean(o) && isCheckId((o as FixOutcome).id) &&
        ((o as FixOutcome).state === "done" || (o as FixOutcome).state === "skipped") &&
        typeof (o as FixOutcome).before === "number" && typeof (o as FixOutcome).after === "number",
    );
    return { ids, startTotal: v.startTotal, outcomes, closed: v.closed === true };
  } catch {
    return null;
  }
}

/** Reads the record again whenever the stored text changed: "Start a new
 *  CV" removes the key from outside this module, and the queue must go with
 *  it. The same text gives the same object, as useSyncExternalStore needs. */
let lastRaw: string | null = null;
function load(): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(FIX_QUEUE_KEY);
    if (loaded && raw === lastRaw) return;
    loaded = true;
    lastRaw = raw;
    state = parse(raw);
    if (raw && !state) {
      window.sessionStorage.removeItem(FIX_QUEUE_KEY);
      lastRaw = null;
    }
  } catch {
    if (!loaded) state = null;
    loaded = true;
  }
}

function save(next: FixQueueState | null): void {
  state = next;
  loaded = true;
  const raw = next ? JSON.stringify({ shape: SHAPE, rubric: SCORING_RUBRIC_VERSION, ...next }) : null;
  try {
    if (raw) window.sessionStorage.setItem(FIX_QUEUE_KEY, raw);
    else window.sessionStorage.removeItem(FIX_QUEUE_KEY);
    lastRaw = window.sessionStorage.getItem(FIX_QUEUE_KEY);
  } catch {
    /* storage blocked: the queue still works for this page */
  }
  for (const l of listeners) l();
}

export function subscribeFixQueue(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getFixQueue(): FixQueueState | null {
  load();
  return state;
}

/** For the server render: there is never a queue there. */
export const getServerFixQueue = (): FixQueueState | null => null;

/** Start a queue from the checks that are open now. `first` (the fix pressed
 *  on the report) goes to the front when it is one of them. */
export function startFixQueue(openIds: CheckId[], startTotal: number, first?: CheckId | null): void {
  const known = openIds.filter((id) => (CHECK_IDS as readonly string[]).includes(id));
  if (known.length === 0) {
    save(null);
    return;
  }
  const ids = first && known.includes(first) ? [first, ...known.filter((id) => id !== first)] : known;
  save({ ids, startTotal, outcomes: [], closed: false });
}

export function recordFixOutcome(outcome: FixOutcome): void {
  const s = getFixQueue();
  if (!s) return;
  save({ ...s, outcomes: [...s.outcomes.filter((o) => o.id !== outcome.id), outcome] });
}

/** Put a skipped fix back in the queue. */
export function reopenFix(id: CheckId): void {
  const s = getFixQueue();
  if (!s) return;
  save({ ...s, outcomes: s.outcomes.filter((o) => o.id !== id) });
}

export function closeFixQueue(): void {
  const s = getFixQueue();
  if (s) save({ ...s, closed: true });
}

export function clearFixQueue(): void {
  save(null);
}

/** The fix pressed on the report, read once. */
export function takeFixStart(): CheckId | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.sessionStorage.getItem(FIX_START_KEY);
    window.sessionStorage.removeItem(FIX_START_KEY);
    return isCheckId(v) ? v : null;
  } catch {
    return null;
  }
}

export function setFixStart(id: CheckId): void {
  try {
    window.sessionStorage.setItem(FIX_START_KEY, id);
  } catch {
    /* storage blocked: the builder opens on the queue's first fix instead */
  }
}

// ── Putting the keyboard on the field a fix names ───────────────────────

export const FIX_FOCUS_EVENT = "mmcv:fix-focus";
let pendingField: string | null = null;

/** Ask the builder to bring a form field into view and focus it. The step
 *  that owns the field listens (to open a folded card first); the queue
 *  panel does the scrolling once the field exists. */
export function requestFieldFocus(field: string): void {
  pendingField = field;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(FIX_FOCUS_EVENT, { detail: field }));
  }
}

export const pendingFieldFocus = (): string | null => pendingField;
export function clearFieldFocus(): void {
  pendingField = null;
}

/** For tests. */
export function resetFixQueueForTests(): void {
  state = null;
  loaded = false;
  lastRaw = null;
  pendingField = null;
  listeners.clear();
}
