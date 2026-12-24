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
  anchorLead,
  dashboardNote,
  freeVsPro,
  FREE_VS_PRO,
  jobPacksIn,
  launchOffer,
  markAdWords,
  perTailor,
  priceAnchor,
  proBenefits,
  PRO_APPLICATIONS_KEPT,
  PRO_DASHBOARD,
  PRO_EXAMPLE,
  PRO_HEADLINE,
  PRO_HOME_TITLE,
  PRO_NAV_LINE,
  PRO_OFFER,
  PRO_PACK_FACTS,
  PRO_PACKS,
  PRO_PACKS_SHOWN,
  PRO_PACKS_SUB,
  PRO_PACKS_TITLE,
  PRO_REFUND,
  PRO_RETENTION,
  PRO_SPEND_LATER,
  PRO_SPENDS,
  PRO_VALID_MONTHS,
  perJobPack,
  proFaqs,
  proSpends,
  proStatus,
  proSteps,
  tailorsIn,
} from "./content";
import { PRO_MOMENT_SOON, PRO_MOMENTS } from "./moments";
import { PRO_HERO_LOOM, PRO_THREADS } from "./threads";
import { markAdWords as fromWords } from "./words";
import { readTailorReply } from "../tailor/reply";
import { PRO_PAGE_TYPES, PRO_SURFACES, proPageType, trackProCta, trackProView, type ProSurface } from "./track";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const components = fs.readdirSync(path.join(process.cwd(), "components", "pro")).filter((f) => f.endsWith(".tsx"));

describe("MakeMyCV Pro: the page quotes what the shop charges", () => {
  test("packs", () => {
    assert.deepEqual(
      PRO_PACKS.map((p) => [p.id, p.name, p.credits, p.aed]),
      PACKS.map((p) => [p.id, p.name, p.credits, p.aed]),
    );
    assert.deepEqual(PRO_PACKS.map((p) => p.name), ["Starter", "Job Hunter", "Career Marathon"]);
    assert.deepEqual(PRO_PACKS.filter((p) => p.recommended).map((p) => p.id), [HERO_PACK]);
    assert.deepEqual(PRO_PACKS.map((p) => [tailorsIn(p.credits), jobPacksIn(p.credits), perTailor(p)]), [
      [3, 2, "AED 9.67"],
      [12, 10, "AED 4.92"],
      [30, 25, "AED 3.30"],
    ]);
    assert.deepEqual(PRO_PACKS.map(perJobPack), ["AED 14.50", "AED 5.90", "AED 3.96"]);
  });

  test("a pack is sold as fitted CVs and job packs first, credits after, the largest first", () => {
    assert.deepEqual(PRO_PACKS_SHOWN.map((p) => p.id), ["pro", "job_hunter", "starter"]);
    const card = read("components", "pro", "ProPage.tsx").replace(/\r\n/g, "\n").split("PRO_PACKS_SHOWN.map(")[1];
    const at = (s: string) => card.indexOf(s);
    const order = ["tailorsIn(pack.credits)}</strong>", "AED {pack.aed}", "perTailor(pack)", "jobPacksIn(pack.credits)", "count(pack.credits)"].map(at);
    assert.ok(order.every((x) => x >= 0), "each is on the card");
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
  });

  test("the three facts and the three steps say the policy and nothing more", () => {
    const facts = JSON.stringify(PRO_PACK_FACTS);
    assert.match(facts, new RegExp(`Valid for ${PRO_VALID_MONTHS} months`));
    assert.match(facts, new RegExp(`within ${REFUND_POLICY.fullWindowDays} days if you have used none of it\\. Up to day ${REFUND_POLICY.lastDay},`));
    for (const open of [true, false]) {
      const steps = proSteps(open);
      assert.deepEqual(steps.map((s) => s.tag).slice(0, 2), ["Free", "Free"]);
      assert.match(steps[2].tag, new RegExp(`from AED ${Math.min(...PACKS.map((p) => p.aed))}$`, "i"));
    }
    assert.match(proSteps(false)[2].tag, /^At launch/);
    assert.doesNotMatch(JSON.stringify(proSteps(true)), /launch|not on sale/i);
  });

  test("the price beside the promise is the recommended pack, and says when it starts", () => {
    const hero = PACKS.find((p) => p.id === HERO_PACK)!;
    assert.deepEqual(priceAnchor(), [`${tailorsIn(hero.credits)} fitted CVs`, `AED ${hero.aed} once`, "no subscription"]);
    assert.match(anchorLead(false), /at launch/);
    assert.doesNotMatch(anchorLead(true), /launch/);
    // Never the price alone: every place that draws it draws what comes before it.
    for (const f of components) {
      const src = noComments(read("components", "pro", f));
      if (src.includes("priceAnchor(")) assert.ok(src.includes("anchorLead(PRO_OPEN)"), f);
    }
  });

  test("the dashboard says one thing in the table, beside the preview and in the benefits", () => {
    const row = (open: boolean) => freeVsPro(open).find((r) => r.label.startsWith("Applications dashboard"))!;
    assert.match(String(row(false).free), /At launch, with a free account/);
    assert.match(String(row(false).pro), /At launch/);
    assert.match(dashboardNote(false), /opens when Pro does, and a free account will be enough/);
    assert.match(dashboardNote(true), /free account is enough/);
    assert.match(proBenefits(false).find((b) => b.id === "dashboard")!.body, /Opens at launch/);
    assert.doesNotMatch(proBenefits(true).map((b) => b.body).join(" "), /launch/);
    assert.deepEqual(freeVsPro(true), FREE_VS_PRO);
    // The column is "With any pack": no cell may promise more than the packs hold.
    assert.equal(FREE_VS_PRO.find((r) => r.label === "CV fitted to a job ad")!.pro, "Up to 3, 12 or 30, by pack");
    assert.equal(freeVsPro(false).filter((r, i) => r !== FREE_VS_PRO[i]).length, 1, "nothing else in the table moves");
    assert.doesNotMatch(noComments(read("components", "pro", "ProPage.tsx")), /The dashboard opens/);
  });

  test("spends, validity, refunds and the offer", () => {
    for (const s of PRO_SPENDS) assert.equal(s.credits, SPEND[s.id], s.id);
    // Not built, so not offered (pricing.ts, SPEND_ON_SALE).
    assert.ok(!PRO_SPENDS.some((s) => (s.id as string) === "premium_template"));
    // What has a switch of its own is said to come later until that switch is on.
    assert.deepEqual(PRO_SPENDS.filter((s) => s.later).map((s) => s.id), ["bullet_fix_session"]);
    // and stands apart from the price list, with no price beside it.
    assert.equal(PRO_SPEND_LATER, "Coming later");
    assert.deepEqual([proSpends(false).now.length, proSpends(false).later.map((s) => s.id), proSpends(true).now.length, proSpends(true).later.length], [4, ["bullet_fix_session"], 5, 0]);
    assert.match(read("components", "pro", "ProPage.tsx"), /proSpends\(PRO_FIXES_OPEN\)/);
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
      for (const open of [false, true]) assert.equal(launchOffer(none, now, open), null, "no date: nobody is told that an offer may come");
    }
    assert.equal(launchOffer("2027-01-10", now, true), launchOffer("2027-01-10", now));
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
    PRO_PACKS, PRO_SPENDS, FREE_VS_PRO, PRO_EXAMPLE, PRO_DASHBOARD, PRO_MOMENTS, PRO_MOMENT_SOON, PRO_THREADS, PRO_HERO_LOOM,
    PRO_NAV_LINE, PRO_HOME_TITLE, PRO_PACKS_TITLE, PRO_PACKS_SUB, PRO_PACK_FACTS, proSteps(true), proSteps(false), proBenefits(true), proBenefits(false), dashboardNote(true), dashboardNote(false),
    proFaqs(true), proFaqs(false), proStatus(true), proStatus(false),
  ]) + components.map((f) => noComments(read("components", "pro", f))).join("\n");

  test("no promise, no hurry, no claim about other buyers", () => {
    assert.doesNotMatch(all, /get hired|shortlisted|offer coming|land (the|a|your) job|guarantee|dream job|hurry|limited time|last chance|ends soon|act now|most popular|best value|thousands of|trusted by|\bresumes?\b/i);
    assert.doesNotMatch(all, /\bwas AED|<s>|<del>|line-through/i);
    assert.deepEqual({ ...PRO_HEADLINE }, { first: "One CV gets you seen.", second: "Pro fits it to each job." });
    // A pack holds a number of CVs: nothing says or suggests all of them (owner, 24 Dec 2026).
    assert.doesNotMatch(all.replace(PRO_EXAMPLE.before.title, ""), /\bevery job\b|unlimited|\bany job\b/i);
    // Only what is so for everybody: no loss, no count of others, no clock.
    assert.doesNotMatch(all, /miss out|don.t lose|losing|only \d+ left|people (are|have)|join \d|save \d|worth AED/i);
  });

  test("what Pro adds or finds is never said more surely than the tool can keep", () => {
    // lib/tailor/guards.ts lists what its checks cannot see, so no absolute.
    assert.doesNotMatch(all, /never adds|adds nothing|no added|cannot add/i);
    for (const open of [true, false]) assert.match(proFaqs(open).find((f) => /not true/.test(f.q))!.a, /built not to add .* AI can make mistakes/);
    // No sentence says what the person reading the CV will think.
    assert.doesNotMatch(JSON.stringify(PRO_MOMENTS), /(reader|recruiter|employer)s? (sees?|will|notices?)/i);
  });

  test("the free one is a tailored CV, never a job pack", () => {
    for (const [id, m] of Object.entries(PRO_MOMENTS)) {
      if (/job pack|cover letter/i.test(`${m.body} ${m.cta}`) && /blog|tool|page|index/.test(id)) assert.doesNotMatch(m.body, /Your first one is free/, id);
    }
    assert.match(PRO_MOMENTS.blog_letter.body, /first tailored CV is free/);
  });

  test("a word shown as missing is one the real tool reports", () => {
    const cv = { headline: "Agent", summary: "", roles: [{ id: "r1", title: "Agent", company: "", period: "", bullets: ["Answered phone calls."] }], skills: ["Excel"], certifications: [], visaStatus: "", availability: "" };
    const ask = (missing: string[]) => readTailorReply({ content: [{ type: "text", text: JSON.stringify({ summary: "", bullets: [], skillOrder: [], missing }) }] }, { cv, jobText: "An ad" } as never);
    for (const word of [PRO_HERO_LOOM.missing.ask, PRO_EXAMPLE.notAdded]) {
      const reply = ask([word]);
      assert.deepEqual(reply.kind === "plan" && reply.plan.missing, [word]);
    }
    // The first draft showed a language, which tailoring never reports.
    const language = ask(["Arabic"]);
    assert.ok(language.kind !== "plan" || language.plan.missing.length === 0);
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
      new Set([...side.bullets].flatMap((l) => markAdWords(l, ad.asks)).filter((p) => p.hit).map((p) => p.text.toLowerCase())).size;
    assert.ok(hits(after) > hits(before), `${hits(after)} > ${hits(before)}`);
    assert.equal(markAdWords(after.bullets[0], ad.asks).map((p) => p.text).join(""), after.bullets[0]);
  });

  test("every small example obeys them too, holds no figure and names nobody real", () => {
    const pairs = [...Object.values(PRO_THREADS), ...PRO_HERO_LOOM.lines];
    for (const t of pairs) {
      assert.deepEqual(guardsFailed(checkRewrite(t.after, t.before, t.before, t.before)), [], t.after);
      assert.ok(!isCosmeticRewrite(t.before, t.after), t.after);
      const lit = (line: string) => markAdWords(line, [t.ask]).some((p) => p.hit);
      assert.ok(lit(t.after) && !lit(t.before), `"${t.ask}" is lit after and not before`);
      assert.doesNotMatch(JSON.stringify(t), /\d/, t.ask);
    }
    assert.deepEqual(realOrganisationsIn(JSON.stringify(pairs)), []);
    // The word that is left out is on no line, and the picture says it is left out.
    assert.ok(!PRO_HERO_LOOM.lines.some((l) => l.after.includes(PRO_HERO_LOOM.missing.ask)));
    assert.deepEqual([...PRO_HERO_LOOM.asks].sort(), [...PRO_HERO_LOOM.lines.map((l) => l.ask), PRO_HERO_LOOM.missing.ask].sort());
    // Said to be made up wherever one is drawn.
    assert.match(PRO_HERO_LOOM.label, /made-up/i);
    assert.match(read("components", "pro", "ProThreadLine.tsx"), /Made-up example/);
    assert.match(read("components", "pro", "ProPage.tsx"), /\{PRO_EXAMPLE\.label\}/);
  });

  test("the pictures move only for a person who has not asked for less motion", () => {
    const css = read("components", "pro", "pro.module.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const at = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    let depth = 0;
    let end = css.indexOf("{", at);
    do {
      if (css[end] === "{") depth++;
      if (css[end] === "}") depth--;
      end++;
    } while (depth > 0);
    assert.doesNotMatch(css.slice(0, at) + css.slice(end), /animation|clip-path: inset\(-10% 100%(?! -10% 0\); \} to)/);
    assert.doesNotMatch(css, /infinite/);
  });

  test("the small movements: seven names, still for a person who asked for less motion, and none runs by itself for ever", () => {
    const css = read("components", "motion", "motion.css").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
    let out = "";
    let rest = css;
    for (let at; (at = rest.indexOf("@media (prefers-reduced-motion: no-preference)")) >= 0; ) {
      out += rest.slice(0, at);
      let depth = 0;
      let end = rest.indexOf("{", at);
      do {
        if (rest[end] === "{") depth++;
        if (rest[end] === "}") depth--;
        end++;
      } while (depth > 0);
      rest = rest.slice(end);
    }
    assert.doesNotMatch(out + rest, /\banimation|\btransition\s*:/);
    assert.doesNotMatch(css, /infinite|\b(width|height|top|left|margin)\s+var\(--mi/);
    for (const name of ["relay", "pen", "cross", "trace", "tick", "fill", "hop-a"]) assert.ok(css.includes(`.mi-${name}`), name);
    assert.match(read("app", "globals.css"), /@import "\.\.\/components\/motion\/motion\.css"/);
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
    // The free builder and the checker draw these: no price list comes with them.
    for (const f of [["components", "pro", "ProCard.tsx"], ["components", "pro", "ProThreadLine.tsx"], ["components", "pro", "ProPill.tsx"], ["components", "pro", "ProName.tsx"], ["components", "pro", "ProLink.tsx"], ["components", "pro", "ProSeen.tsx"], ["lib", "pro", "moments.ts"], ["lib", "pro", "threads.ts"], ["lib", "pro", "words.ts"], ["lib", "pro", "track.ts"]]) {
      assert.doesNotMatch(read(...f), /from "[^"]*\/content"/, f.join("/"));
    }
    assert.equal(fromWords, markAdWords);
  });

  test("the builder says it once, on the Review step, under the downloads", () => {
    const dir = path.join(process.cwd(), "components", "builder");
    const files = (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx"));
    const users = files.filter((f) => /\/pro\/Pro|href="\/pro"/.test(fs.readFileSync(path.join(dir, f), "utf8"))).map((f) => path.basename(f)).sort();
    assert.deepEqual(users, ["DownloadSupportCard.tsx", "ReviewStep.tsx"]);
    const review = read("components", "builder", "steps", "ReviewStep.tsx");
    assert.ok(review.indexOf('<ProCard id="review_step"') > review.indexOf("Message the recruiter on LinkedIn"));
    assert.equal((review.match(/<ProCard/g) ?? []).length, 1);
    assert.match(review, /<ProCard id="review_step" variant="quiet" \/>/);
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

  test("each sends the surface and the kind of page and nothing else; an unknown surface sends nothing", () => {
    for (const s of PRO_SURFACES) trackProCta(s);
    assert.deepEqual(sent(), PRO_SURFACES.map((surface) => ({ event: "pro_cta_click", surface, page_type: "other" })));
    layer.length = 0;
    g.window = { dataLayer: layer, location: { pathname: "/resume-checker/report/a1b2c3", href: "https://x.ae/resume-checker/report/a1b2c3?email=a@b.ae" } };
    trackProView("pro_hero");
    trackProView("pro_hero");
    assert.deepEqual(sent(), [{ event: "pro_view", surface: "pro_hero", page_type: "checker_report" }]);
    layer.length = 0;
    trackProCta("https://x.ae/?email=a@b.ae" as ProSurface);
    trackProView("anything" as ProSurface);
    assert.equal(layer.length, 0);
  });

  test("the kind of page is one word from a closed list, never a piece of the address", () => {
    for (const [p, type] of [
      ["/", "home"], ["/pro", "pro"], ["/pro/", "pro"], ["/templates", "templates"], ["/cv-examples-uae", "examples"], ["/cv-examples-uae/nurse", "example_role"],
      ["/jd-match", "jd_match"], ["/resume-checker", "checker"], ["/free-cv-maker-dubai", "cv_maker"], ["/uae-job-ads-study", "study"], ["/gratuity-calculator", "tool"],
      ["/blog", "blog_index"], ["/blog/nursing-cv-uae", "blog"], ["/cover-letter", "cover_letter"], ["/linkedin-message", "linkedin_message"], ["/builder", "builder"],
      ["/about", "other"], ["", "other"], ["/sana@example.com", "other"], ["//", "home"],
    ]) assert.equal(proPageType(p), type, p);
    assert.equal(new Set(PRO_PAGE_TYPES).size, PRO_PAGE_TYPES.length);
    const dictionary = read("docs", "analytics-events.md");
    for (const t of PRO_PAGE_TYPES) assert.ok(dictionary.includes(`\`${t}\``), t);
    assert.match(read("lib", "analytics.ts"), /"page_type"/);
  });

  test("the names are sent from one file, and every surface is in the dictionary", () => {
    const dictionary = read("docs", "analytics-events.md");
    for (const s of PRO_SURFACES) assert.ok(dictionary.includes(`\`${s}\``), s);
    for (const f of components) assert.doesNotMatch(noComments(read("components", "pro", f)), /"pro_view"|"pro_cta_click"|\btrack\(/, f);
    for (const [id, m] of Object.entries(PRO_MOMENTS)) assert.ok((PRO_SURFACES as readonly string[]).includes("surface" in m ? m.surface : id), id);
  });
});
