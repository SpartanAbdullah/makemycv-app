// Shared pieces of scripts/gates-smoke.mjs (Karak Credits, part 2): the
// made-up data, the answers the browser's calls get, and small helpers.
//
// No account, payment or model is involved. /api/tailor and /api/cover-letter
// are answered the way the spend gate answers (the gate itself is proven by
// lib/server/spendGate.test.ts), so the browser check proves the SCREENS.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

export const BASE = process.env.SMOKE_BASE ?? "http://localhost:3273";
export const OFF = process.env.SMOKE_CREDITS === "off";
const SHOTS = process.env.SMOKE_SHOTS ? path.resolve(process.env.SMOKE_SHOTS) : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

export const failures = [];
export const check = (cond, label, detail) => {
  if (cond) console.log(`PASS  ${label}`);
  else {
    failures.push(label);
    console.log(`FAIL  ${label}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
  }
};

// The made-up CV, ad and plan of the pack's own check: one fixture, not two.
const packSrc = fs.readFileSync(path.join(process.cwd(), "scripts", "pack-smoke.mjs"), "utf8");
const fixture = packSrc.slice(packSrc.indexOf("const B0 ="), packSrc.indexOf("const APPLICATIONS_KEY"));
export const { CV, JOB_TEXT, REQUIREMENTS, PLAN_REPLY } = await import(
  "data:text/javascript," + encodeURIComponent(`${fixture}\nexport { CV, JOB_TEXT, REQUIREMENTS, PLAN_REPLY };`)
);

export const PRICE = { tailor: 1000, job_pack: 1200, cover_letter: 300, linkedin_message: 200 };
export const EMAIL = "sample.person@example.com";
export const APPS = [
  // Three days ago, so "this week" on the dashboard has something real to count on any day the check runs.
  { id: "app-00000001", createdAt: new Date(Date.now() - 3 * 86_400_000).toISOString(), title: "Senior Accountant", jobText: JOB_TEXT, changes: 3, cv: CV },
  { id: "app-00000002", createdAt: "2026-12-12T09:00:00.000Z", title: "Finance Officer, a deliberately long title to see how a card wraps", jobText: JOB_TEXT, changes: 1, cv: CV },
];
const axePath = path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js");
export const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

const LETTER = "Dear Hiring Manager,\n\nI am writing about the Senior Accountant role.\n\nYours sincerely,\nPack";

export async function open(viewport, init) {
  const state = {
    signedIn: true,
    balance: 0,
    trial: false,
    nextExpiry: null,
    apps: APPS,
    tracking: [{ id: "app-00000001", status: null, company: "", scoreBefore: 41, scoreAfter: 73 }],
    trackingFails: false,
    puts: [],
    tailor: [],
    letters: [],
    letterFreeUsed: false,
    // Of the balance, the credits bought in the last 60 days. Null: all of it.
    refundable: null,
    // The owner's refunds list: null answers as the server does to anyone not on the list (404).
    refunds: null,
    refundPosts: [],
    // What the re-check granted, as /api/credits reports it once.
    justPaidCredits: 0,
    activity: [
      { kind: "spend", credits: -1200, action: "job_pack", at: new Date(Date.now() - 86_400_000).toISOString() },
      { kind: "refund", credits: 1000, action: null, at: new Date(Date.now() - 2 * 86_400_000).toISOString() },
      { kind: "spend", credits: -1000, action: "tailor", at: new Date(Date.now() - 2 * 86_400_000).toISOString() },
      { kind: "purchase", credits: 3000, action: null, at: new Date(Date.now() - 4 * 86_400_000).toISOString() },
    ],
    ...init,
  };
  const ctx = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600, acceptDownloads: true, ...(init?.reducedMotion ? { reducedMotion: "reduce" } : {}) });
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/, (r) => r.abort());
  const json = (route, body, status = 200, headers = {}) => route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
  await ctx.route("**/api/account", (r) => json(r, state.signedIn ? { signedIn: true, email: EMAIL, credits: 0 } : { signedIn: false }));
  await ctx.route("**/api/account/applications", (r) =>
    r.request().method() === "GET" ? json(r, { applications: state.signedIn ? state.apps : [] }) : json(r, { accepted: [], applications: state.apps }),
  );
  await ctx.route("**/api/account/applications/tracking", (r) => {
    if (r.request().method() === "GET") return json(r, { tracking: state.tracking });
    const body = r.request().postDataJSON();
    state.puts.push(body);
    if (state.trackingFails) return json(r, { error: "server_error" }, 500);
    const { id, ...patch } = body;
    let row = state.tracking.find((t) => t.id === id);
    if (!row) {
      row = { id, status: null, company: "", scoreBefore: null, scoreAfter: null };
      state.tracking.push(row);
    }
    Object.assign(row, patch);
    return json(r, { tracking: row });
  });
  await ctx.route(/\/api\/credits(\?full=1)?$/, (r) =>
    json(
      r,
      state.signedIn
        ? { signedIn: true, justPaid: state.justPaidCredits > 0, justPaidCredits: state.justPaidCredits, balance: state.balance, refundableCredits: state.refundable ?? state.balance, nextExpiry: state.nextExpiry, providers: state.providers ?? ["ziina", "paypal"], tailorTrial: state.trial }
        : { signedIn: false, providers: state.providers ?? ["ziina", "paypal"], tailorTrial: state.trial },
    ),
  );
  if (init?.mockAdmin) {
    await ctx.route("**/api/admin/refunds", (r) => {
      if (!state.refunds) return json(r, { error: "not_found" }, 404);
      if (r.request().method() === "POST") {
        const body = r.request().postDataJSON();
        state.refundPosts.push(body);
        const row = [...state.refunds.open, ...state.refunds.done].find((x) => x.id === body.id);
        if (!row) return json(r, { error: "not_found" }, 404);
        row.doneAt = body.paid ? "2026-12-22T09:00:00.000Z" : null;
        const all = [...state.refunds.open, ...state.refunds.done];
        state.refunds = { open: all.filter((x) => !x.doneAt), done: all.filter((x) => x.doneAt) };
        return json(r, { ok: true, ...state.refunds });
      }
      return json(r, state.refunds);
    });
  }
  await ctx.route("**/api/credits/activity", (r) => (state.signedIn ? json(r, { activity: state.activity }) : json(r, { error: "signed_out" }, 401)));
  await ctx.route("**/api/jd-match", (r) => json(r, { requirements: REQUIREMENTS }));
  await ctx.route("**/api/tailor", (r) => {
    const h = r.request().headers();
    const action = h["x-credits-action"] ?? null;
    const ref = h["x-credits-ref"] ?? null;
    state.tailor.push({ action, ref });
    if (state.tailorNothing) return json(r, { plan: { summary: null, bullets: [], skillOrder: [], missing: ["Oracle Fusion"] }, dropped: null }, 200, { "x-credits-used": "none" });
    if (!action && !ref) {
      if (state.trial) {
        state.trial = false;
        return json(r, PLAN_REPLY, 200, { "x-credits-used": "trial" });
      }
      return json(r, { error: "credits_needed", needed: PRICE.tailor, balance: state.signedIn ? state.balance : null, trialUsed: true }, 402);
    }
    if (!state.signedIn) return json(r, { error: "sign_in_needed", needed: PRICE[action] }, 401);
    if (state.balance < PRICE[action]) return json(r, { error: "credits_needed", needed: PRICE[action], balance: state.balance, trialUsed: true }, 402);
    state.balance -= PRICE[action];
    return json(r, PLAN_REPLY, 200, { "x-credits-used": "paid" });
  });
  await ctx.route("**/api/cover-letter", (r) => {
    const h = r.request().headers();
    const entry = { action: h["x-credits-action"] ?? null, ref: h["x-credits-ref"] ?? null, pack: h["x-credits-pack"] ?? null };
    state.letters.push(entry);
    if (entry.action === "cover_letter") {
      if (state.balance < PRICE.cover_letter) return json(r, { error: "credits_needed", needed: PRICE.cover_letter, balance: state.balance, trialUsed: true }, 402);
      state.balance -= PRICE.cover_letter;
      return json(r, { letter: LETTER }, 200, { "x-credits-used": "paid" });
    }
    if (entry.pack) return json(r, { letter: LETTER }, 200, { "x-credits-used": "included" });
    if (state.letterBurst) return json(r, { error: "rate_limited", wait: true, message: "That was too many at once. Wait a minute, then try again.", retryAfter: 30 }, 429);
    if (state.letterFreeUsed) {
      return json(r, { error: "rate_limited", message: "You've used your cover letters for now. They reset gradually.", supportUrl: "https://www.makemycv.ae/support", retryAfter: 3600 }, 429);
    }
    return json(r, { letter: LETTER }, 200, { "x-credits-used": "free" });
  });
  await ctx.addInitScript(() => {
    const KEY = "__smoke_events";
    const dl = (window.dataLayer = window.dataLayer || []);
    const push = dl.push.bind(dl);
    dl.push = (...items) => {
      for (const e of items) {
        try {
          if (e && typeof e === "object" && !Array.isArray(e) && typeof e.event === "string") {
            const all = JSON.parse(sessionStorage.getItem(KEY) || "[]");
            all.push(Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined)));
            sessionStorage.setItem(KEY, JSON.stringify(all));
          }
        } catch {}
      }
      return push(...items);
    };
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => check(false, `no page error @${viewport.width}`, String(e).slice(0, 200)));
  // The CV in the builder, in place before the first page reads it.
  await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
  await page.evaluate((cv) => window.localStorage.setItem("makemycv:data", JSON.stringify(cv)), CV);
  return { ctx, page, state };
}

export const events = (p) => p.evaluate(() => JSON.parse(sessionStorage.getItem("__smoke_events") || "[]"));
export const storedCv = (p) => p.evaluate(() => window.localStorage.getItem("makemycv:data"));
export const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
};
export const axe = async (page, label, scope) => {
  await page.addScriptTag({ path: axePath });
  const serious = await page.evaluate(
    async (sel) =>
      (await window.axe.run({ include: [[sel]] }, { resultTypes: ["violations"] })).violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id} ${v.nodes[0]?.target}`),
    scope,
  );
  check(serious.length === 0, `${label}: axe finds nothing serious or critical`, serious.join("; "));
};
export const noSideScroll = async (page, label) => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(over <= 0, `${label}: no sideways scroll`, `${over}px`);
};
export async function analyse(page) {
  // A fill that lands before React has hydrated is lost: type again until the button comes alive.
  const box = page.getByLabel("Job description");
  const button = page.getByRole("button", { name: "Find my gaps" });
  for (let i = 0; i < 20; i++) {
    await box.fill("");
    await box.fill(JOB_TEXT);
    if (await button.isEnabled()) break;
    await page.waitForTimeout(250);
  }
  await button.click();
  await page.getByText("This compares your CV with this one job ad.").waitFor({ timeout: 15000 });
  await page.locator('[data-application-pack="idle"]').waitFor({ timeout: 8000 });
}
export async function fillLetterForm(page) {
  const write = page.getByRole("button", { name: /Write my cover letter|Write it again/ });
  for (let i = 0; i < 20; i++) {
    await page.getByLabel(/^Company/).fill("Example Distribution LLC");
    await page.getByLabel(/^Job title/).fill("Senior Accountant");
    if (await write.isEnabled()) break;
    await page.waitForTimeout(250);
  }
  return write;
}
