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

export const CREDIT_VALIDITY_DAYS = 365;

export const PACKS = [
  { id: "starter", name: "Starter", credits: 3000, aed: 29 },
  { id: "job_hunter", name: "Job Hunter", credits: 12000, aed: 59, popular: true },
  { id: "pro", name: "Pro", credits: 30000, aed: 99 },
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

/** The job pack is cheaper than its three parts bought apart. Stated on the page from these numbers. */
export const JOB_PACK_SEPARATE = SPEND.tailor + SPEND.cover_letter + SPEND.linkedin_message;

/**
 * The launch offer. PROPOSED dates: the owner sets the start on the day the
 * switch goes on. `startsOn` is null until then, which means "no offer": the
 * code cannot show a launch price before someone has written its first day.
 */
export const LAUNCH_OFFER = {
  id: "launch_50",
  percentOff: 50,
  /** First day of the offer, "YYYY-MM-DD" in Dubai time, or null while it has not been set. */
  startsOn: null as string | null,
  /** Last day of the offer (inclusive), Dubai time. */
  endsOn: "2027-01-31",
} as const;

export type Offer = { id: string; percentOff: number; endsOn: string };

/** Dubai has no daylight saving: UTC+4 all year. */
const dubaiDay = (now: Date): string => new Date(now.getTime() + 4 * 3600_000).toISOString().slice(0, 10);

/** The offer in force at `now`, or null. `launch` lets a test or a preview pass its own dates. */
export function offerFor(now: Date, launch: { id: string; percentOff: number; startsOn: string | null; endsOn: string } = LAUNCH_OFFER): Offer | null {
  if (!launch.startsOn) return null;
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
