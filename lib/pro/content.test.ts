import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { CREDIT_VALIDITY_DAYS, FREE_LIST, HERO_PACK, LAUNCH_DAYS, LAUNCH_OFFER, PACKS, SPEND } from "../credits/pricing";
import { ACCOUNT_LIMITS } from "../account/shared";
import { REFUND_POLICY, RETENTION } from "../credits/policy";
import { realOrganisationsIn } from "../data/sampleNames";
import { checkRewrite, guardsFailed, isCosmeticRewrite } from "../tailor/guards";
import {
  FREE_VS_PRO,
  jobPacksIn,
  launchOffer,
  markAdWords,
  perTailor,
  PRO_APPLICATIONS_KEPT,
  PRO_DASHBOARD,
  PRO_EXAMPLE,
  PRO_HEADLINE,
  PRO_OFFER,
  PRO_OFFER_COMING,
  PRO_PACKS,
  PRO_REFUND,
  PRO_RETENTION,
  PRO_SPEND_LATER,
  PRO_SPENDS,
  PRO_VALID_MONTHS,
  proFaqs,
  proStatus,
  tailorsIn,
} from "./content";
import { PRO_MOMENT_SOON, PRO_MOMENTS } from "./moments";
import { PRO_SURFACES, trackProCta, trackProView, type ProSurface } from "./track";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const components = fs.readdirSync(path.join(process.cwd(), "components", "pro")).filter((f) => f.endsWith(".tsx"));

describe("MakeMyCV Pro: the page quotes what the shop charges", () => {
  test("packs", () => {
    assert.deepEqual(
      PRO_PACKS.map((p) => [p.id, p.name, p.credits, p.aed]),
      PACKS.map((p) => [p.id, p.name, p.credits, p.aed]),
    );
    assert.deepEqual(PRO_PACKS.filter((p) => p.recommended).map((p) => p.id), [HERO_PACK]);
    assert.deepEqual(PRO_PACKS.map((p) => [tailorsIn(p.credits), jobPacksIn(p.credits), perTailor(p)]), [
      [3, 2, "AED 9.67"],
      [12, 10, "AED 4.92"],
      [30, 25, "AED 3.30"],
    ]);
  });

  test("spends, validity, refunds and the offer", () => {
    for (const s of PRO_SPENDS) assert.equal(s.credits, SPEND[s.id], s.id);
    // Not built, so not offered (pricing.ts, SPEND_ON_SALE).
    assert.ok(!PRO_SPENDS.some((s) => (s.id as string) === "premium_template"));
    // What has a switch of its own is said to come later until that switch is on.
    assert.deepEqual(PRO_SPENDS.filter((s) => s.later).map((s) => s.id), ["bullet_fix_session"]);
    assert.match(PRO_SPEND_LATER, /not on sale at launch/i);
    assert.match(read("components", "pro", "ProPage.tsx"), /a\.later && !PRO_FIXES_OPEN/);
    assert.match(read("lib", "config", "proState.ts"), /PRO_FIXES_OPEN = PRO_OPEN && AI_FIXES_ON/);
    assert.equal(PRO_APPLICATIONS_KEPT, ACCOUNT_LIMITS.applications);
    assert.equal(PRO_VALID_MONTHS, Math.round(CREDIT_VALIDITY_DAYS / 30.4));
    assert.deepEqual({ ...PRO_REFUND }, { fullDays: REFUND_POLICY.fullWindowDays, lastDay: REFUND_POLICY.lastDay });
    // The privacy page on www is built from these two.
    assert.deepEqual({ ...PRO_RETENTION }, { paymentYears: RETENTION.paymentRecordYears, trialDays: RETENTION.trialDays });
    assert.deepEqual({ ...PRO_OFFER }, { percentOff: LAUNCH_OFFER.percentOff, days: LAUNCH_DAYS });
    assert.ok(FREE_LIST.includes("Your first AI-tailored CV"));
  });

  test("the offer is named only with its dates", () => {
    const now = new Date("2027-01-10T08:00:00Z");
    for (const none of [undefined, "", "soon", "2027-13-45"]) {
      assert.equal(launchOffer(none, now), PRO_OFFER_COMING);
      assert.equal(launchOffer(none, now, true), null, "on sale with no offer: nobody is told that one may come");
    }
    assert.equal(launchOffer("2027-01-10", now, true), launchOffer("2027-01-10", now));
    assert.doesNotMatch(PRO_OFFER_COMING, /\d|%/);
    const live = launchOffer("2027-01-10", now)!;
    assert.match(live, /50% off every pack from 10 January 2027 to 6 February 2027/);
    // The last day in Dubai, then the day after.
    assert.equal(launchOffer("2027-01-10", new Date("2027-02-06T19:59:00Z")), live);
    assert.equal(launchOffer("2027-01-10", new Date("2027-02-06T20:01:00Z")), null);
    // On sale before the first day: a full price is shown, so nobody is told a better one is coming.
    assert.equal(launchOffer("2027-01-10", new Date("2027-01-09T19:59:00Z"), true), null);
    assert.equal(launchOffer("2027-01-10", new Date("2027-01-09T19:59:00Z")), live);
  });
});

describe("MakeMyCV Pro: honest copy", () => {
  const all = JSON.stringify([
    PRO_PACKS, PRO_SPENDS, FREE_VS_PRO, PRO_EXAMPLE, PRO_DASHBOARD, PRO_MOMENTS, PRO_MOMENT_SOON,
    proFaqs(true), proFaqs(false), proStatus(true), proStatus(false),
  ]) + components.map((f) => noComments(read("components", "pro", f))).join("\n");

  test("no promise, no hurry, no claim about other buyers", () => {
    assert.doesNotMatch(all, /get hired|land (the|a|your) job|guarantee|dream job|hurry|limited time|last chance|ends soon|act now|most popular|best value|thousands of|trusted by|\bresumes?\b/i);
    assert.doesNotMatch(all, /\bwas AED|<s>|<del>|line-through/i);
    assert.deepEqual({ ...PRO_HEADLINE }, { first: "One CV gets you seen.", second: "Pro gets you shortlisted for each job." });
  });

  test("while it is closed, every place says so", () => {
    assert.match(proStatus(false), /not on sale yet/);
    assert.match(PRO_MOMENT_SOON, /not on sale yet/);
    assert.ok(proFaqs(false).some((f) => /Can I buy a pack today/.test(f.q) && /^Not yet/.test(f.a)));
    assert.ok(!proFaqs(true).some((f) => /not yet|launching soon/i.test(f.a)));
    // The packs get a button only when Pro is open.
    assert.match(read("components", "pro", "ProPage.tsx"), /\{PRO_OPEN \? \(\s*<ProLink href=\{PRO_LINKS\.buy\}/);
    assert.equal((read("components", "pro", "ProPage.tsx").match(/PRO_LINKS\.buy/g) ?? []).length, 1);
  });

  test("the example obeys the rules the real tailoring obeys", () => {
    const { before, after, notAdded, ad } = PRO_EXAMPLE;
    const excerpt = [before.headline, ...before.skills, ...before.bullets].join("\n");
    // Tailoring never changes the headline, and only reorders skills.
    assert.equal(after.headline, before.headline);
    assert.deepEqual([...after.skills].sort(), [...before.skills].sort());
    assert.ok(!/headline/.test(noComments(read("lib", "tailor", "applyPlan.ts"))), "tailoring now writes a headline: the example may show it");
    after.bullets.forEach((b, i) => {
      assert.deepEqual(guardsFailed(checkRewrite(b, before.bullets[i], excerpt, excerpt)), [], b);
      assert.ok(!isCosmeticRewrite(before.bullets[i], b), b);
    });
    // The one thing said to be missing is the only thing missing.
    const cv = JSON.stringify(after).toLowerCase();
    assert.deepEqual(ad.asks.filter((a) => !cv.includes(a.toLowerCase())), [notAdded]);
    assert.match(PRO_EXAMPLE.label, /made-up/i);
    // More of the ad's words after than before.
    const hits = (side: typeof before | typeof after) =>
      new Set([...side.bullets].flatMap((l) => markAdWords(l)).filter((p) => p.hit).map((p) => p.text.toLowerCase())).size;
    assert.ok(hits(after) > hits(before), `${hits(after)} > ${hits(before)}`);
    assert.equal(markAdWords(after.bullets[0]).map((p) => p.text).join(""), after.bullets[0]);
  });

  test("the dashboard preview is labelled, adds up and names nobody real", () => {
    assert.match(PRO_DASHBOARD.label, /made-up/i);
    assert.equal(PRO_DASHBOARD.spends.reduce((n, s) => n + s.credits, 0), PRO_DASHBOARD.balance);
    assert.deepEqual(realOrganisationsIn(JSON.stringify([PRO_DASHBOARD, PRO_EXAMPLE])), []);
  });
});

describe("MakeMyCV Pro: where it may be drawn", () => {
  test("no component types a price or a credit amount, and none imports credits code", () => {
    for (const f of components) {
      const src = noComments(read("components", "pro", f));
      assert.doesNotMatch(src, /AED \d|\b\d{1,3},\d{3}\b|\b(29|59|99)\b/, f);
      assert.doesNotMatch(src, /from "[^"]*(\/credits\/|\/payments\/|karakCredits)/, f);
    }
    assert.doesNotMatch(noComments(read("lib", "pro", "moments.ts")), /AED|\d/);
  });

  test("the builder says it once, on the Review step, under the downloads", () => {
    const dir = path.join(process.cwd(), "components", "builder");
    const files = (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx"));
    const users = files.filter((f) => /\/pro\/Pro|href="\/pro"/.test(fs.readFileSync(path.join(dir, f), "utf8"))).map((f) => path.basename(f)).sort();
    assert.deepEqual(users, ["DownloadSupportCard.tsx", "ReviewStep.tsx"]);
    const review = read("components", "builder", "steps", "ReviewStep.tsx");
    assert.ok(review.indexOf('<ProCard id="review_step"') > review.indexOf("Message the recruiter on LinkedIn"));
    assert.equal((review.match(/<ProCard/g) ?? []).length, 1);
    // Never in the dialog that stands before a download.
    assert.ok(!/pro\/Pro/.test(read("components", "builder", "ExportGateDialog.tsx")));
  });

  test("on a page that holds work only in memory, every Pro link opens a new tab", () => {
    for (const f of [["jdmatch", "JdMatchPanel.tsx"], ["jdmatch", "JdLanding.tsx"], ["coverletter", "CoverLetterPanel.tsx"], ["linkedin", "LinkedinMessagePanel.tsx"]]) {
      const links = read("components", ...f).match(/<Pro(Card|NavLink)[^>]*?newTab|<Pro(Card|NavLink)/g) ?? [];
      assert.ok(links.length > 0 && links.every((l) => l.endsWith("newTab")), f.join("/"));
    }
  });

  test("open is the Karak switch and nothing else", () => {
    const state = noComments(read("lib", "config", "proState.ts"));
    assert.match(state, /PRO_OPEN = PRO_ACCOUNTS_ON && process\.env\.NEXT_PUBLIC_KARAK_CREDITS === "1"/);
    assert.match(read("lib", "config", "karakCredits.ts"), /PRO_ACCOUNTS_ON && process\.env\.NEXT_PUBLIC_KARAK_CREDITS === "1"/);
  });
});

describe("MakeMyCV Pro: the two events", () => {
  let layer: Record<string, unknown>[];
  const g = globalThis as { window?: unknown };
  const had = "window" in g ? g.window : undefined;
  beforeEach(() => {
    layer = [];
    g.window = { dataLayer: layer };
  });
  afterEach(() => {
    if (had === undefined) delete g.window;
    else g.window = had;
  });
  const sent = () => layer.map((e) => Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));

  test("each sends the surface and nothing else; an unknown surface sends nothing", () => {
    for (const s of PRO_SURFACES) trackProCta(s);
    assert.deepEqual(sent(), PRO_SURFACES.map((surface) => ({ event: "pro_cta_click", surface })));
    layer.length = 0;
    trackProView("pro_hero");
    trackProView("pro_hero");
    assert.deepEqual(sent(), [{ event: "pro_view", surface: "pro_hero" }]);
    layer.length = 0;
    trackProCta("https://x.ae/?email=a@b.ae" as ProSurface);
    trackProView("anything" as ProSurface);
    assert.equal(layer.length, 0);
  });

  test("the names are sent from one file, and every surface is in the dictionary", () => {
    const dictionary = read("docs", "analytics-events.md");
    for (const s of PRO_SURFACES) assert.ok(dictionary.includes(`\`${s}\``), s);
    for (const f of components) assert.doesNotMatch(noComments(read("components", "pro", f)), /"pro_view"|"pro_cta_click"|\btrack\(/, f);
    for (const id of Object.keys(PRO_MOMENTS)) assert.ok((PRO_SURFACES as readonly string[]).includes(id), id);
  });
});
