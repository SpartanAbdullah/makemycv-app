// Free tools 6C smoke (2026-12-20).
//
// On a laptop-sized and a 390px screen, with no CV in the browser:
//   cover letter   a letter from a typed summary: what is sent (no contact
//                  details, nothing made up), the notice, copy, download,
//                  the build / check pair, and "Build my CV with this";
//   JD Match       the landing on one screen, the made-up example (nothing
//                  sent), pasted CV text read in the browser and reviewed,
//                  a file through the builder's import and back again with
//                  the ad still in the box, copy result and the pair;
//   LinkedIn       build and import at the same weight when there is no CV;
//   links          every link on the four tool pages answers 200;
//   addresses      nothing typed is ever in an address or an analytics event.
// The AI routes are answered by this script; analytics hosts are blocked.
//
//   npm run build, next start, SMOKE_BASE=http://localhost:3273 npm run smoke:tools
// SMOKE_SHOTS=<folder> keeps pictures. SMOKE_LINKS=off skips links to www.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3273";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const failures = [];
const check = (cond, label, detail) => {
  if (cond) console.log(`PASS  ${label}`);
  else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
  }
};
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");
async function axe(page, label) {
  await page.addScriptTag({ path: axePath });
  const serious = await page.evaluate(async () => (await window.axe.run({ exclude: [["[inert]"], [".cv-print"]] }, { resultTypes: ["violations"] })).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} ${v.nodes[0]?.target}`));
  check(serious.length === 0, `axe ${label}: nothing serious or critical`, serious.join("; "));
}

const ABOUT = "I am an accountant with six years in trading companies in Sharjah. I do month-end close, VAT returns and bank reconciliation. Reach me on sana.k@example.com or 050 123 4567.";
const AD = "Accountant for a trading group. You will handle accounts payable, bank reconciliation and VAT returns in SAP. ACCA is an advantage.";
const REQUIREMENTS = { jobTitle: "Accountant", hardSkills: ["accounts payable", "bank reconciliation", "VAT returns"], tools: ["SAP"], certifications: ["ACCA"], softSkills: [], keywords: [] };
const CV_TEXT = fs.readFileSync(path.join(process.cwd(), "__fixtures__", "clean-single-column.txt"), "utf8");
const TYPED = ["sana.k@example.com", "050 123 4567", "six years in trading", "Example Trading", "accounts payable, bank reconciliation"];

async function newContext(viewport) {
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600, permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.route(
    /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/,
    (route) => route.abort("blockedbyclient"),
  );
  const sent = { letter: [], jd: [], api: [] };
  const outgoing = [];
  sent.outgoing = outgoing;
  const urls = [];
  ctx.on("request", (r) => {
    const u = r.url();
    if (r.isNavigationRequest()) urls.push(u);
    // Only OUR routes count. The error-reporting host has "/api/" in its own
    // address and is blocked above: a blocked attempt to it is not a call to us.
    // One of ours is set apart: with accounts on, the page asks
    // GET /api/account "who is signed in?". A bare GET, no query, no body: it
    // carries nothing typed (the check after "nothing is sent while typing"
    // reads every request for that).
    const own = new URL(u).origin === new URL(BASE).origin && new URL(u).pathname.startsWith("/api/");
    const signInQuestion = r.method() === "GET" && new URL(u).pathname === "/api/account" && new URL(u).search === "" && !r.postData();
    if (own && !signInQuestion) sent.api.push(u);
    // Everything that tried to leave, to any host, with what it carried.
    outgoing.push({ url: u, body: r.postData() ?? "" });
  });
  await ctx.route("**/api/cover-letter", async (route) => {
    sent.letter.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ letter: "Dear Hiring Manager,\n\nI am writing about the Senior Accountant role.\n\nKind regards,\nSana" }) });
  });
  await ctx.route("**/api/jd-match", async (route) => {
    sent.jd.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ requirements: REQUIREMENTS }) });
  });
  await ctx.addInitScript(() => {
    const KEY = "__smoke_events";
    const keep = (e) => {
      try {
        if (!e || typeof e !== "object" || Array.isArray(e) || typeof e.event !== "string") return;
        const all = JSON.parse(sessionStorage.getItem(KEY) || "[]");
        all.push(Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
        sessionStorage.setItem(KEY, JSON.stringify(all));
      } catch {}
    };
    const dl = (window.dataLayer = window.dataLayer || []);
    const push = dl.push.bind(dl);
    dl.push = (...items) => {
      items.forEach(keep);
      return push(...items);
    };
  });
  return { ctx, sent, urls };
}
const events = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));
const clean = async (page, urls, name) => {
  const ev = JSON.stringify(await events(page));
  check(!TYPED.some((t) => ev.includes(t)), `${name}: nothing typed is in any analytics event`);
  const addresses = urls.concat(page.url()).map((u) => decodeURIComponent(u)).join("\n");
  check(!TYPED.some((t) => addresses.includes(t)) && !/accountant/i.test(addresses), `${name}: nothing typed is in any address`, addresses.slice(0, 300));
  const ids = (await events(page)).filter((e) => e.event === "cta_click");
  check(ids.every((e) => /^[a-z0-9_]+$/.test(e.cta_id ?? "") && /^[a-z0-9_]+$/.test(e.cta_location ?? "")), `${name}: every cta_click is an id and a place`, ids.slice(0, 3));
};

async function coverLetter(viewport, name) {
  const { ctx, sent, urls } = await newContext(viewport);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/cover-letter`, { waitUntil: "networkidle" });
  const card = page.getByTestId("cover-letter-standalone");
  await card.waitFor({ timeout: 30000 });
  const write = page.getByRole("button", { name: "Write my cover letter" });
  await page.getByLabel(/^Company/).fill("Example Trading LLC");
  await page.getByLabel(/^Job title/).first().fill("Senior Accountant");
  check(await write.isDisabled(), `${name}: with no summary the letter cannot be asked for`);
  await page.getByLabel(/^About you/).fill("I am an accountant.");
  check((await card.textContent()).includes("A little more, please") && (await write.isDisabled()), `${name}: a one-line summary gets a gentle "a little more"`);
  await page.getByLabel(/^First name/).fill("Sana");
  await page.getByLabel(/current or latest job title/).fill("Accountant");
  await page.getByLabel(/^About you/).fill(ABOUT);
  check(await write.isEnabled(), `${name}: with a few sentences it can`);
  const notice = await page.getByTestId("standalone-disclosure").textContent();
  check(notice.includes("the first name, the job title and the summary you typed here") && notice.includes("removed from your summary before it is sent"), `${name}: the notice above the button says what is sent`);
  check(sent.api.length === 0, `${name}: nothing is sent while typing`);
  // Proof, not a count: no request to ANY host, blocked or not, carries what was typed.
  check(!sent.outgoing.some((o) => ["Sana", ...TYPED].some((t) => (decodeURIComponent(o.url) + o.body).includes(t))), `${name}: nothing typed is in any request to any host while typing`, sent.outgoing.map((o) => o.url));
  await shot(page, `6c-${name}-1-cover-letter-form`);
  await write.click();
  await page.getByLabel("Your cover letter").waitFor({ timeout: 15000 });
  const body = sent.letter[0];
  const raw = JSON.stringify(body);
  check(sent.letter.length === 1 && !raw.includes("sana.k@example.com") && !raw.includes("050 123 4567"), `${name}: the email address and phone number are not sent`);
  check(body.cv.latestRole === null && body.cv.skills.length === 0 && body.cv.visaStatus === "" && body.cv.firstName === "Sana" && body.cv.headline === "Accountant", `${name}: only the three boxes are sent; no role, skill or visa status is made up`);
  await page.getByRole("button", { name: "Copy text" }).click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check(clip.startsWith("Dear Hiring Manager"), `${name}: the letter can be copied`);
  check(await page.getByRole("button", { name: "Download as Word" }).isEnabled(), `${name}: and downloaded as Word`);
  const pair = page.getByTestId("build-check-pair");
  const links = await pair.locator("a").evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute("href"), Math.round(a.getBoundingClientRect().height)]));
  check(links.length === 2 && links[0][1] === "/builder" && links[1][1] === "/resume-checker" && links[0][2] === links[1][2], `${name}: the page ends with Build my CV and Check my CV at the same weight`, links);
  await pair.scrollIntoViewIfNeeded();
  await shot(page, `6c-${name}-2-cover-letter-result`);
  await axe(page, `cover letter (${name})`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(overflow <= 0, `${name}: no sideways scroll`, `${overflow}px`);
  // Carry to the builder: empty fields only, said in a toast with Undo.
  await page.getByTestId("standalone-build").click();
  await page.waitForURL(/\/builder/, { timeout: 15000 });
  await page.waitForTimeout(1500);
  const personal = await page.evaluate(() => JSON.parse(localStorage.getItem("makemycv:data") || "{}").personal ?? {});
  check(personal.firstName === "Sana" && personal.headline === "Accountant" && (personal.summary ?? "").startsWith("I am an accountant with six years") && !(personal.summary ?? "").includes("example.com"), `${name}: "Build my CV with this" fills the empty first name, headline and summary`, personal);
  check((await page.locator(".ff-toaster").getByText(/Added from your cover letter page/).count()) === 1 && (await page.locator(".ff-toaster").getByRole("button", { name: "Undo" }).count()) === 1, `${name}: a toast says what was added, with Undo`);
  await clean(page, urls, name);
  await ctx.close();
}

async function jdMatch(viewport, name) {
  const { ctx, sent, urls } = await newContext(viewport);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/jd-match`, { waitUntil: "networkidle" });
  const landing = page.getByTestId("jd-landing");
  await landing.waitFor({ timeout: 30000 });
  const text = await landing.innerText();
  check(/Paste the ad/.test(text) && /Add your CV/.test(text) && /See which of the ad's words/.test(text), `${name}: the landing says what the tool does in three lines`);
  const fold = await page.evaluate(() => ["jd-landing-ad", null].length && ["jd-landing-upload", "jd-landing-paste", "jd-landing-build"].map((id) => Math.round(document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().bottom)));
  check(fold.every((b) => b <= viewport.height), `${name}: the ad box and the three ways to bring a CV are on one screen`, { fold, height: viewport.height });
  await shot(page, `6c-${name}-3-jd-landing`);

  // The example: made up, and nothing is sent.
  await page.getByTestId("jd-sample-toggle").click();
  const sample = page.getByTestId("jd-sample");
  await sample.waitFor();
  const marks = await page.getByTestId("jd-sample-text").locator("mark").evaluateAll((ms) => ms.map((m) => m.getAttribute("data-heat")));
  check((await sample.textContent()).includes("the job ad and the CV are made up") && marks.includes("matched") && marks.includes("missing"), `${name}: the example is labelled made up and marks found and not-found words`, marks);
  check(sent.api.length === 0, `${name}: the example sends nothing`);
  await sample.scrollIntoViewIfNeeded();
  await shot(page, `6c-${name}-4-jd-sample`);
  await page.getByTestId("jd-sample-use").click();
  check((await page.locator("#jd-landing-ad").inputValue()).includes("made-up company"), `${name}: the made-up ad can be put in the box to try`);
  await page.locator("#jd-landing-ad").fill(AD);

  // Pasted CV text: read here, reviewed, then the tool opens with the ad.
  await page.getByTestId("jd-landing-paste").click();
  await page.locator("#jd-landing-cv").fill("Sana Khan, accountant");
  await page.getByTestId("jd-landing-read").click();
  check((await page.locator("#jd-landing-cv-note").textContent()).includes("too short"), `${name}: a line of text is not taken for a CV`);
  await page.locator("#jd-landing-cv").fill(CV_TEXT);
  await page.getByTestId("jd-landing-read").click();
  const review = page.getByRole("dialog", { name: /Import from/ });
  await review.waitFor({ timeout: 20000 });
  check(sent.api.length === 0, `${name}: the pasted CV is read in the browser, nothing is sent`);
  await shot(page, `6c-${name}-5-jd-review`);
  await review.getByRole("button", { name: /^Import/ }).click();
  const box = page.getByPlaceholder("Paste the full job description here…");
  await box.waitFor({ timeout: 15000 });
  check((await box.inputValue()) === AD, `${name}: after the review JD Match opens with the CV and the ad still in the box`);
  await page.getByRole("button", { name: "Find my gaps" }).click();
  const end = page.getByTestId("jd-result-end");
  await end.waitFor({ timeout: 15000 });
  check(sent.jd.length === 1 && JSON.stringify(Object.keys(sent.jd[0])) === JSON.stringify(["jobText"]), `${name}: only the ad's text is sent to be read`);
  await page.getByTestId("jd-copy-result").click();
  const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, "\n");
  check(clip.startsWith("JD Match: Accountant\nMy CV shows ") && !clip.includes("%"), `${name}: the result can be copied, with no percentage`, clip.slice(0, 120));
  const links = await end.getByTestId("build-check-pair").locator("a").evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute("href")]));
  check(JSON.stringify(links) === JSON.stringify([["Open my CV", "/builder"], ["Check my CV", "/resume-checker"]]), `${name}: the result ends with Open my CV and Check my CV`, links);
  await end.scrollIntoViewIfNeeded();
  await shot(page, `6c-${name}-6-jd-result-end`);
  await clean(page, urls, name);
  await ctx.close();

  // A file: through the builder's import, and back.
  const second = await newContext(viewport);
  const p2 = await second.ctx.newPage();
  await p2.goto(`${BASE}/jd-match`, { waitUntil: "networkidle" });
  await p2.getByTestId("jd-landing").waitFor({ timeout: 30000 });
  await p2.locator("#jd-landing-ad").fill(AD);
  await p2.getByTestId("jd-landing-upload").click();
  await p2.waitForURL(/\/builder\?import=1|\/builder/, { timeout: 15000 });
  const marksNow = await p2.evaluate(() => [sessionStorage.getItem("makemycv:jdReturn"), Boolean(sessionStorage.getItem("makemycv:jdCarry"))]);
  check(marksNow[0] === "1" && marksNow[1], `${name}: "Upload my CV" opens the builder's import and JD Match waits`, marksNow);
  const importBtn = p2.getByRole("button", { name: /Import existing CV|Import my CV|Choose your CV file to import/ }).first();
  await importBtn.waitFor({ timeout: 20000 });
  const chooser = p2.waitForEvent("filechooser", { timeout: 6000 }).catch(() => null);
  await importBtn.click();
  const fc = await chooser;
  if (fc) {
    await fc.setFiles(path.join(process.cwd(), "__fixtures__", "import", "plain-helvetica-cv.pdf"));
    const rev = p2.getByRole("dialog", { name: /Import from/ });
    await rev.waitFor({ timeout: 30000 });
    await rev.getByRole("button", { name: /^Import/ }).click();
    const back = await p2.waitForURL(/\/jd-match/, { timeout: 15000 }).then(() => true).catch(() => false);
    check(back, `${name}: after the import the person is brought back to JD Match`, p2.url());
    const box2 = p2.getByPlaceholder("Paste the full job description here…");
    await box2.waitFor({ timeout: 15000 }).catch(() => {});
    check((await box2.inputValue().catch(() => "")) === AD, `${name}: with the ad still in the box`);
    check((await p2.evaluate(() => sessionStorage.getItem("makemycv:jdReturn"))) === null, `${name}: the mark is read once`);
  } else check(false, `${name}: the builder's file chooser opened`);
  await clean(p2, second.urls, `${name} (file)`);
  await second.ctx.close();
}

async function linkedin(viewport, name) {
  const { ctx } = await newContext(viewport);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/linkedin-message`, { waitUntil: "networkidle" });
  const build = page.getByRole("button", { name: "Build my UAE CV — free" });
  await build.waitFor({ timeout: 30000 });
  const sizes = await page.getByRole("button", { name: /^(Build my UAE CV — free|Import my CV)$/ }).evaluateAll((bs) => bs.map((b) => [b.textContent.trim(), Math.round(b.getBoundingClientRect().height), getComputedStyle(b).backgroundColor]));
  check(sizes.length === 2 && sizes[0][1] === sizes[1][1] && sizes[0][2] === sizes[1][2], `${name}: LinkedIn message with no CV offers Build and Import at the same weight`, sizes);
  await ctx.close();
}

async function linksOk() {
  const { ctx } = await newContext({ width: 1280, height: 800 });
  const page = await ctx.newPage();
  const seen = new Map();
  for (const route of ["/cover-letter", "/linkedin-message", "/jd-match", "/resume-checker", "/builder"]) {
    const res = await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
    check(res?.status() === 200, `links: ${route} answers 200`, String(res?.status()));
    const hrefs = await page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => /^https?:/.test(h)));
    for (const h of hrefs) if (!seen.has(h.split("#")[0])) seen.set(h.split("#")[0], route);
  }
  let checked = 0;
  for (const [href, from] of seen) {
    const local = href.startsWith(BASE);
    const ours = /^https:\/\/(www\.|app\.)?makemycv\.ae/.test(href);
    if (!local && (!ours || process.env.SMOKE_LINKS === "off")) continue;
    const res = await ctx.request.get(href, { maxRedirects: 5, timeout: 20000 }).catch(() => null);
    checked++;
    if (!res || res.status() !== 200) check(false, `links: ${href} (on ${from}) answers 200`, String(res?.status()));
  }
  check(checked > 5, `links: ${checked} links on the tool pages were followed, each to a 200`);
  await ctx.close();
}

for (const [viewport, size] of [[{ width: 1280, height: 800 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const [fn, label] of [[coverLetter, "cover-letter"], [jdMatch, "jd-match"], [linkedin, "linkedin"]]) {
    try {
      await fn(viewport, `${label}-${size}`);
    } catch (err) {
      check(false, `${label} (${size}) ran to the end`, String(err).split("\n").slice(0, 3).join(" | "));
    }
  }
}
try {
  await linksOk();
} catch (err) {
  check(false, "links ran to the end", String(err).split("\n")[0]);
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll 6C checks passed.");
process.exit(failures.length ? 1 : 0);
