// The MakeMyCV Pro member state (2026-12-23), app and www, 1280 and 390 px.
//
// WHAT IS REAL. Part 1 goes through the app's own routes against the stand-in
// database (scripts/mock-account-backend.mjs): sign in by code, a payment and
// a credit line written there, then GET /api/member as www's browser would.
// Part 2 checks the SCREENS, with /api/account, /api/credits and /api/member
// answered by this script. No real account, payment or provider is touched.
//
//   npx tsc -p tsconfig.test.json && node scripts/mock-account-backend.mjs   (:4546)
//   NEXT_PUBLIC_APPLICATION_PACK=1 NEXT_PUBLIC_PRO_ACCOUNTS=1 NEXT_PUBLIC_KARAK_CREDITS=1 npm run build
//   SUPABASE_URL=http://localhost:4546 SUPABASE_SERVICE_ROLE_KEY=smoke RESEND_API_URL=http://localhost:4546
//     RESEND_API_KEY=smoke PAYMENTS_MODE=test next start -p 3412       (never the real .env.local)
//   the site: NEXT_PUBLIC_PRO_OPEN=1 npm run build, next start -p 3411
//   SMOKE_BASE=http://localhost:3412 SMOKE_SITE=http://localhost:3411 npm run smoke:member
//
// SMOKE_OPEN=0: builds as in production today (nothing on sale). Then nobody
// is ever asked about and every pill is the visitor's. SMOKE_SHOTS=<folder>
// keeps pictures. SMOKE_REPORT_BASE + the report store add the checker report.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const APP = process.env.SMOKE_BASE ?? "http://localhost:3412";
const SITE = process.env.SMOKE_SITE ?? "";
const REPORT = process.env.SMOKE_REPORT_BASE ?? "";
const MOCK = process.env.SMOKE_BACKEND ?? "http://localhost:4546";
const OPEN = process.env.SMOKE_OPEN !== "0";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const AXE = fs.readFileSync(path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js"), "utf8");
const EMAIL = "sample.person@example.com";
const ASK = /\/api\/member$/;
let passed = 0;
const failures = [];
const check = (ok, label, detail) => {
  if (ok) {
    passed++;
    console.log(`PASS  ${label}`);
  } else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail === undefined ? "" : ` - ${JSON.stringify(detail)}`}`);
  }
};

// ── 1. The server, for real ──────────────────────────────────────────────
async function server() {
  const from = `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const post = (url, body, cookie) => fetch(`${APP}${url}`, { method: "POST", headers: { "content-type": "application/json", origin: APP, "x-forwarded-for": from, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
  const db = (table, row) => fetch(`${MOCK}/rest/v1/${table}`, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer smoke", prefer: "return=representation" }, body: JSON.stringify(row) }).then((r) => r.json()).then((r) => (Array.isArray(r) ? r[0] : r));
  const www = "https://www.makemycv.ae";
  const ask = async (cookie, origin = www) => {
    const r = await fetch(`${APP}/api/member`, { headers: { origin, ...(cookie ? { cookie } : {}) } });
    return { status: r.status, body: await r.json().catch(() => null), allow: r.headers.get("access-control-allow-origin"), creds: r.headers.get("access-control-allow-credentials"), cache: r.headers.get("cache-control"), vary: r.headers.get("vary"), set: r.headers.get("set-cookie") };
  };
  const none = JSON.stringify({ member: "none", credits: 0 });

  let a = await ask(null);
  check(a.status === 200 && JSON.stringify(a.body) === none && a.allow === www && a.creds === "true" && /no-store/.test(a.cache ?? "") && /origin/i.test(a.vary ?? ""), "server: a visitor is not a member; www may read the answer; nothing is cached", a);
  for (const bad of ["https://evil.example", "https://www.makemycv.ae.evil.example", "http://www.makemycv.ae", "null"]) {
    a = await ask(null, bad);
    check(a.allow === null && a.creds === null, `server: ${bad} may not read it`, a);
  }
  a = await ask("mmcv_session=made-up-token");
  check(a.status === 200 && JSON.stringify(a.body) === none, "server: a made-up session is nobody", a);

  const email = `member.${Date.now()}@example.com`;
  await post("/api/account/code", { email });
  const mail = (await (await fetch(`${MOCK}/__emails`)).json()).filter((m) => JSON.stringify(m.to).includes(email)).pop();
  const code = /\b(\d{6})\b/.exec(mail?.subject ?? "")?.[1];
  const verified = await post("/api/account/verify", { email, code });
  const cookie = (verified.headers.get("set-cookie") ?? "").split(";")[0];
  check(cookie.startsWith("mmcv_session="), "server: signed in by the emailed code");
  a = await ask(cookie);
  check(JSON.stringify(a.body) === none, "server: signed in and has bought nothing: not a member", a);

  const user = (await (await fetch(`${MOCK}/__tables`)).json()).pro_users.find((u) => u.email === email).id;
  const line = (delta, reason, ref, expires = null) => db("pro_credit_ledger", { user_id: user, delta, reason, ref, expires_at: expires });
  const year = new Date(Date.now() + 365 * 86_400_000).toISOString();
  await line(500, "grant", `grant:${user}`);
  a = await ask(cookie);
  check(JSON.stringify(a.body) === none, "server: goodwill credits do not make a member", a);
  const payment = (status, test) => db("pro_payments", { user_id: user, provider: "ziina", pack_id: "starter", credits: 3000, amount_minor: 2900, currency: "AED", status, test, provider_ref: `pi_${status}_${test}_${user}` });
  const refunded = await payment("refunded", true);
  await line(3000, "purchase", `pay:${refunded.id}`, year);
  a = await ask(cookie);
  check(JSON.stringify(a.body) === none, "server: a refunded pack does not make a member", a);
  const paid = await payment("paid", true);
  await line(3000, "purchase", `pay:${paid.id}`, year);
  a = await ask(cookie);
  check(a.body?.member === "active" && a.body.credits === 6500 && Object.keys(a.body).length === 2, "server: a paid pack does, and the answer is a word and a number", a);
  check(a.set === null && !JSON.stringify(a).includes(email), "server: it sets no cookie and names nobody");
  const credits = await (await fetch(`${APP}/api/credits`, { headers: { cookie } })).json();
  check(credits.member === "active" && credits.balance === 6500, "server: the credits page is told the same", credits);
  await line(-6500, "spend", `spend:gen-smoke-${user}`);
  a = await ask(cookie);
  check(a.body?.member === "empty" && a.body.credits === 0, "server: all used: 'empty'", a);
  await post("/api/account/sign-out", {}, cookie);
  a = await ask(cookie);
  check(JSON.stringify(a.body) === none, "server: signed out, the old cookie is nobody again", a);
}

// ── 2. The screens ───────────────────────────────────────────────────────
const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const STATES = {
  visitor: { signedIn: false, member: "none", balance: 0 },
  signedin: { signedIn: true, member: "none", balance: 0 },
  active: { signedIn: true, member: "active", balance: 11000 },
  empty: { signedIn: true, member: "empty", balance: 0 },
};
/** Just back from paying for the middle pack: for the screen after a payment only, not one of the states every screen is drawn in. */
const BOUGHT = { signedIn: true, member: "active", balance: 12000, nextExpiry: { credits: 12000, days: 365 }, lastPayment: { state: "paid", packId: "job_hunter", credits: 12000, fresh: true } };
/** Words that would make a purchase sound like a tip (owner, 24 Dec 2026). */
const TIPPY = /back(s|ing|ed)? (us|MakeMyCV|the)|support(s|ing)? (us|MakeMyCV|the|our)|\btips?\b|donat|thank|(your|the|kind) support|helps? (us|cover|keep|pay)|keep(s|ing)? [^.]{0,30}\bfree\b|free stays free/i;
/** Pages that called themselves quiet before they had loaded. */
const early = [];
async function open(width, state, { slow = 0, reduced = false, consent = true, touch = width < 640 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 640 ? 800 : 860 }, reducedMotion: reduced ? "reduce" : "no-preference", hasTouch: touch });
  if (consent) await ctx.addCookies([APP, SITE, REPORT].filter(Boolean).map((url) => ({ name: "mmcv_consent", value: "denied", url })));
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts|_vercel/, (r) => r.abort());
  const asked = [];
  await ctx.route(ASK, async (r) => {
    asked.push(r.request().headers().origin ?? new URL(r.request().url()).origin);
    if (slow) await new Promise((ok) => setTimeout(ok, slow));
    const origin = r.request().headers().origin;
    const headers = origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {};
    if (state.down) return r.fulfill({ status: 500, headers, json: { error: "server_error" } }).catch(() => {});
    return r.fulfill({ headers, json: { member: state.member, credits: state.balance } }).catch(() => {});
  });
  await ctx.route("**/api/account", (r) => r.fulfill({ json: state.signedIn ? { signedIn: true, email: EMAIL, credits: state.balance } : { signedIn: false } }));
  await ctx.route("**/api/account/applications**", (r) => r.fulfill({ json: { applications: [] } }));
  await ctx.route("**/api/account/tracking**", (r) => r.fulfill({ json: { tracking: [] } }));
  await ctx.route("**/api/credits/activity**", (r) => r.fulfill({ json: { activity: [] } }));
  await ctx.route(/\/api\/credits(\?full=1)?$/, (r) => r.fulfill({ json: state.signedIn ? { signedIn: true, test: true, paused: false, balance: state.balance, member: state.member, nextExpiry: state.nextExpiry ?? null, lastPayment: state.lastPayment ?? null, providers: ["ziina"] } : { signedIn: false, test: true, providers: ["ziina"] } }));
  const page = await ctx.newPage();
  // "networkidle" can come before the page has finished loading when the computer is busy: then there are no styles yet and
  // nothing has asked the server. Wait for the load itself, and for the quiet after it.
  const go = page.goto.bind(page);
  page.goto = async (url, options) => {
    const answer = await go(url, options);
    if (options?.waitUntil === "networkidle" && (await page.evaluate(() => document.readyState)) !== "complete") {
      early.push(new URL(url).pathname);
      await page.waitForLoadState("load");
      await page.waitForTimeout(700);
    }
    return answer;
  };
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // Every look the first visible pill of the page has had, from the first paint on.
  await page.addInitScript(() => {
    window.__looks = [];
    const read = () => {
      const pill = [...document.querySelectorAll("[data-pro-link='nav']")].find((e) => e.getBoundingClientRect().width > 0);
      const look = pill ? (pill.dataset.member ?? "none") : "no pill";
      if (window.__looks.at(-1) !== look) window.__looks.push(look);
      requestAnimationFrame(read);
    };
    requestAnimationFrame(read);
  });
  return { ctx, page, errors, asked };
}
const shot = async (page, name, clip) => SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`), ...(clip ? { clip } : {}) });
const axe = async (page, label) => {
  await page.evaluate(AXE);
  const bad = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.filter((v) => ["serious", "critical"].includes(v.impact)).map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary?.slice(0, 160)}`));
  check(bad.length === 0, `${label}: axe finds nothing serious`, bad);
};
const NAVY = "rgb(27, 42, 74)";
const DEEP = "rgb(19, 31, 56)";
/** What the visible Pro pill in a header looks like, says and does. */
const pillOf = (page) =>
  page.evaluate(() => {
    const seen = [...document.querySelectorAll("[data-pro-link='nav']")].filter((e) => e.getBoundingClientRect().width > 0);
    const a = seen[0];
    if (!a) return null;
    const face = a.querySelector("[class*='pill']");
    const css = getComputedStyle(face);
    const svg = face.querySelector("svg");
    const shown = [...face.querySelectorAll("b, span")].filter((e) => e.getBoundingClientRect().width > 2).map((e) => e.textContent.trim()).filter(Boolean);
    const r = a.getBoundingClientRect(), f = face.getBoundingClientRect(), v = svg?.getBoundingClientRect();
    const clone = a.cloneNode(true);
    clone.querySelectorAll("[aria-hidden='true']").forEach((e) => e.remove());
    return { count: seen.length, href: a.getAttribute("href"), target: a.getAttribute("target"), title: a.getAttribute("title"), name: clone.textContent.replace(/\s+/g, " ").trim(), bg: css.backgroundColor, border: css.borderColor, word: getComputedStyle(face.querySelector("b")).color, crown: svg?.dataset.crown ?? null, crownSize: v ? Math.round(v.width) : 0, shown, height: r.height, left: r.left, right: r.right, faceIn: f.left >= 0 && f.right <= innerWidth };
  });
const fits = async (page, label) => {
  const bad = await page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push(`page ${document.documentElement.scrollWidth}`);
    const pill = [...document.querySelectorAll("[data-pro-link='nav']")].find((e) => e.getBoundingClientRect().width > 0);
    const bar = pill?.closest("header, nav, [class*='topbar']") ?? pill?.parentElement;
    if (!bar) return out;
    const boxes = [...bar.querySelectorAll("a, button")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const p = (pill.querySelector("[class*='pill']") ?? pill).getBoundingClientRect();
    for (const b of boxes) {
      if (b === pill) continue;
      const q = b.getBoundingClientRect();
      if (q.left < p.right - 0.5 && q.right > p.left + 0.5 && q.top < p.bottom - 0.5 && q.bottom > p.top + 0.5) out.push(`over ${b.textContent.trim().slice(0, 30) || b.getAttribute("aria-label")}`);
      if (q.right > innerWidth + 0.5) out.push(`off screen ${b.textContent.trim().slice(0, 30)}`);
    }
    return out;
  });
  check(bad.length === 0, `${label}: the menu fits, nothing overlaps the pill`, bad);
};
// url, does it stay free of any word about credits, does it open a new tab
const SCREENS = [
  ...(SITE ? [["www", `${SITE}/`, false, false], ["www-tools", `${SITE}/jd-match`, false, false]] : []),
  ["checker", `${APP}/resume-checker`, true, false],
  ["jd", `${APP}/jd-match`, false, true],
  ["letter", `${APP}/cover-letter`, false, true],
  ...(REPORT ? [["report", `${REPORT}/resume-checker/report/corpus-weak_bullets`, true, false]] : []),
];

async function pills(width, name) {
  const s = await open(width, STATES[name]);
  const { page } = s;
  const state = STATES[name].member;
  for (const [screen, url, noCredits, newTab] of SCREENS) {
    const label = `${name} ${screen} @${width}`;
    const before = s.asked.length;
    await page.goto(url, { waitUntil: "networkidle" });
    const p = await pillOf(page);
    if (!p) {
      check(false, `${label}: there is a pill`);
      continue;
    }
    const onWww = SITE && url.startsWith(SITE);
    const at = (to) => (onWww ? `https://app.makemycv.ae${to}` : to);
    const want = !OPEN || state === "none" ? "/pro" : state === "active" ? at("/dashboard") : at("/credits#balance");
    check(p.href === want, `${label}: leads to ${want}`, p.href);
    if (!OPEN || state === "none") {
      check(p.crown === null && p.bg === NAVY && p.word !== NAVY && p.title === null, `${label}: navy, PRO in gold, no crown`, p);
      check(/^MakeMyCV Pro: Fit your CV to each job/.test(p.name), `${label}: read out as the campaign's link`, p.name);
    } else if (state === "active") {
      check(p.crown === "full" && p.crownSize === 16 && p.word === DEEP && p.bg !== NAVY, `${label}: gold, PRO in navy, a full crown`, p);
      check(/^MakeMyCV Pro member(, 11,000 credits)?: open my dashboard/.test(p.name) && /11,000 credits/.test(p.name) === !noCredits, `${label}: read out as a member${noCredits ? ", and no balance is said here" : " with the balance"}`, p.name);
      check(p.title === (noCredits ? "MakeMyCV Pro member: open my dashboard" : "Pro member: 11,000 credits"), `${label}: the tooltip`, p.title);
    } else {
      check(p.crown === "outline" && p.crownSize === 16 && p.bg === NAVY, `${label}: navy with an outlined crown`, p);
      check(noCredits ? !/credit|top up/i.test(p.name + p.title + p.shown.join()) : /top up/i.test(p.name), `${label}: ${noCredits ? "no word about credits here" : "says Top up"}`, [p.name, p.shown]);
    }
    if (OPEN && noCredits && state !== "none") check(!/\d[\d,]* credits|top up|\bbalance\b/i.test(await page.evaluate(() => [...document.querySelectorAll("[data-pro-link='nav']")].find((e) => e.getBoundingClientRect().width > 0).parentElement.innerText)), `${label}: no balance in the header`);
    check((p.target === "_blank") === newTab, `${label}: ${newTab ? "opens a new tab" : "stays in the tab"}`, p.target);
    check(p.height >= 44 && p.faceIn, `${label}: a full-size target, on the screen`, p);
    await fits(page, label);
    if (screen === "jd" || screen === "letter") check((await page.locator("[data-testid='dashboard-link']").count()) === (OPEN && name === "signedin" ? 1 : 0), `${label}: ${name === "signedin" ? "the dashboard link stays" : "no second way to the dashboard"}`);
    if (noCredits) check((await page.locator("[data-testid='dashboard-link']").count()) === (OPEN && name === "signedin" ? 1 : 0), `${label}: ${name === "signedin" ? "the dashboard link beside it" : "no second way to the dashboard"}`);
    const n = s.asked.length - before;
    const mayAsk = OPEN && (onWww || STATES[name].signedIn);
    check(mayAsk ? n === 1 : n === 0, `${label}: the server is asked ${mayAsk ? "once" : "nothing"}`, n);
    const looks = await page.evaluate(() => window.__looks);
    check(looks.filter((l) => l !== "no pill").length <= (OPEN && state !== "none" ? 2 : 1) && !looks.slice(0, -1).some((l) => l === "active" || l === "empty"), `${label}: no flicker and never a crown that goes away`, looks);
    await shot(page, `${screen}-${name}-${width}`, { x: 0, y: 0, width, height: width < 640 ? 420 : 300 });
    if (screen === "www" || screen === "checker" || screen === "jd") await axe(page, label);
  }
  check(s.errors.length === 0, `${name} @${width}: no script errors`, s.errors);
  await s.ctx.close();
}

// The phone menu on www, and the narrow phones.
async function menu(name) {
  if (!SITE) return;
  const s = await open(390, STATES[name]);
  await s.page.goto(`${SITE}/`, { waitUntil: "networkidle" });
  await s.page.getByRole("button", { name: "Toggle menu" }).click();
  const link = s.page.locator("#mobile-menu [data-pro-link]");
  const state = OPEN ? STATES[name].member : "none";
  check((await link.getAttribute("href")) === (state === "none" ? "/pro" : `https://app.makemycv.ae/${state === "active" ? "dashboard" : "credits#balance"}`), `${name} www phone menu: the pill leads the same way`);
  check((await link.locator("[class*='pill']").first().innerText()).replace(/\s+/g, " ").match(state === "none" ? /Fit your CV to each job/ : state === "active" ? /PRO Member/i : /PRO Top up/i) !== null, `${name} www phone menu: its words`, await link.innerText());
  await shot(s.page, `www-menu-${name}-390`);
  await axe(s.page, `${name} www phone menu`);
  for (const w of [320, 344, 360, 375]) {
    await s.page.setViewportSize({ width: w, height: 760 });
    for (const [screen, url] of SCREENS) {
      await s.page.goto(url, { waitUntil: "networkidle" });
      const p = await pillOf(s.page);
      check(Boolean(p?.faceIn), `${name} ${screen} @${w}: the pill is on the screen`, p);
      await fits(s.page, `${name} ${screen} @${w}`);
      if (state !== "none" && w >= 360) check(p.shown.join().toLowerCase() === (state === "active" || screen === "checker" || screen === "report" ? "pro" : "top up"), `${name} ${screen} @${w}: the word is beside the crown`, p.shown);
      const back = s.page.getByText("Back to the builder", { exact: true }).first();
      if (await back.count()) check((await back.evaluate((e) => e.closest("button, a").getBoundingClientRect().height)) <= 46, `${name} ${screen} @${w}: "Back to the builder" stays on one line`);
      if (w === 320) await shot(s.page, `${screen}-${name}-320`, { x: 0, y: 0, width: 320, height: 300 });
    }
  }
  await s.ctx.close();
}

// The builder: a crown for a member, the plain button for others, nothing for a visitor, no balance for anybody.
async function builder(width, name) {
  const s = await open(width, STATES[name]);
  await s.page.goto(`${APP}/builder`, { waitUntil: "networkidle" });
  await s.page.getByRole("button", { name: "Download" }).first().waitFor();
  const label = `${name} builder @${width}`;
  const state = OPEN ? STATES[name].member : "none";
  const crown = await s.page.locator("[data-pro-link='nav']").count();
  const plain = await s.page.locator("[data-testid='dashboard-link']").count();
  check(crown === (state === "none" ? 0 : 1) && plain === (OPEN && name === "signedin" ? 1 : 0), `${label}: ${state !== "none" ? "the crown, in the dashboard button's place" : name === "signedin" && OPEN ? "the plain dashboard button" : "neither"}`, { crown, plain });
  if (crown) {
    const p = await pillOf(s.page);
    check(p.href === (state === "active" ? "/dashboard" : "/credits#balance") && p.crown === (state === "active" ? "full" : "outline") && p.title === `MakeMyCV Pro member: open ${state === "active" ? "my dashboard" : "the packs"}`, `${label}: where the crown leads, and it says so`, p);
    check(!/credit|balance|top up/i.test(p.name + p.shown.join()), `${label}: not a word about credits`, p);
    check(p.shown.length === 0 && Math.round(p.right - p.left) === 36, `${label}: the crown alone, a circle`, p);
    await fits(s.page, label);
  }
  check(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: nothing runs off the side`);
  check(!/\b11,000\b|\d credits/i.test(await s.page.locator("body").innerText()), `${label}: no balance anywhere`);
  await shot(s.page, `builder-${name}-${width}`, { x: 0, y: 0, width, height: width < 640 ? 420 : 300 });
  if (OPEN) await axe(s.page, label);
  await s.ctx.close();
}

// Slow, broken, and changed under the page.
async function edges() {
  for (const [screen, url] of SCREENS.filter(([n]) => ["www", "checker"].includes(n))) {
    const slow = await open(1280, STATES.active, { slow: 1800 });
    await slow.page.goto(url, { waitUntil: "load" });
    await slow.page.waitForTimeout(500);
    let p = await pillOf(slow.page);
    check(p.crown === null && p.href === "/pro", `${screen}, answer on its way: the visitor's pill, no crown`, p);
    await slow.page.locator("[data-member='active']").first().waitFor({ state: "attached", timeout: 8000 });
    // The looks are noted once a frame: let the new one be noted, then watch a little longer for another.
    await slow.page.waitForFunction(() => window.__looks.includes("active"), null, { timeout: 8000 }).catch(() => {});
    await slow.page.waitForTimeout(400);
    check(JSON.stringify((await slow.page.evaluate(() => window.__looks)).filter((l) => l !== "no pill")) === '["none","active"]', `${screen}, then one change and no more`, await slow.page.evaluate(() => window.__looks));
    await slow.ctx.close();
    const down = await open(1280, { ...STATES.active, down: true });
    await down.page.goto(url, { waitUntil: "networkidle" });
    p = await pillOf(down.page);
    check(p.crown === null && p.href === "/pro" && down.errors.length === 0, `${screen}, the server cannot say: the visitor's pill`, p);
    await down.ctx.close();
    // The pill does not lose the keyboard when it turns into a member's.
    const kept = await open(1280, STATES.active, { slow: 1500 });
    await kept.page.goto(url, { waitUntil: "load" });
    await kept.page.waitForTimeout(300);
    await kept.page.evaluate(() => [...document.querySelectorAll("[data-pro-link='nav']")].find((e) => e.getBoundingClientRect().width > 0).focus());
    await kept.page.locator("[data-member='active']").first().waitFor({ state: "attached", timeout: 8000 });
    check(await kept.page.evaluate(() => document.activeElement?.dataset.member === "active"), `${screen}: the keyboard stays on the pill when it changes`);
    await kept.ctx.close();
  }
  // Used up on this very page: the same tab follows the server's next answer.
  const st = { ...STATES.active };
  const s = await open(1280, st);
  await s.page.goto(`${APP}/jd-match`, { waitUntil: "networkidle" });
  st.member = "empty";
  st.balance = 0;
  await s.page.evaluate(() => window.dispatchEvent(new Event("mmcv:credits-changed")));
  await s.page.locator("[data-member='empty']").first().waitFor({ state: "attached", timeout: 8000 }).catch(() => {});
  check((await pillOf(s.page)).crown === "outline", "the last credit spent on the page: the crown turns to its outline");
  // A member's press is not a press on the campaign.
  await s.page.evaluate(() => document.querySelector("[data-pro-link='nav']").addEventListener("click", (e) => e.preventDefault()));
  await s.page.locator("[data-pro-link='nav']").first().click();
  check((await s.page.evaluate(() => (window.dataLayer || []).filter((e) => e?.event === "pro_cta_click").length)) === 0, "a member's press sends no campaign event");
  check(!/active|empty|member/.test(await s.page.evaluate(() => JSON.stringify([...Array(localStorage.length)].map((_, i) => localStorage.key(i))) + JSON.stringify([...Array(sessionStorage.length)].map((_, i) => sessionStorage.key(i))) + document.cookie)), "nothing about it is kept in the browser");
  await s.ctx.close();
}

// With a CV that has a score and a gain to show, the builder's score chip is at its widest.
async function builderFull() {
  const cv = { version: 3, personal: { firstName: "Sana", lastName: "Example", headline: "Accountant", email: "sana@example.com", phone: "+971 50 000 0000", location: "Dubai, UAE", website: "", linkedin: "", summary: "Accountant with five years of supplier payments, reconciliation and VAT work for trading companies in Dubai. Uses SAP and Excel every day.", visaStatus: "Employment visa", availability: "30 days notice" }, experience: [{ id: "e1", role: "Accountant", company: "Rimal Motors Group", location: "Dubai", startDate: "Mar 2021", endDate: "", isCurrent: true, bullets: ["Checked supplier statements and invoices in SAP for about 40 vendors every month.", "Prepared VAT returns for two companies."] }], education: [{ id: "d1", degree: "BCom", field: "", school: "Sidra Valley University", startDate: "2014", endDate: "2017" }], skills: [{ id: "s1", name: "SAP" }, { id: "s2", name: "Excel" }, { id: "s3", name: "VAT returns" }], languages: [{ id: "l1", name: "English", level: "professional" }], certifications: [], projects: [], settings: { templateId: "classic" } };
  const s = await open(1280, STATES.active);
  const rubric = Number(/SCORING_RUBRIC_VERSION = (\d+)/.exec(fs.readFileSync("lib/scoreEngine.ts", "utf8"))?.[1]);
  await s.page.addInitScript(([data, baseline]) => {
    try {
      localStorage.setItem("makemycv:data", JSON.stringify(data));
      localStorage.setItem("makemycv:scoreBaseline", JSON.stringify(baseline));
    } catch { /* storage blocked */ }
  }, [cv, { total: 12, grade: "D", capturedAt: 1, rubric }]);
  for (const [w, h] of [[768, 1024], [1024, 768], [1280, 860], [1280, 1024], [1440, 900]]) {
    await s.page.setViewportSize({ width: w, height: h });
    await s.page.goto(`${APP}/builder`, { waitUntil: "networkidle" });
    const at = await s.page.evaluate(() => {
      const pill = [...document.querySelectorAll("[data-pro-link='nav']")].find((e) => e.getBoundingClientRect().width > 0);
      // The bar is the nearest box around the pill that also holds the logo.
      let bar = pill.parentElement;
      while (bar && !bar.querySelector("img[alt='makemycv.ae']")) bar = bar.parentElement;
      const logo = Math.max(...[...bar.querySelectorAll("*")].filter((e) => /^(makemycv|\.ae|makemycv\.ae)$/i.test(e.textContent.trim()) || e.tagName === "IMG").map((e) => e.getBoundingClientRect().right));
      const chip = [...bar.querySelectorAll("button")].find((b) => /score/i.test(b.textContent + b.getAttribute("aria-label")));
      return { logo: Math.round(logo), chip: Math.round(chip?.getBoundingClientRect().left ?? -1), text: chip?.textContent };
    });
    check(at.chip >= at.logo && /\+\d/.test(at.text ?? ""), `a member's builder ${w}x${h}, a scored CV: the score chip is clear of the logo`, at);
    await shot(s.page, `builder-scored-${w}x${h}`, { x: 0, y: 0, width: w, height: 160 });
  }
  await s.ctx.close();
}

// The answer changes the pill and nothing beside it, and a sign-out elsewhere is noticed.
async function still() {
  if (SITE) {
    for (const w of [1280, 1440]) {
      const s = await open(w, { ...STATES.active }, { slow: 1500 });
      const lefts = () => s.page.evaluate(() => [...document.querySelectorAll("nav a")].filter((a) => a.getBoundingClientRect().width > 0 && !a.dataset.proLink).map((a) => Math.round(a.getBoundingClientRect().left)).join());
      await s.page.goto(`${SITE}/`, { waitUntil: "load" });
      await s.page.evaluate(() => document.fonts.ready);
      await s.page.waitForTimeout(300);
      const before = await lefts();
      await s.page.locator("[data-member='active']").first().waitFor({ state: "attached", timeout: 8000 });
      check(before === (await lefts()), `www @${w}: no link of the menu moves when the crown arrives`, [before, await lefts()]);
      await s.ctx.close();
    }
    const st = { ...STATES.active };
    const s = await open(1280, st);
    await s.page.goto(`${SITE}/`, { waitUntil: "networkidle" });
    Object.assign(st, STATES.visitor);
    await s.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await s.page.waitForTimeout(600);
    check((await pillOf(s.page)).crown === null, "www, signed out in another tab, back within a minute: the crown is gone");
    await s.ctx.close();
  }
  {
    const s = await open(1280, STATES.active, { slow: 1500 });
    const left = () => s.page.evaluate(() => Math.round(document.querySelector("[data-pro-link='nav']").closest("div").querySelector("img, svg").getBoundingClientRect().left));
    await s.page.goto(`${APP}/resume-checker`, { waitUntil: "load" });
    await s.page.evaluate(() => document.fonts.ready);
    await s.page.waitForTimeout(300);
    const before = await left();
    await s.page.locator("[data-member='active']").first().waitFor({ state: "attached", timeout: 8000 });
    check(before === (await left()), "the checker's header @1280: the logo does not move when the crown arrives", [before, await left()]);
    await s.ctx.close();
  }
  // Back on www after a sign-out elsewhere, and the server cannot be asked: nobody's crown stays.
  {
    const st = { ...STATES.active };
    const s = await open(1280, st);
    await s.page.goto(SITE, { waitUntil: "networkidle" });
    check((await pillOf(s.page)).crown === "full", "www, before the connection is lost: the crown");
    st.down = true;
    await s.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await s.page.locator("[data-member]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    const p = await pillOf(s.page);
    check(p.crown === null && p.href === "/pro" && !/11,000/.test(p.title ?? ""), "www, back on the tab with no answer: no crown and no balance", p);
    await s.ctx.close();
  }
  // Bought on the credits page, which has no pill: the next page knows.
  {
    const st = { ...STATES.signedin };
    const s = await open(1280, st);
    await s.page.goto(`${APP}/jd-match`, { waitUntil: "networkidle" });
    check((await pillOf(s.page)).crown === null, "before a purchase: no crown");
    await s.page.locator("[data-testid='dashboard-link']").click();
    await s.page.waitForURL("**/dashboard");
    Object.assign(st, STATES.active);
    await s.page.locator("nav a[href='/jd-match']").first().click();
    await s.page.waitForURL("**/jd-match");
    await s.page.locator("[data-member='active']").first().waitFor({ timeout: 8000 }).catch(() => {});
    check((await pillOf(s.page))?.crown === "full", "bought on a page with no pill, then on through the app's own links: the crown is there");
    await s.ctx.close();
  }
  // The server never answers: a signed-in person still gets the way to the dashboard.
  const hung = await open(1280, STATES.signedin, { slow: 25_000 });
  await hung.page.goto(`${APP}/resume-checker`, { waitUntil: "load" });
  await hung.page.locator("[data-testid='dashboard-link']").waitFor({ timeout: 12_000 }).catch(() => {});
  check((await hung.page.locator("[data-testid='dashboard-link']").count()) === 1, "no answer for six seconds: the dashboard link comes");
  await hung.ctx.close();
}

// Slow answers on the member's own pages: nothing turns into something else, and the heading stays.
async function slowPages(width) {
  for (const url of ["/credits?back=paid&pack=starter", "/dashboard"]) {
    const s = await open(width, STATES.active);
    await s.ctx.route("**/api/account", async (r) => { await new Promise((ok) => setTimeout(ok, 500)); await r.fulfill({ json: { signedIn: true, email: EMAIL, credits: 11000 } }).catch(() => {}); });
    await s.page.addInitScript(() => {
      window.__badge = false;
      const read = () => {
        for (const e of document.querySelectorAll("[data-karak-badge], [data-testid='credits-mark']")) if (/Karak Credits/.test(e.textContent) && getComputedStyle(e).visibility === "visible") window.__badge = true;
        requestAnimationFrame(read);
      };
      requestAnimationFrame(read);
    });
    await s.page.goto(`${APP}${url}`, { waitUntil: "load" });
    await s.page.locator("[data-crown-reveal], [data-member-chip]").first().waitFor({ timeout: 10_000 });
    check(!(await s.page.evaluate(() => window.__badge)), `${url.split("?")[0]} @${width}, slow answers: no other badge before the crown`);
    await s.ctx.close();
  }
  const s = await open(width, STATES.empty);
  await s.ctx.route(/\/api\/credits(\?full=1)?$/, async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.fulfill({ json: { signedIn: true, test: false, paused: false, balance: 0, member: "empty", nextExpiry: null, lastPayment: null, providers: ["ziina"] } }).catch(() => {}); });
  await s.page.goto(`${APP}/credits`, { waitUntil: "load" });
  await s.page.waitForTimeout(500);
  const top = () => s.page.evaluate(() => Math.round(document.querySelector("[data-testid='credits-free-line']").getBoundingClientRect().top));
  const before = await top();
  await s.page.getByTestId("credits-member").waitFor({ timeout: 8000 });
  check(Math.abs((await top()) - before) <= 14, `credits @${width}, a member with none left: the page does not jump when they are recognised`, [before, await top()]);
  // From the menu they land on the card that knows them.
  await s.page.goto("about:blank");
  await s.page.goto(`${APP}/credits#balance`, { waitUntil: "networkidle" });
  await s.page.getByTestId("credits-member").waitFor({ timeout: 8000 });
  await s.page.waitForTimeout(300);
  check(await s.page.evaluate(() => { const r = document.querySelector("[data-testid='credits-member']").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), `credits @${width}, from "Top up" in the menu: the welcome is on the screen`);
  await shot(s.page, `credits-landing-${width}`);
  await s.ctx.close();
}

// The member's two pages, and the screen after a purchase.
async function pages(width) {
  for (const name of ["signedin", "active", "empty"]) {
    const s = await open(width, STATES[name]);
    await s.page.goto(`${APP}/dashboard`, { waitUntil: "networkidle" });
    const chip = s.page.locator("[data-member-chip]");
    check((await chip.count()) === (name === "signedin" ? 0 : 1), `${name} dashboard @${width}: ${name === "signedin" ? "no member mark" : "known as a member"}`);
    check((await s.page.getByTestId("dashboard-empty-balance").count()) === (name === "empty" ? 1 : 0), `${name} dashboard @${width}: ${name === "empty" ? "says the credits are used up, with a way to top up" : "no such line"}`);
    await shot(s.page, `dashboard-${name}-${width}`);
    await axe(s.page, `${name} dashboard @${width}`);
    await s.page.goto(`${APP}/credits`, { waitUntil: "networkidle" });
    check((await s.page.getByTestId("credits-member").count()) === (name === "empty" ? 1 : 0), `${name} credits @${width}: ${name === "empty" ? "welcomed back, with a top-up button" : "no such card"}`);
    check((await chip.count()) === (name === "signedin" ? 0 : 1), `${name} credits @${width}: the member mark`);
    if (name === "empty") {
      const said = (await s.page.getByTestId("credits-member").innerText()).replace(/\s+/g, " ");
      check(/You have no credits left\. Add a pack when the next job comes along\. The CV builder and your downloads never need credits\./.test(said) && !TIPPY.test(said), `${name} credits @${width}: the balance and the packs, not a thank-you for support`, said);
    }
    if (name === "empty") {
      await s.page.getByTestId("credits-member-topup").click();
      await s.page.waitForTimeout(700);
      check(await s.page.evaluate(() => { const r = document.getElementById("packs").getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 0; }), `${name} credits @${width}: "Top up" goes to the packs`);
      await s.page.evaluate(() => scrollTo(0, 0));
    }
    await shot(s.page, `credits-${name}-${width}`);
    await axe(s.page, `${name} credits @${width}`);
    check(s.errors.length === 0, `${name} @${width}: no script errors on the two pages`, s.errors);
    await s.ctx.close();
  }
  // How long the credits last: all of them bought together, or some of them older.
  for (const [what, st, want] of [["one pack", BOUGHT, "They expire in 365 days."], ["two packs", { ...BOUGHT, balance: 14000, nextExpiry: { credits: 2000, days: 100 } }, "2,000 of them expire in 100 days."]]) {
    const s = await open(width, st);
    for (const [url, id] of [["/dashboard", "dashboard-valid"], ["/credits", "credits-valid"]]) {
      await s.page.goto(`${APP}${url}`, { waitUntil: "networkidle" });
      const said = await s.page.getByTestId(id).innerText({ timeout: 8000 }).catch(() => "nothing");
      check(said === want, `${url} @${width}, ${what}: when the credits expire`, said);
    }
    const card = (await s.page.getByTestId("credits-balance").innerText()).replace(/\s+/g, " ");
    check(card.indexOf(want) < card.indexOf("Your last payment went through: Job Hunter, 12,000 credits added."), `/credits @${width}, ${what}: the expiry stands under the balance, before the last payment`, card);
    await s.ctx.close();
  }
  for (const reduced of [false, true]) {
    const s = await open(width, BOUGHT, { reduced });
    await s.page.goto(`${APP}/credits?back=paid&pack=job_hunter`, { waitUntil: "load" });
    const crown = s.page.locator("[data-crown-reveal]");
    await crown.waitFor({ timeout: 8000 });
    const label = `after a purchase @${width}${reduced ? ", less motion" : ""}`;
    const moves = await crown.evaluate((e) => [getComputedStyle(e.querySelector("svg")).animationName, getComputedStyle(e, "::after").animationName, getComputedStyle(e.querySelector("svg")).animationIterationCount]);
    check(reduced ? moves[0] === "none" && moves[1] === "none" : moves[0] === "kc-crown" && moves[1] === "kc-ring" && moves[2] === "1", `${label}: ${reduced ? "the crown is simply there" : "the crown arrives, once"}`, moves);
    await s.page.waitForTimeout(3000);
    check(await crown.evaluate((e) => { const c = getComputedStyle(e.querySelector("svg")); return c.opacity === "1" && (c.transform === "none" || c.transform === "matrix(1, 0, 0, 1, 0, 0)"); }), `${label}: it ends still and whole`);
    const text = await s.page.getByTestId("credits-back").innerText();
    const flat = text.replace(/\s+/g, " ");
    check(/You're a MakeMyCV Pro member You're Pro\. Your credits are ready — fit your CV to the next job\. Payment received/.test(flat), `${label}: said in words too, a purchase and nothing else`, flat);
    check(/Payment received for your Job Hunter pack\. No subscription, nothing renews\./.test(flat) && /Just added \+12,000 credits, valid for 12 months/.test(flat) && /Your balance 12,000 credits, enough for \d+ fitted CVs/.test(flat), `${label}: the pack, the credits, how long they last and what the balance is good for`, flat);
    check(!TIPPY.test(flat), `${label}: nothing that sounds like a tip`, flat);
    check(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: nothing runs off the side`);
    await shot(s.page, `paid-${reduced ? "still" : "crown"}-${width}`);
    await axe(s.page, label);
    await s.ctx.close();
  }
  // Before the balance is read, and when it cannot be read, nothing is claimed about it.
  {
    const s = await open(width, BOUGHT);
    let answer = () => {};
    const held = new Promise((ok) => (answer = ok));
    await s.ctx.route(/\/api\/credits(\?full=1)?$/, async (r) => { await held; await r.fulfill({ status: 500, json: { error: "server_error" } }).catch(() => {}); });
    await s.page.goto(`${APP}/credits?back=paid&pack=job_hunter`, { waitUntil: "load" });
    const state = s.page.getByTestId("credits-back");
    await state.waitFor({ timeout: 8000 });
    const early = (await state.innerText()).replace(/\s+/g, " ");
    check(/Payment received\./.test(early) && !/credits are ready|You're Pro/.test(early), `after a purchase @${width}, balance not read yet: only that the payment came in`, early);
    answer();
    await state.getByText("We could not read it").waitFor({ timeout: 8000 });
    const failed = (await state.innerText()).replace(/\s+/g, " ");
    check(/Your credits are safe/.test(failed) && !/credits are ready|You're Pro/.test(failed), `after a purchase @${width}, balance could not be read: says so, and that the credits are safe`, failed);
    await s.ctx.close();
  }
  // The word in the address is not proof.
  for (const [who, st] of [["nobody signed in", STATES.visitor], ["signed in, nothing bought", STATES.signedin]]) {
    const s = await open(width, st);
    await s.page.goto(`${APP}/credits?back=paid`, { waitUntil: "networkidle" });
    check((await s.page.locator("[data-crown], [data-member-chip]").count()) === 0, `"?back=paid" typed by hand @${width}, ${who}: no crown`);
    const words = (await s.page.getByTestId("credits-back").innerText()).replace(/\s+/g, " ");
    check(!/You're Pro|credits are ready|Just added/.test(words), `"?back=paid" typed by hand @${width}, ${who}: not told that they are Pro or have credits`, words);
    await s.ctx.close();
  }
}

// The cookie banner on a first visit covers no pill.
async function banner(width) {
  const s = await open(width, STATES.active, { consent: false });
  for (const [screen, url] of SCREENS) {
    await s.page.goto(url, { waitUntil: "networkidle" });
    const ok = await s.page.evaluate(() => {
      const pill = [...document.querySelectorAll("[data-pro-link='nav']")].find((e) => e.getBoundingClientRect().width > 0).getBoundingClientRect();
      const top = document.elementFromPoint(pill.left + pill.width / 2, pill.top + pill.height / 2);
      return Boolean(top?.closest("[data-pro-link]"));
    });
    check(ok, `${screen} first visit @${width}: nothing lies over the pill`);
  }
  await s.ctx.close();
}

const started = Date.now();
const jobs = [];
if (OPEN) jobs.push(server, () => edges(), builderFull, still, () => slowPages(1280), () => slowPages(390), () => pages(1280), () => pages(390), () => banner(1280), () => banner(390));
for (const name of Object.keys(STATES)) {
  jobs.push(() => pills(1280, name), () => pills(390, name), () => menu(name), () => builder(1280, name).then(() => builder(390, name)));
}
// Seven at a time: enough to be quick, few enough that a slow machine does not make a timeout look like a fault.
await Promise.all(Array.from({ length: 7 }, async () => {
  while (jobs.length) {
    const job = jobs.shift();
    try {
      await job();
    } catch (e) {
      check(false, `a part of the check stopped: ${String(e).split("\n")[0]}`);
    }
  }
}));
await browser.close();
console.log(`\n${passed} passed, ${failures.length} failed (${Math.round((Date.now() - started) / 1000)}s)`);
if (early.length) console.log(`waited for ${early.length} pages that were quiet before they had loaded`);
for (const f of failures) console.log(`  FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
