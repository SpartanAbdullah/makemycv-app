/**
 * Karak Credits: what is sold, what it costs, and what each action spends.
 * The ONE place a price, a credit amount or an offer date lives (owner's
 * locked design, 21 Dec 2026). A screen, a route or a test reads it here.
 *
 * One-time packs. No subscription, no auto-renew. Credits are valid for 12
 * months from the purchase.
 *
 * THE OFFER IS REAL AND DATED. `offerFor()` returns the launch price only
 * between the two dates below; outside them it returns null and the full
 * price is the price. No screen may print a struck-through price unless
 * `offerFor()` returned one for that instant: a "was" price is only ever the
 * pack's own full price, which is what it costs again the day the offer ends.
 */

import { AI_FIXES_ON } from "../config/aiFixes";

export const CREDIT_VALIDITY_DAYS = 365;

/** The names are the ones in lib/pro/content.ts (its test compares them). The id of Career Marathon is "pro": the payments table accepts no other word. */
export const PACKS = [
  { id: "starter", name: "Starter", credits: 3000, aed: 29 },
  { id: "job_hunter", name: "Job Hunter", credits: 12000, aed: 59, popular: true },
  { id: "pro", name: "Career Marathon", credits: 30000, aed: 99 },
] as const;
export type Pack = (typeof PACKS)[number];
export type PackId = Pack["id"];
export const isPackId = (v: unknown): v is PackId => PACKS.some((p) => p.id === v);
export const packById = (id: PackId): Pack => PACKS.find((p) => p.id === id)!;

/** What each paid action spends. */
export const SPEND = {
  tailor: 1000,
  cover_letter: 300,
  linkedin_message: 200,
  job_pack: 1200,
  bullet_fix_session: 100,
  premium_template: 500,
} as const;
export type SpendAction = keyof typeof SPEND;
export const SPEND_ACTIONS = Object.keys(SPEND) as SpendAction[];
export const isSpendAction = (v: unknown): v is SpendAction => typeof v === "string" && v in SPEND;

/**
 * An AI bullet-fix session (built 2026-12-21, held): one charge of
 * SPEND.bullet_fix_session buys this many rewrites past the free daily
 * allowance. The first is the request that pays; the rest ride on it. The
 * price is the owner's; the number of rewrites is a default that waits for
 * his yes. It lives here and nowhere else.
 */
export const BULLET_FIX_SESSION = { rewrites: 10 } as const;

/** The job pack is cheaper than its three parts bought apart. Stated on the page from these numbers. */
export const JOB_PACK_SEPARATE = SPEND.tailor + SPEND.cover_letter + SPEND.linkedin_message;

/**
 * The launch offer (owner, 21 Dec 2026): 50% off for four weeks from a first
 * day he sets at switch-on. Until a first day is set there is no offer: the
 * code cannot show a launch price before someone has written its date.
 */
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * The offer's first day comes from NEXT_PUBLIC_KARAK_LAUNCH_START
 * ("YYYY-MM-DD", Dubai time), so the owner sets it in the deployment on the
 * day the switch goes on, with no code change. Unset or not a date means no
 * offer. The same value is compiled into the server and the page, so the
 * price shown is the price charged.
 */
export const launchStartFrom = (raw: string | undefined): string | null => (isDay(raw) ? raw : null);

/** The launch offer runs four weeks (owner, 21 Dec 2026): the first day and the 27 after it. */
export const LAUNCH_DAYS = 28;
export const launchEndFrom = (startsOn: string | null): string | null =>
  startsOn ? new Date(Date.parse(`${startsOn}T00:00:00Z`) + (LAUNCH_DAYS - 1) * 86_400_000).toISOString().slice(0, 10) : null;

export const LAUNCH_OFFER = {
  id: "launch_50",
  percentOff: 50,
  /** First day of the offer, "YYYY-MM-DD" in Dubai time, or null while it has not been set. */
  startsOn: launchStartFrom(process.env.NEXT_PUBLIC_KARAK_LAUNCH_START),
  /** Last day of the offer (inclusive), Dubai time: four weeks from the first day. Null while there is no first day. */
  endsOn: launchEndFrom(launchStartFrom(process.env.NEXT_PUBLIC_KARAK_LAUNCH_START)),
};

/**
 * The spends a person can actually make today. The other two have a locked
 * price and no product yet (the AI bullet-fix session arrives with held
 * draft #96; no premium template exists), so the pricing page does not list
 * them: a price is not shown for something that cannot be bought.
 */
const ALWAYS_ON_SALE = ["tailor", "job_pack", "cover_letter", "linkedin_message"] as const satisfies readonly SpendAction[];
/** The bullet-fix session can be bought only where the AI fixes themselves are switched on. */
export const SPEND_ON_SALE: readonly SpendAction[] = AI_FIXES_ON ? [...ALWAYS_ON_SALE, "bullet_fix_session"] : ALWAYS_ON_SALE;

/** The pack the pricing page leads with (owner, 21 Dec 2026: it nets the most per fee). */
export const HERO_PACK: PackId = "job_hunter";

/**
 * What is free, as the pricing page lists it above the packs. Each line is
 * true of the product today; a line is only added here when it is.
 */
export const FREE_LIST = [
  "Build your CV, with every template",
  "Download as PDF and Word, with no watermark",
  "No sign-up to build or download",
  "The ATS checker and its fix list",
  "Your first AI-tailored CV",
  "The free tools: cover letter, LinkedIn message and the rest, within a daily allowance",
] as const;

export type Offer = { id: string; percentOff: number; endsOn: string };

/** Dubai has no daylight saving: UTC+4 all year. */
const dubaiDay = (now: Date): string => new Date(now.getTime() + 4 * 3600_000).toISOString().slice(0, 10);

/** The offer in force at `now`, or null. `launch` lets a test or a preview pass its own dates. */
export function offerFor(now: Date, launch: { id: string; percentOff: number; startsOn: string | null; endsOn: string | null } = LAUNCH_OFFER): Offer | null {
  if (!launch.startsOn || !launch.endsOn) return null;
  const today = dubaiDay(now);
  if (today < launch.startsOn || today > launch.endsOn) return null;
  return { id: launch.id, percentOff: launch.percentOff, endsOn: launch.endsOn };
}

/** Fils, so no price is ever a floating-point sum. */
export const toMinor = (aed: number): number => Math.round(aed * 100);

export type Quote = {
  pack: Pack;
  /** What is charged now, in fils. */
  amountMinor: number;
  /** The full price in fils. Equal to amountMinor when there is no offer. */
  fullMinor: number;
  offer: Offer | null;
};

/** What a pack costs at `now`. */
export function quote(packId: PackId, now: Date, launch = LAUNCH_OFFER as Parameters<typeof offerFor>[1]): Quote {
  const pack = packById(packId);
  const fullMinor = toMinor(pack.aed);
  const offer = offerFor(now, launch);
  const amountMinor = offer ? Math.round((fullMinor * (100 - offer.percentOff)) / 100) : fullMinor;
  return { pack, amountMinor, fullMinor, offer };
}

/** "AED 14.50", "AED 29". */
export function formatAed(minor: number): string {
  const whole = Math.floor(minor / 100);
  const fils = minor % 100;
  return fils === 0 ? `AED ${whole}` : `AED ${whole}.${String(fils).padStart(2, "0")}`;
}

/** How many of an action a balance pays for. */
export const affordable = (balance: number, action: SpendAction): number => Math.floor(Math.max(0, balance) / SPEND[action]);
