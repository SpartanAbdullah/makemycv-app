// Karak Credits, part 2 (2026-12-21): the dashboard, the pricing page, the
// cost line on the tailor card, the insufficient-balance state and "use
// credits" on the cover letter tool, at 1280 and 390 px.
// The answers the browser gets are in gates-smoke-lib.mjs.
//
//   NEXT_PUBLIC_APPLICATION_PACK=1 NEXT_PUBLIC_PRO_ACCOUNTS=1 NEXT_PUBLIC_KARAK_CREDITS=1 npm run build
//   next start, then SMOKE_BASE=http://localhost:3273 npm run smoke:gates
// The build must have no launch date in the last four weeks: it checks full
// prices (the offer is checked by smoke:credits with SMOKE_OFFER=on).
// With a build that has the pack and accounts on but NOT credits:
//   SMOKE_CREDITS=off npm run smoke:gates

import { APPS, BASE, EMAIL, OFF, PLAN_REPLY, analyse, axe, browser, check, events, failures, fillLetterForm, noSideScroll, open, shot, storedCv } from "./gates-smoke-lib.mjs";

const pressed = (page, card, status, want) =>
  page
    .waitForFunction(([i, s, w]) => document.querySelectorAll("[data-application]")[i]?.querySelector(`[data-status="${s}"]`)?.getAttribute("aria-pressed") === w, [card, status, want], { timeout: 5000 })
    .catch(() => {});

// ── The dashboard ──────────────────────────────────────────────────────
async function dashboard(viewport, name) {
  const { ctx, page, state } = await open(viewport, { balance: 1300, nextExpiry: { credits: 300, days: 14 } });
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  const root = page.getByTestId("dashboard");
  await root.waitFor({ timeout: 30000 });
  await page.locator("[data-application]").first().waitFor({ timeout: 15000 });
  await page.locator("[data-score]").waitFor({ timeout: 8000 }).catch(() => {});
  const cvBefore = await storedCv(page);

  const tailor = page.getByTestId("dashboard-tailor");
  check((await tailor.innerText()) === "Tailor for a new job" && (await tailor.getAttribute("href")) === "/jd-match", `${name} dashboard: "Tailor for a new job" leads to JD Match`);
  check((await root.locator(".cv-btn-primary").count()) === 1 && (await tailor.getAttribute("class")).includes("cv-btn-primary"), `${name} dashboard: it is the one primary button on the screen`);
  const order = await root.evaluate((el) => {
    const y = (sel) => el.querySelector(sel)?.getBoundingClientRect().top ?? -1;
    return [y('[data-testid="dashboard-tailor"]'), y('[data-testid="dashboard-balance"]'), y("[data-application]")];
  });
  check(order[1] > 0 && order[1] < order[0] && order[0] < order[2], `${name} dashboard: the welcome and balance, then the button, then the cards`, order);
  const welcome = await page.getByTestId("dashboard-balance").innerText();
  check(/Welcome back, Pack/.test(welcome) && /Karak Credits/.test(welcome), `${name} dashboard: a welcome by first name (from the saved application) with the Karak badge`, welcome.slice(0, 80));
  check(/Enough for 1 tailored CV, or 1 full job pack\./.test(welcome), `${name} dashboard: what the balance is enough for, worked out from it`, welcome);
  check(/1 application tailored this week\./.test(await page.getByTestId("dashboard-cheer").innerText()), `${name} dashboard: the encouragement counts this account's own applications`, await page.getByTestId("dashboard-cheer").innerText().catch(() => ""));
  const quick = await root.locator("[data-quick]").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-label")}→${e.getAttribute("href")}`));
  check(JSON.stringify(quick) === JSON.stringify(["Check my CV→/resume-checker", "Build my CV→/builder", "Top up→/credits"]), `${name} dashboard: quick actions for the checker, the builder and a top-up`, quick);
  const act = await page.getByTestId("dashboard-activity").locator("li").evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()));
  check(act.length === 4 && /^Full job pack .* −1,200$/.test(act[0]) && /^Returned to you: that one did not finish .* \+1,000$/.test(act[1]) && /^Tailored CV .* −1,000$/.test(act[2]) && /^Credits bought .* \+3,000$/.test(act[3]), `${name} dashboard: recent credits in plain words, newest first`, act);
  check((await page.locator("[data-balance]").innerText()) === "1,300", `${name} dashboard: the balance is shown`);
  check((await page.getByRole("link", { name: "Top up" }).getAttribute("href")) === "/credits", `${name} dashboard: Top up leads to the credits page`);
  check((await page.getByTestId("dashboard-expiry").innerText()) === "300 of them expire in 14 days.", `${name} dashboard: credits about to expire are named`);

  const cards = page.locator("[data-application]");
  check((await cards.count()) === APPS.length, `${name} dashboard: one card per application`);
  const first = cards.nth(0);
  const text = await first.innerText();
  check(/Senior Accountant/.test(text) && text.includes(`Saved ${new Date(Date.now() - 3 * 86_400_000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`) && /tailored copy, 3 changes/.test(text), `${name} dashboard: a card has the role, the date and the CV version`, text.slice(0, 140));
  check(/match 41 → 73/.test(text) && /\+32/.test(text) && (await first.locator("[data-score] span[aria-hidden]").count()) >= 2, `${name} dashboard: the match score before and after is on the card that has one, as numbers and as two bars`);
  check(!/match \d/.test(await cards.nth(1).innerText()), `${name} dashboard: a card with no score shows none`);
  const statuses = await first.locator("[data-status]").evaluateAll((els) => els.map((e) => e.textContent.trim()));
  check(JSON.stringify(statuses) === JSON.stringify(["Applied", "Interview", "Offer", "Rejected"]), `${name} dashboard: four statuses`, statuses);

  // A tap changes the status.
  const interview = first.locator('[data-status="interview"]');
  await interview.click();
  await pressed(page, 0, "interview", "true");
  check((await interview.getAttribute("aria-pressed")) === "true", `${name} dashboard: one tap sets the status`);
  const toned = await first.evaluate((el) => [el.getAttribute("data-application-status"), getComputedStyle(el).borderLeftColor, getComputedStyle(el.querySelector('[data-status="interview"]')).backgroundColor, getComputedStyle(el.querySelector('[data-status="offer"]')).backgroundColor]);
  check(toned[0] === "interview" && toned[2] !== toned[3] && toned[1] !== "rgb(230, 228, 221)", `${name} dashboard: the card and the chosen status take that status's colour`, toned);
  check(/1 at interview stage\./.test(await page.getByTestId("dashboard-cheer").innerText()), `${name} dashboard: an interview is counted in the encouragement as soon as it is set`);
  check(JSON.stringify(state.puts.at(-1)) === JSON.stringify({ id: "app-00000001", status: "interview" }), `${name} dashboard: the tap sends the id and the status, nothing else`, state.puts.at(-1));
  const offer = first.locator('[data-status="offer"]');
  await offer.click();
  await pressed(page, 0, "offer", "true");
  check((await offer.getAttribute("aria-pressed")) === "true" && (await interview.getAttribute("aria-pressed")) === "false", `${name} dashboard: another tap changes it; one status at a time`);
  await offer.click();
  await pressed(page, 0, "offer", "false");
  check(state.puts.at(-1).status === null, `${name} dashboard: tapping the chosen status clears it`);

  // Saving moves nothing.
  const yBefore = await cards.nth(1).evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  await first.locator('[data-status="applied"]').click();
  await pressed(page, 0, "applied", "true");
  const yAfter = await cards.nth(1).evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  check(Math.abs(yAfter - yBefore) < 1, `${name} dashboard: saving a status moves nothing`, `${yBefore} → ${yAfter}`);

  // Company.
  const company = first.getByLabel("Company (optional)");
  await company.fill("Example Distribution LLC");
  await company.blur();
  await page.waitForTimeout(700);
  check(state.puts.some((p) => p.company === "Example Distribution LLC" && Object.keys(p).length === 2), `${name} dashboard: a company name is saved when the field is left`, state.puts.at(-1));
  check((await cards.nth(0).getByLabel("Company (optional)").inputValue()) === "Example Distribution LLC", `${name} dashboard: and stays in the field`);
  check((await cards.nth(0).locator('[data-status="applied"]').getAttribute("aria-pressed")) === "true", `${name} dashboard: and the status is still there`);

  // A failed save says so.
  state.trackingFails = true;
  const rejected = cards.nth(1).locator('[data-status="rejected"]');
  await rejected.click();
  await page.getByText("That was not saved.").waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.getByText("That was not saved. Check your connection and tap again.").count()) === 1 && (await rejected.getAttribute("aria-pressed")) === "false", `${name} dashboard: a save that failed says so and shows no status it does not have`);
  state.trackingFails = false;

  const small = await root.evaluate((el) =>
    [...el.querySelectorAll("button, a.cv-btn-primary, a.cv-btn-secondary, input")]
      .map((e) => [e.textContent.trim().slice(0, 20) || e.tagName, Math.round(e.getBoundingClientRect().height)])
      .filter(([, h]) => h > 0 && h < 44),
  );
  check(small.length === 0, `${name} dashboard: every control is at least 44px tall`, small);
  await noSideScroll(page, `${name} dashboard`);
  check((await page.getByTestId("dashboard-master-note").innerText()).includes("nothing on this page changes it"), `${name} dashboard: it says the main CV is not changed here`);
  check((await storedCv(page)) === cvBefore && cvBefore.length > 500, `${name} dashboard: THE MAIN CV IS BYTE-IDENTICAL after every tap`);
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => /status|tracking|dashboard|credit/i.test(k)));
  check(keys.length === 0, `${name} dashboard: nothing about a status or credits is kept in the browser`, keys);
  await axe(page, `${name} dashboard`, '[data-testid="dashboard"]');
  await shot(page, `dashboard-${name}-1`);

  const ev = await events(page);
  const dash = ev.filter((e) => e.event === "dashboard_action");
  check(
    dash.some((e) => e.action === "view") && dash.some((e) => e.action === "status" && e.outcome === "interview") && dash.some((e) => e.action === "status" && e.outcome === "cleared") && dash.some((e) => e.action === "company"),
    `${name} dashboard: dashboard_action is sent for the view, a status and a company`,
    dash.map((e) => `${e.action}:${e.outcome ?? ""}`),
  );
  const all = JSON.stringify(ev);
  check(!all.includes("Example Distribution") && !all.includes("Accountant") && !all.includes(EMAIL) && !all.includes("1300") && !all.includes("app-0000"), `${name} dashboard: no title, company, address, balance or id in any event`);
  check(dash.every((e) => Object.keys(e).every((k) => ["event", "action", "outcome"].includes(k))), `${name} dashboard: the events carry an action and an outcome only`, dash[0]);

  await page.getByRole("button", { name: "Delete account" }).click();
  // The delete button waits for the balance, and so does this check.
  await page.waitForFunction(() => /unused credits/.test(document.querySelector("[data-account-confirm]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  const question = (await page.locator("[data-account-confirm] p").first().innerText()).replace(/\s+/g, " ");
  check(/Delete your account and the 2 applications saved in it\?/.test(question) && /Your 1,300 unused credits are refunded in proportion to what you paid, to the card or account you paid with\./.test(question) && !/cannot be refunded/.test(question), `${name} dashboard: deleting the account says what happens to unused credits`, question);
  await ctx.close();

  {
    const s = await open(viewport, { balance: 0, apps: [], tracking: [], trial: true });
    await s.page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
    await s.page.getByTestId("dashboard-empty").waitFor({ timeout: 15000 }).catch(() => {});
    check((await s.page.getByTestId("dashboard-empty").count()) === 1 && (await s.page.locator("[data-application]").count()) === 0, `${name} dashboard: with no applications it says how one gets here`);
    check((await s.page.getByText("Your first tailored CV is free.").count()) === 1, `${name} dashboard: an unused free tailoring is mentioned`);
    await shot(s.page, `dashboard-${name}-2-empty`);
    await s.ctx.close();
  }
  {
    const s = await open(viewport, { signedIn: false });
    await s.page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
    await s.page.getByTestId("dashboard").waitFor({ timeout: 15000 });
    const signIn = s.page.getByRole("button", { name: /Sign in with email/ });
    await signIn.waitFor({ timeout: 8000 }).catch(() => {});
    check((await signIn.count()) === 1 && (await s.page.locator("[data-application], [data-balance]").count()) === 0, `${name} dashboard: signed out, it offers the sign-in and shows no one's data`);
    check((await s.page.getByTestId("dashboard-tailor").count()) === 1, `${name} dashboard: signed out, tailoring is still one tap away`);
    await s.ctx.close();
  }
}

// ── Sales paused: nobody is shown a price they cannot pay ──────────────
async function paused(viewport, name) {
  const s = await open(viewport, { balance: 0, refundable: 0, trial: false, providers: [] });
  await s.page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  await s.page.locator("[data-quick]").first().waitFor({ timeout: 20000 });
  check((await s.page.getByRole("link", { name: "Top up" }).count()) === 0, `${name} paused: the dashboard offers no top-up`);
  await s.page.evaluate(() => localStorage.clear());
  await s.page.goto(`${BASE}/jd-match`, { waitUntil: "networkidle" });
  const body = (await s.page.locator("main").innerText()).replace(/\s+/g, " ");
  check(!/1,000 Karak Credits/.test(body), `${name} paused: JD Match names no price for tailoring`, body.slice(0, 300));
  await s.ctx.close();
}

// ── Deleting an account: what the question says about credits ─────────
async function deleteQuestion(viewport, name) {
  for (const [label, init, want, notWant] of [
    ["all older than 60 days", { balance: 1300, refundable: 0 }, /Your 1,300 unused credits were bought more than 60 days ago, so they cannot be refunded: they are deleted with the account\. Use them first if you want to\./, /are refunded/],
    ["some of each", { balance: 13000, refundable: 12000 }, /Of your 13,000 unused credits, 12,000 are refunded in proportion to what you paid.*The other 1,000 were bought more than 60 days ago, so they cannot be refunded: they are deleted with the account\./, null],
    ["no credits", { balance: 0, refundable: 0 }, /Delete your account and the 2 applications saved in it\? This cannot be undone\. The CV in your builder is not touched\.$/, /credits/],
  ]) {
    const s = await open(viewport, init);
    await s.page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
    await s.page.locator("[data-balance]").waitFor({ timeout: 20000 });
    await s.page.waitForFunction((b) => document.querySelector("[data-balance]")?.textContent === b, init.balance.toLocaleString("en-US"), { timeout: 8000 }).catch(() => {});
    await s.page.getByRole("button", { name: "Delete account" }).click();
    // The question reads the balance itself, and Delete waits for it: read the words once it has.
    await s.page.waitForFunction(() => !/Checking your credits/.test(document.querySelector("[data-account-confirm]")?.textContent ?? "Checking your credits"), null, { timeout: 8000 }).catch(() => {});
    const q = (await s.page.locator("[data-account-confirm] p").first().innerText()).replace(/\s+/g, " ").trim();
    check(want.test(q) && !(notWant && notWant.test(q)), `${name} delete question, ${label}: says exactly what happens to the credits`, q);
    if (label === "all older than 60 days") {
      await s.page.locator("[data-account-confirm]").scrollIntoViewIfNeeded();
      await shot(s.page, `delete-question-expired-${name}`);
    }
    await s.ctx.close();
  }
}

// ── The owner's refunds list ───────────────────────────────────────────
const REFUNDS = () => ({
  open: [
    { id: "11111111-1111-4111-8111-111111111111", provider: "ziina", reference: "pi_synthetic_soon_0001", packId: "job_hunter", paidMinor: 5900, dueMinor: 2950, currency: "AED", paidAt: new Date(Date.now() - 57 * 86_400_000).toISOString(), accountDeletedAt: new Date(Date.now() - 2 * 86_400_000).toISOString(), refundBy: new Date(Date.now() + 3 * 86_400_000 + 3_600_000).toISOString(), doneAt: null, test: false },
    { id: "22222222-2222-4222-8222-222222222222", provider: "ziina", reference: "pi_synthetic_test_0002", packId: "starter", paidMinor: 2900, dueMinor: 2900, currency: "AED", paidAt: new Date(Date.now() - 5 * 86_400_000).toISOString(), accountDeletedAt: new Date(Date.now() - 86_400_000).toISOString(), refundBy: new Date(Date.now() + 55 * 86_400_000 + 3_600_000).toISOString(), doneAt: null, test: true },
    { id: "33333333-3333-4333-8333-333333333333", provider: "paypal", reference: "SYNTHETIC-CAPTURE-0003", packId: "pro", paidMinor: 2696, dueMinor: 1348, currency: "USD", paidAt: new Date(Date.now() - 30 * 86_400_000).toISOString(), accountDeletedAt: new Date(Date.now() - 86_400_000).toISOString(), refundBy: new Date(Date.now() + 30 * 86_400_000 + 3_600_000).toISOString(), doneAt: null, test: false },
  ],
  done: [],
});

async function adminList(viewport, name) {
  // 1. The real route, with no session: the 404 of a route that does not exist.
  {
    const s = await open(viewport, {});
    const real = await s.page.evaluate(async () => {
      const get = await fetch("/api/admin/refunds");
      const post = await fetch("/api/admin/refunds", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", paid: true }) });
      const missing = await fetch("/api/this-route-does-not-exist");
      return { get: [get.status, await get.text()], post: [post.status, await post.text()], missing: missing.status };
    });
    check(real.get[0] === 404 && real.post[0] === 404, `${name} admin: the real route answers 404 to a visitor, for a read and for a change`, real);
    check(real.get[1] === '{"error":"not_found"}' && real.post[1] === real.get[1] && !/refund|admin|sign|allowed|forbidden/i.test(real.get[1]), `${name} admin: and the answer says nothing about what is there`, real.get[1]);
    await s.page.goto(`${BASE}/admin/refunds`, { waitUntil: "domcontentloaded" });
    const root = s.page.getByTestId("admin-refunds");
    await s.page.waitForFunction(() => document.querySelector('[data-testid="admin-refunds"]')?.getAttribute("data-state") === "denied", null, { timeout: 15000 }).catch(() => {});
    check((await root.getAttribute("data-state")) === "denied" && (await root.innerText()).trim() === "Not found", `${name} admin: the page shows "Not found" and nothing else to someone not on the list`, await root.innerText());
    await shot(s.page, `admin-refunds-denied-${name}`);
    await s.ctx.close();
  }

  // 2. Signed in as an ordinary person (the server's answer to them is the same 404).
  {
    const s = await open(viewport, { mockAdmin: true, refunds: null, balance: 3000 });
    await s.page.goto(`${BASE}/admin/refunds`, { waitUntil: "domcontentloaded" });
    await s.page.waitForFunction(() => document.querySelector('[data-testid="admin-refunds"]')?.getAttribute("data-state") === "denied", null, { timeout: 15000 }).catch(() => {});
    check((await s.page.getByTestId("admin-refunds").innerText()).trim() === "Not found" && (await s.page.locator("[data-refund]").count()) === 0, `${name} admin: a signed-in person who is not on the list sees "Not found"`);
    await s.ctx.close();
  }

  // 3. On the list.
  {
    const s = await open(viewport, { mockAdmin: true, refunds: REFUNDS() });
    await s.page.goto(`${BASE}/admin/refunds`, { waitUntil: "domcontentloaded" });
    const root = s.page.getByTestId("admin-refunds");
    await s.page.locator("[data-refund]").first().waitFor({ timeout: 15000 });
    const rows = s.page.locator("[data-refund]");
    check((await rows.count()) === 3, `${name} admin: one row per refund owed`);
    const first = rows.nth(0);
    const t = (await first.innerText()).replace(/\s+/g, " ");
    check(/AED 29\.50 of AED 59\.00 paid/.test(t) && /Ziina reference: pi_synthetic_soon_0001/.test(t) && /Paid \d+ \w+ \d{4} · account deleted \d+ \w+ \d{4}/.test(t), `${name} admin: a row has the amount owed, what was paid, the Ziina reference and both dates`, t);
    check(/refund by \d+ \w+ \d{4} \(3 days left\)/.test(t), `${name} admin: and the last day the provider can still refund it`, t);
    check(/Test payment: no real money was taken/.test(await rows.nth(1).innerText()), `${name} admin: a test payment says there is nothing to send`);
    check(/USD 13\.48 of USD 26\.96 paid/.test(await rows.nth(2).innerText()) && /PayPal reference/.test(await rows.nth(2).innerText()), `${name} admin: a PayPal row is in dollars`);
    const text = await root.innerText();
    check(!/@|example\.com|Accountant|Senior|applicant|name:/i.test(text), `${name} admin: NO EMAIL, NAME OR CV on the page`, text.slice(0, 200));
    check(/Marking it paid sends no money/.test(text), `${name} admin: it says that marking paid sends no money`);

    await first.locator("[data-mark-paid]").click();
    const confirm = first.locator("[data-confirm-paid]");
    check((await confirm.innerText()) === "Yes, I refunded AED 29.50" && s.state.refundPosts.length === 0, `${name} admin: "Mark as paid" asks first, with the amount, and has sent nothing yet`, await confirm.innerText());
    await shot(s.page, `admin-refunds-${name}`);
    await first.getByRole("button", { name: "Not yet" }).click();
    check((await first.locator("[data-mark-paid]").count()) === 1 && s.state.refundPosts.length === 0, `${name} admin: "Not yet" backs out`);
    await first.locator("[data-mark-paid]").click();
    await first.locator("[data-confirm-paid]").click();
    await s.page.locator("[data-refund-done]").waitFor({ timeout: 8000 });
    check(JSON.stringify(s.state.refundPosts) === JSON.stringify([{ id: "11111111-1111-4111-8111-111111111111", paid: true }]), `${name} admin: confirming sends the id and "paid", nothing else`, s.state.refundPosts);
    check((await s.page.locator("[data-refund]").count()) === 2 && (await s.page.locator("[data-refund-done]").count()) === 1, `${name} admin: the row moves to "Marked as paid"`);
    await s.page.locator("[data-undo]").click();
    await s.page.waitForFunction(() => document.querySelectorAll("[data-refund]").length === 3, null, { timeout: 8000 }).catch(() => {});
    check((await s.page.locator("[data-refund]").count()) === 3 && s.state.refundPosts.at(-1).paid === false, `${name} admin: Undo puts it back`);

    const small = await root.evaluate((el) => [...el.querySelectorAll("button")].map((e) => [e.textContent.trim().slice(0, 20), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h > 0 && h < 44));
    check(small.length === 0, `${name} admin: every button is at least 44px tall`, small);
    await noSideScroll(s.page, `${name} admin`);
    await axe(s.page, `${name} admin`, '[data-testid="admin-refunds"]');
    const ev = await events(s.page);
    check(!JSON.stringify(ev).includes("pi_synthetic") && !ev.some((e) => /refund|admin/i.test(e.event)), `${name} admin: no event is sent from this page, and no reference is in any event`, ev.map((e) => e.event));
    check(!s.page.url().includes("pi_") && !s.page.url().includes("1111"), `${name} admin: nothing about a payment is in the address`);
    await s.ctx.close();
  }
  {
    const s = await open(viewport, { mockAdmin: true, refunds: { open: [], done: [] } });
    await s.page.goto(`${BASE}/admin/refunds`, { waitUntil: "domcontentloaded" });
    await s.page.getByTestId("admin-refunds-empty").waitFor({ timeout: 15000 }).catch(() => {});
    check((await s.page.getByTestId("admin-refunds-empty").innerText()) === "Nothing is owed.", `${name} admin: an empty list says so`);
    await s.ctx.close();
  }
}

/** Find a payment (22 Dec 2026): the refund that was sent before the dispute began can still be marked. */
async function adminFind(viewport, name) {
  const s = await open(viewport, { mockAdmin: true, refunds: { open: [], done: [] } });
  const id = "33333333-3333-4333-8333-333333333333";
  let sent = false;
  await s.page.route("**/api/admin/payments", (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ payments: [{ id, provider: "ziina", reference: "pi_synthetic_disputed", packId: "starter", paidMinor: 2900, currency: "AED", status: "disputed", paidAt: "2026-12-10T08:00:00.000Z", test: false, unused: 0, dueMinor: 0, refundBy: "2027-02-08T08:00:00.000Z", createdAt: "2026-12-10T08:00:00.000Z", accountDeleted: false, listedMinor: 2900, refundSent: sent }] }) }));
  const posts = [];
  await s.page.route("**/api/admin/refunds", (r) => {
    if (r.request().method() !== "POST") return r.fallback();
    posts.push(r.request().postDataJSON());
    sent = true;
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, open: [], done: [] }) });
  });
  await s.page.goto(`${BASE}/admin/refunds`, { waitUntil: "domcontentloaded" });
  await s.page.locator("#payment-query").fill("pi_synthetic_disputed");
  await s.page.getByRole("button", { name: "Find", exact: true }).click();
  const row = s.page.locator("[data-payment]");
  await row.waitFor({ timeout: 15000 });
  check((await row.locator("[data-dispute-closed]").count()) === 1 && (await row.locator("[data-start-refund], [data-start-dispute]").count()) === 0, `${name} admin find: a disputed payment offers no refund`);
  await row.locator("[data-refund-was-sent]").click();
  check(/Only if you sent AED 29\.00 in Ziina before the dispute began/.test(await row.innerText()) && posts.length === 0, `${name} admin find: "I had already sent the refund" asks first`, await row.innerText());
  await axe(s.page, `${name} admin find`, '[data-testid="admin-payments"]');
  await noSideScroll(s.page, `${name} admin find`);
  await shot(s.page, `admin-find-${name}`);
  await row.locator("[data-confirm-action]").click();
  await s.page.waitForFunction(() => /already refunded/.test(document.querySelector("[data-admin-say]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check(JSON.stringify(posts) === JSON.stringify([{ id, paid: true }]) && (await row.locator("button").count()) === 0, `${name} admin find: it is marked once, and nothing is left to press`, posts);
  await s.ctx.close();
}

// ── The pricing page ───────────────────────────────────────────────────
async function pricing(viewport, name) {
  const { ctx, page } = await open(viewport, { balance: 0 });
  await page.goto(`${BASE}/credits`, { waitUntil: "networkidle" });
  await page.locator('[data-pack="job_hunter"] [data-pay="ziina"]').waitFor({ timeout: 20000 });
  const free = await page.getByTestId("credits-free-list").locator("li").evaluateAll((els) => els.map((e) => e.textContent.replace(/^✓\s*/, "").trim()));
  check(free.length === 6 && /PDF and Word, no watermark/.test(free[1]) && /No sign-up/.test(free[2]) && /First tailored CV/.test(free[4]) && free.every((f) => f.length <= 30), `${name} pricing: six short lines say what is free`, free);
  const ys = await page.evaluate(() => [document.querySelector('[data-testid="credits-free-list"]').getBoundingClientRect().top, document.querySelector("[data-pack]").getBoundingClientRect().top]);
  check(ys[0] < ys[1], `${name} pricing: the free list is above the packs`, ys);
  const packs = await page.locator("[data-pack]").evaluateAll((els) =>
    els.map((e) => ({
      id: e.getAttribute("data-pack"),
      name: e.querySelector("h2").textContent.trim(),
      hero: e.hasAttribute("data-hero"),
      w: Math.round(e.getBoundingClientRect().width),
      y: Math.round(e.getBoundingClientRect().top),
      primary: e.querySelectorAll(".kc-gold").length,
      x: Math.round(e.getBoundingClientRect().left),
      bg: getComputedStyle(e).backgroundColor,
      badge: e.querySelector("[data-karak-badge]")?.textContent.trim() ?? "",
      bestFor: e.querySelector("[data-best-for]")?.textContent.trim() ?? "",
      cvs: e.querySelector("[data-tailors]")?.textContent.replace(/\s+/g, " ").trim() ?? "",
      cvsSize: parseFloat(getComputedStyle(e.querySelector("[data-tailors] span")).fontSize),
      maths: e.querySelector("[data-maths]")?.textContent.trim() ?? "",
      rows: [...e.querySelectorAll("[data-row]")].map((r) => r.textContent.replace(/^✓\s*/, "").trim()),
      cta: e.querySelector('[data-pay="ziina"]')?.textContent.trim() ?? "",
      price: e.querySelector("[data-price]").textContent.trim(),
      priceSize: parseFloat(getComputedStyle(e.querySelector("[data-price]")).fontSize),
      struck: e.querySelectorAll("s").length,
    })),
  );
  check(packs[0].id === "job_hunter" && packs[0].hero && packs.filter((p) => p.hero).length === 1, `${name} pricing: Job Hunter is first and is the hero`, packs.map((p) => p.id));
  check(packs[0].primary === 1 && packs[1].primary === 0 && packs[2].primary === 0, `${name} pricing: the one primary button is the hero's`);
  check(packs[0].priceSize > packs[1].priceSize && packs[0].w >= packs[1].w && packs[0].y < packs[1].y, `${name} pricing: the hero is larger and above the other two`, packs.map((p) => [p.w, p.y, p.priceSize]));
  const byId = Object.fromEntries(packs.map((p) => [p.id, p]));
  check(byId.pro.name === "Career Marathon" && byId.job_hunter.name === "Job Hunter" && byId.starter.name === "Starter", `${name} pricing: the packs by name, and none is called Pro`, packs.map((p) => p.name));
  if (viewport.width >= 860) {
    check(byId.pro.x < byId.job_hunter.x && byId.job_hunter.x < byId.starter.x && Math.abs(byId.starter.y - byId.pro.y) < 2 && byId.job_hunter.y - byId.starter.y < 0 && byId.starter.y - byId.job_hunter.y < 40, `${name} pricing: three packs side by side, the largest first and Job Hunter in the middle`, packs.map((p) => [p.id, p.x, p.y]));
  } else {
    check(byId.job_hunter.y < byId.pro.y && byId.pro.y < byId.starter.y && Math.abs(byId.job_hunter.x - byId.pro.x) < 2, `${name} pricing: stacked, Job Hunter first`, packs.map((p) => [p.id, p.x, p.y]));
  }
  check(byId.job_hunter.badge === "◆Recommended" && byId.starter.badge === "" && byId.pro.badge === "" && byId.job_hunter.bg === "rgb(27, 42, 74)" && byId.starter.bg !== byId.job_hunter.bg, `${name} pricing: Job Hunter alone is recommended and in the premium colours`, [byId.job_hunter.badge, byId.job_hunter.bg, byId.starter.bg]);
  check(/^3 fitted CVs$/.test(byId.starter.cvs) && /^12 fitted CVs$/.test(byId.job_hunter.cvs) && /^30 fitted CVs$/.test(byId.pro.cvs) && packs.every((p) => p.cvsSize >= 36), `${name} pricing: the fitted CVs are the biggest thing on each card`, packs.map((p) => [p.cvs, p.cvsSize]));
  check(/trying it/.test(byId.starter.bestFor) && /active job hunt/.test(byId.job_hunter.bestFor) && /applying widely/.test(byId.pro.bestFor), `${name} pricing: a "Best for" line on each`, packs.map((p) => p.bestFor));
  check(byId.starter.maths === "That works out at AED 9.67 for each fitted CV." && byId.job_hunter.maths === "That works out at AED 4.92 for each fitted CV." && byId.pro.maths === "That works out at AED 3.30 for each fitted CV.", `${name} pricing: the price of a fitted CV, worked out from the price`, packs.map((p) => p.maths));
  check(packs.every((p) => p.rows.length === 6) && byId.starter.rows[1] === "Paid as 3,000 credits" && byId.job_hunter.rows[1] === "Paid as 12,000 credits" && byId.pro.rows[1] === "Paid as 30,000 credits" && /^Or 10 full job packs/.test(byId.job_hunter.rows[0]) && /^Or 2 full job packs/.test(byId.starter.rows[0]) && /^Or 25 full job packs/.test(byId.pro.rows[0]), `${name} pricing: the rows that differ are numbers (2 / 10 / 25 job packs; the credits)`, packs.map((p) => p.rows.slice(0, 2)));
  check([2, 3, 4, 5].every((i) => byId.starter.rows[i] === byId.job_hunter.rows[i] && byId.pro.rows[i] === byId.job_hunter.rows[i]) && /Valid for 12 months/.test(byId.pro.rows[4]) && /Refund within 60 days; in full in the first 30 if unused/.test(byId.pro.rows[5]), `${name} pricing: the other four rows are the same on all three, expiry and refund included`, byId.pro.rows.slice(2));
  check(byId.job_hunter.cta === "Get 12,000 credits" && byId.starter.cta === "Get 3,000 credits" && byId.pro.cta === "Get 30,000 credits", `${name} pricing: each button says what you get`, packs.map((p) => p.cta));
  const pageText = await page.getByTestId("credits-page").innerText();
  check(!/get hired|guarantee|hurry|limited time|only \d+ left|last chance|most popular/i.test(pageText), `${name} pricing: no promise of a job, no urgency, no claim about other buyers`);
  check(JSON.stringify(packs.map((p) => p.price)) === JSON.stringify(["AED 59", "AED 99", "AED 29"]) && packs.every((p) => p.struck === 0), `${name} pricing: full prices, and nothing crossed out while no offer is dated`, packs.map((p) => p.price));
  const spend = (await page.getByTestId("credits-spend-list").innerText()).replace(/\s+/g, " ");
  // The bullet-fix session is on sale only in a build where the AI fixes are switched on too (SMOKE_FIXES=on).
  const FIXES = process.env.SMOKE_FIXES === "on";
  check(/1,000/.test(spend) && /1,200/.test(spend) && /300/.test(spend) && /200/.test(spend) && !/template/i.test(spend) && /AI bullet-fix session 100/.test(spend) === FIXES, `${name} pricing: prices are listed only for what can be bought today${FIXES ? " (the bullet-fix session among them)" : ""}`, spend);
  const refund = await page.getByTestId("credits-refund").innerText();
  check(/for 60 days after you buy a pack/.test(refund) && /in full in the first 30 days/.test(refund) && /After 60 days there is no refund/.test(refund) && /never stops you building or downloading your CV/.test(refund), `${name} pricing: the refund rule and the free promise are on the page`, refund);
  check((await page.getByRole("link", { name: "My applications" }).getAttribute("href")) === "/dashboard", `${name} pricing: a link to the dashboard`);
  await noSideScroll(page, `${name} pricing`);
  await axe(page, `${name} pricing`, '[data-testid="credits-page"]');
  await shot(page, `pricing-${name}`);
  await ctx.close();
}

// ── Coming back from the payment page ──────────────────────────────────
async function payStates(viewport, name) {
  // 1. Paid: the thank-you screen.
  for (const reducedMotion of [false, true]) {
    const tag = `${name} success${reducedMotion ? " (reduced motion)" : ""}`;
    const s = await open(viewport, { balance: 12000, reducedMotion });
    await s.page.goto(`${BASE}/credits?back=paid&pack=job_hunter`, { waitUntil: "domcontentloaded" });
    const state = s.page.getByTestId("credits-back");
    await state.waitFor({ timeout: 20000 });
    await s.page.waitForFunction(() => document.querySelector("[data-balance]")?.textContent === "12,000", null, { timeout: 8000 }).catch(() => {});
    if (!reducedMotion) {
      const text = (await state.innerText()).replace(/\s+/g, " ");
      check((await s.page.getByTestId("credits-page").getAttribute("data-view")) === "success" && (await s.page.locator("[data-pack]").count()) === 0, `${tag}: a whole screen of its own, with no packs under it`);
      check(/Payment received\. Your credits are ready — fit your CV to the next job\. One payment/.test(text) && !/You're Pro/.test(text), `${tag}: the payment and the credits, and no "Pro" the server has not said`, text.slice(0, 200));
      check((await s.page.getByTestId("credits-added").innerText()).replace(/\s+/g, " ") === "Just added +12,000 credits, valid for 12 months", `${tag}: what was just added, big`, await s.page.getByTestId("credits-added").innerText());
      check((await s.page.locator("[data-balance]").innerText()) === "12,000" && parseFloat(await s.page.locator("[data-balance]").evaluate((e) => getComputedStyle(e).fontSize)) >= 28, `${tag}: the new balance, big`);
      const next = await state.locator("[data-next]").evaluateAll((els) => els.map((e) => `${e.textContent.trim()}→${e.getAttribute("href")}:${e.className}`));
      check(JSON.stringify(next) === JSON.stringify(["Tailor my CV for a job→/jd-match:kc-gold", "Go to my dashboard→/dashboard:kc-ghost", "Build my CV→/builder:kc-ghost"]), `${tag}: three next steps, tailoring first and primary`, next);
      check(/We can't promise the job\./.test(text) && !/get hired|guarantee/i.test(text), `${tag}: warm, and honest about what it cannot promise`);
      check((await state.locator("[data-karak-badge]").innerText()).includes("Karak Credits"), `${tag}: the Karak badge`);
      check(!s.page.url().includes("back=") && !s.page.url().includes("pack="), `${tag}: the words are taken out of the address`, s.page.url());
      check((await s.page.evaluate(() => document.activeElement?.tagName)) === "H1", `${tag}: the heading takes the keyboard, so a screen reader announces it`);
      const small = await state.evaluate((el) => [...el.querySelectorAll("a, button")].map((e) => [e.textContent.trim().slice(0, 20), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 44));
      check(small.length === 0, `${tag}: every action is at least 44px tall`, small);
      const confetti = await s.page.locator("[data-confetti]").evaluate((el) => ({ shown: getComputedStyle(el).display !== "none", pieces: el.children.length, anim: getComputedStyle(el.children[0]).animationName, loops: getComputedStyle(el.children[0]).animationIterationCount, hidden: el.getAttribute("aria-hidden") }));
      check(confetti.shown && confetti.pieces === 14 && confetti.anim === "kc-fall" && confetti.loops === "1" && confetti.hidden === "true", `${tag}: confetti, once, and hidden from screen readers`, confetti);
      await noSideScroll(s.page, tag);
      // The text fades in once (0.45 s): the contrast that counts is the one that stays.
      await s.page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.animationName === "kc-rise").map((a) => a.finished.catch(() => {}))));
      await axe(s.page, tag, '[data-testid="credits-page"]');
      await s.page.waitForTimeout(700);
      await shot(s.page, `success-${name}`);
      const ev = await events(s.page);
      check(ev.some((e) => e.event === "checkout_completed" && e.outcome === "paid") && !JSON.stringify(ev).includes("12000") && !JSON.stringify(ev).includes("job_hunter"), `${tag}: checkout_completed is sent, without the amount or the pack`, ev.filter((e) => e.event.startsWith("checkout")));
      await s.page.getByTestId("credits-buy-more").click();
      await s.page.locator('[data-pack="job_hunter"]').waitFor({ timeout: 8000 });
      check((await s.page.getByTestId("credits-back").count()) === 0, `${tag}: "See the packs again" goes back to the pricing page`);
    } else {
      const still = await s.page.locator("[data-confetti]").evaluate((el) => getComputedStyle(el).display);
      const rise = await s.page.locator(".kc-rise").first().evaluate((el) => getComputedStyle(el).animationName);
      check(still === "none" && rise === "none", `${tag}: no confetti and no movement at all`, [still, rise]);
      check((await s.page.getByTestId("credits-added").count()) === 1 && (await s.page.locator("[data-balance]").innerText()) === "12,000", `${tag}: and nothing else is missing`);
      await shot(s.page, `success-reduced-motion-${name}`);
    }
    await s.ctx.close();
  }
  // A success with no pack named (an older link): the balance, and no invented figure.
  {
    const s = await open(viewport, { balance: 3000 });
    await s.page.goto(`${BASE}/credits?back=paid&pack=platinum`, { waitUntil: "domcontentloaded" });
    await s.page.getByTestId("credits-back").waitFor({ timeout: 20000 });
    check((await s.page.getByTestId("credits-added").count()) === 0 && (await s.page.getByTestId("credits-back").getAttribute("data-back")) === "paid", `${name} success: a pack name that is not ours shows no "added" figure`);
    await s.ctx.close();
  }

  // 2. Pending, then found.
  {
    const s = await open(viewport, { balance: 0 });
    await s.page.goto(`${BASE}/credits?back=pending`, { waitUntil: "domcontentloaded" });
    const state = s.page.getByTestId("credits-back");
    await state.waitFor({ timeout: 20000 });
    const text = (await state.innerText()).replace(/\s+/g, " ");
    check((await state.getAttribute("data-back")) === "pending" && /Almost there: your payment is being confirmed/.test(text) && /No credits have been added yet\./.test(text) && /You do not need to pay again\./.test(text), `${name} pending: says it is being confirmed, that nothing was added, and not to pay again`, text);
    const again = s.page.getByTestId("credits-check-again");
    check((await again.innerText()) === "Check again" && (await again.evaluate((e) => e.getBoundingClientRect().height)) >= 44, `${name} pending: "Check again" is there, full size`);
    check((await s.page.locator('[data-pack="job_hunter"]').count()) === 1, `${name} pending: the packs stay on the page`);
    await axe(s.page, `${name} pending`, '[data-testid="credits-page"]');
    await state.scrollIntoViewIfNeeded();
    await shot(s.page, `pending-${name}`);
    await again.click();
    await s.page.waitForTimeout(700);
    check((await state.getAttribute("data-back")) === "pending", `${name} pending: still pending after a check that found nothing`);
    s.state.balance = 12000;
    s.state.justPaidCredits = 12000;
    await again.click();
    await s.page.getByTestId("credits-added").waitFor({ timeout: 8000 }).catch(() => {});
    s.state.justPaidCredits = 0;
    check((await s.page.getByTestId("credits-back").getAttribute("data-back")) === "paid" && (await s.page.getByTestId("credits-added").innerText()).includes("+12,000") && (await s.page.locator("[data-balance]").innerText()) === "12,000", `${name} pending: when the provider confirms, "Check again" turns it into the thank-you screen with +12,000`);
    await s.ctx.close();
  }

  // 3. Failed and cancelled.
  for (const [word, title, body] of [
    ["failed", "That payment did not go through", /The payment did not go through and you were not charged\. Nothing was added to your balance\./],
    ["cancelled", "You left the payment page", /If you did pay, your credits appear here by themselves; do not pay again\./],
  ]) {
    const s = await open(viewport, { balance: 0 });
    await s.page.goto(`${BASE}/credits?back=${word}`, { waitUntil: "domcontentloaded" });
    const state = s.page.getByTestId("credits-back");
    await state.waitFor({ timeout: 20000 });
    check((await state.locator("h1").innerText()) === title && body.test((await state.innerText()).replace(/\s+/g, " ")), `${name} ${word}: a clear state that says what is known about the money`, await state.innerText());
    check((await state.locator("[data-karak-badge], [data-confetti]").count()) === 0, `${name} ${word}: no celebration`);
    const retry = s.page.getByTestId("credits-try-again");
    check((await retry.getAttribute("href")) === "#packs" && (await s.page.locator("#packs [data-pack]").count()) === 3, `${name} ${word}: "Choose a pack" leads to the packs on the same page`);
    await state.scrollIntoViewIfNeeded();
    await shot(s.page, `${word}-${name}`);
    await s.ctx.close();
  }
}

// ── The balance in the header ──────────────────────────────────────────
async function headerPill(viewport, name) {
  // Signed in: on every screen that has the header.
  {
    const s = await open(viewport, { balance: 3000 });
    for (const [path, label] of [["/jd-match", "JD Match"], ["/cover-letter", "cover letter"], ["/linkedin-message", "recruiter message"], ["/credits", "credits"]]) {
      await s.page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
      const pill = s.page.getByTestId("credits-pill");
      await pill.waitFor({ timeout: 20000 }).catch(() => {});
      const got = (await pill.count()) === 1 ? { text: (await pill.innerText()).replace(/\s+/g, " "), href: await pill.getAttribute("href"), inHeader: await pill.evaluate((e) => Boolean(e.closest("header"))), h: await pill.evaluate((e) => e.getBoundingClientRect().height), bg: await pill.evaluate((e) => getComputedStyle(e).backgroundColor), name: await pill.getAttribute("aria-label") } : null;
      check(got !== null && /^◆ ?3,000 credits$/.test(got.text) && got.href === "/dashboard" && got.inHeader && got.h >= 44 && got.bg === "rgb(27, 42, 74)" && got.name === "Karak Credits: 3,000. Open my dashboard", `${name} header, ${label}: the balance pill, in the premium colours, leading to the dashboard`, got);
      await noSideScroll(s.page, `${name} header, ${label}`);
      const cut = await pill.evaluate((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > document.documentElement.clientWidth; });
      check(!cut, `${name} header, ${label}: the pill is fully on screen`);
      if (path === "/jd-match") {
        await axe(s.page, `${name} header`, "header");
        await shot(s.page, `header-pill-${name}`);
      }
    }
    // It follows the balance without a reload.
    await s.page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
    await analyse(s.page);
    await s.page.locator('[data-tailor-cost="choice"]').waitFor({ timeout: 8000 }).catch(() => {});
    await s.page.locator("[data-application-pack]").getByRole("button", { name: "Tailor my CV" }).click();
    await s.page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
    await s.page.waitForFunction(() => document.querySelector("[data-pill-balance]")?.textContent === "2,000", null, { timeout: 8000 }).catch(() => {});
    check((await s.page.locator("[data-pill-balance]").innerText()) === "2,000", `${name} header: after a spend the pill shows the new balance with no reload`);
    await s.ctx.close();
  }
  // A visitor: the header is what it was.
  {
    const s = await open(viewport, { signedIn: false });
    for (const path of ["/jd-match", "/cover-letter", "/linkedin-message", "/credits"]) {
      await s.page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
      await s.page.locator("header").first().waitFor({ timeout: 20000 });
      await s.page.waitForTimeout(900);
      check((await s.page.getByTestId("credits-pill").count()) === 0, `${name} header, signed out, ${path}: no pill, and nothing left in its place`);
    }
    await s.ctx.close();
  }
}

// ── The way between the builder, dashboard, checker, JD Match and credits ──
async function navigation(viewport, name) {
  const phone = viewport.width < 600;
  const clip = { x: 0, y: 0, width: viewport.width, height: 150 };
  const headerShot = async (page, file) => {
    if (process.env.SMOKE_SHOTS) await page.screenshot({ path: `${process.env.SMOKE_SHOTS.replace(/\\/g, "/")}/${file}.png`, clip });
  };

  // 1. Signed in: the builder.
  {
    const s = await open(viewport, { balance: 24000 });
    const asked = [];
    s.page.on("request", (r) => {
      const u = new URL(r.url());
      if (u.pathname.startsWith("/api/")) asked.push(u.pathname);
    });
    await s.page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
    const link = s.page.getByTestId("dashboard-link");
    await link.waitFor({ timeout: 30000 });
    const got = await link.evaluate((e) => {
      const r = e.getBoundingClientRect();
      const bar = e.parentElement.parentElement;
      return { href: e.getAttribute("href"), name: e.getAttribute("aria-label"), text: e.innerText.trim(), cls: e.className, left: r.left, right: r.right, w: Math.round(r.width), h: Math.round(r.height), barOver: bar.scrollWidth - bar.clientWidth, vw: document.documentElement.clientWidth };
    });
    check(got.href === "/dashboard" && got.name === "My dashboard" && /cv-top-btn-secondary/.test(got.cls), `${name} builder, signed in: a "My dashboard" button in the top bar, like its neighbours`, got);
    // The bar decides when its buttons show a label (its own width rule). The new one must do what its neighbour does.
    const neighbour = await s.page.locator('a[aria-label="Match to a job"]').first().evaluate((e) => e.innerText.trim()).catch(() => null);
    check(phone ? got.text === "" : (got.text === "My dashboard") === (neighbour === "Match to a job"), `${name} builder: ${phone ? "icon only on a phone, still named for a screen reader" : "it shows its label exactly when its neighbour does"}`, [got.text, neighbour]);
    if (!phone) {
      await s.page.setViewportSize({ width: 1680, height: 900 });
      await s.page.waitForTimeout(300);
      const wide = await s.page.evaluate(() => [document.querySelector('[data-testid="dashboard-link"]').innerText.trim(), document.querySelector('a[aria-label="Match to a job"]').innerText.trim()]);
      check(wide[0] === "My dashboard" && wide[1] === "Match to a job", `${name} builder at 1680px: the label "My dashboard" is shown`, wide);
      await s.page.setViewportSize(viewport);
    }
    check(got.left >= 0 && got.right <= got.vw && got.barOver <= 0, `${name} builder: the top bar does not overflow and the button is fully on screen`, got);
    await noSideScroll(s.page, `${name} builder`);
    const bar = await link.evaluate((e) => e.parentElement.parentElement.innerText);
    check(!/credit|karak|\d{1,3},\d{3}/i.test(bar) && (await s.page.getByTestId("credits-pill").count()) === 0, `${name} builder: NO balance, no pill and no word about credits in the header`, bar.replace(/\s+/g, " "));
    await s.page.waitForTimeout(1200);
    check(!asked.some((a) => a.startsWith("/api/credits")), `${name} builder: the builder asks the credits routes nothing`, [...new Set(asked)]);
    await headerShot(s.page, `nav-builder-${name}`);
    // Narrower and wider phones: still no overflow.
    if (phone) {
      for (const w of [360, 412]) {
        await s.page.setViewportSize({ width: w, height: 800 });
        await s.page.waitForTimeout(300);
        const fit = await s.page.evaluate(() => {
          const e = document.querySelector('[data-testid="dashboard-link"]');
          const bar = e.parentElement.parentElement;
          const r = e.getBoundingClientRect();
          return { over: bar.scrollWidth - bar.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth, right: Math.round(r.right), vw: document.documentElement.clientWidth, download: Math.round([...bar.querySelectorAll("button")].at(-1).getBoundingClientRect().right) };
        });
        check(fit.over <= 0 && fit.page <= 0 && fit.right <= fit.vw && fit.download <= fit.vw, `${name} builder at ${w}px: nothing in the top bar is pushed off screen`, fit);
      }
      await s.page.setViewportSize(viewport);
    }
    await axe(s.page, `${name} builder header`, '[data-testid="dashboard-link"]');

    // 2. The checker.
    asked.length = 0;
    await s.page.goto(`${BASE}/resume-checker`, { waitUntil: "domcontentloaded" });
    const cl = s.page.getByTestId("dashboard-link");
    await cl.waitFor({ timeout: 30000 });
    const c = await cl.evaluate((e) => { const r = e.getBoundingClientRect(); return { href: e.getAttribute("href"), text: e.innerText.trim(), h: Math.round(r.height), left: r.left, right: r.right, vw: document.documentElement.clientWidth }; });
    check(c.href === "/dashboard" && c.text === "My dashboard" && c.h >= 44 && c.left >= 0 && c.right <= c.vw, `${name} checker, signed in: a plain "My dashboard" link, full size and on screen`, c);
    check((await s.page.getByTestId("credits-pill").count()) === 0, `${name} checker: no balance pill`);
    await s.page.waitForTimeout(1000);
    check(!asked.some((a) => a.startsWith("/api/credits")), `${name} checker: the checker asks the credits routes nothing`, [...new Set(asked)]);
    await noSideScroll(s.page, `${name} checker`);
    await axe(s.page, `${name} checker header`, '[data-testid="dashboard-link"]');
    await headerShot(s.page, `nav-checker-${name}`);
    await s.ctx.close();
  }

  // 3. The dashboard's nav, and the round trip.
  {
    const s = await open(viewport, { balance: 24000 });
    await s.page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
    const nav = s.page.getByTestId("app-nav");
    await nav.waitFor({ timeout: 30000 });
    await s.page.locator("[data-balance]").waitFor({ timeout: 15000 });
    const items = await nav.locator("[data-nav]").evaluateAll((els) => els.map((e) => `${e.textContent.trim()}|${e.tagName}|${e.getAttribute("href") ?? ""}|${e.getAttribute("aria-current") ?? ""}|${Math.round(e.getBoundingClientRect().height)}`));
    check(JSON.stringify(items) === JSON.stringify(["Dashboard|SPAN||page|44", "My main CV|A|/builder||44", "Check my CV|A|/resume-checker||44", "Tailor for a job|A|/jd-match||44", "Credits|A|/credits||44"]), `${name} dashboard nav: five places, this page marked and not a link, each 44px tall`, items);
    const order = await s.page.evaluate(() => [document.querySelector('[data-testid="app-nav"]').getBoundingClientRect().top, document.querySelector('[data-testid="dashboard-balance"]').getBoundingClientRect().top, document.querySelector('[data-testid="dashboard-account"]').getBoundingClientRect().top]);
    check(order[0] < order[1] && order[1] < order[2], `${name} dashboard nav: the navigation is at the top; the account actions are at the bottom`, order);
    await noSideScroll(s.page, `${name} dashboard nav`);
    await axe(s.page, `${name} dashboard nav`, '[data-testid="app-nav"]');
    await headerShot(s.page, `nav-dashboard-${name}`);

    // dashboard → builder
    await nav.locator('[data-nav="builder"]').click();
    await s.page.waitForURL(/\/builder/, { timeout: 20000 });
    const first = s.page.getByLabel(/^First name/);
    await first.waitFor({ timeout: 30000 });
    check((await first.inputValue()) === "Pack", `${name} round trip: dashboard → builder opens the CV that was there`);
    const headline = s.page.getByLabel(/^Headline/);
    await headline.fill("Senior Accountant, round trip");
    await headline.blur();
    await s.page.waitForTimeout(1800);
    const draft = await storedCv(s.page);
    check(draft.includes("Senior Accountant, round trip"), `${name} round trip: an edit in the builder is saved in the browser`);
    // builder → dashboard, by the new link
    const back = s.page.getByTestId("dashboard-link");
    await back.waitFor({ timeout: 15000 });
    await back.click();
    await s.page.waitForURL(/\/dashboard/, { timeout: 20000 });
    await s.page.locator("[data-balance]").filter({ hasText: /\d/ }).waitFor({ timeout: 15000 }).catch(() => {});
    check((await s.page.getByTestId("dashboard-welcome").innerText()).startsWith("Welcome back") && (await s.page.locator("[data-balance]").innerText()) === "24,000", `${name} round trip: builder → dashboard, still signed in, balance there`);
    check((await storedCv(s.page)) === draft, `${name} round trip: the dashboard did not touch the CV draft`);
    // dashboard → builder again
    await s.page.getByTestId("app-nav").locator('[data-nav="builder"]').click();
    await s.page.waitForURL(/\/builder/, { timeout: 20000 });
    await s.page.getByLabel(/^Headline/).waitFor({ timeout: 30000 });
    await s.page.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value === "Senior Accountant, round trip"), null, { timeout: 10000 }).catch(() => {});
    check((await s.page.getByLabel(/^Headline/).inputValue()) === "Senior Accountant, round trip" && (await s.page.getByLabel(/^First name/).inputValue()) === "Pack", `${name} round trip: back in the builder the draft is as it was left, edit included`);
    // Drawn once the account has answered, which can be after the form.
    await s.page.getByTestId("dashboard-link").first().waitFor({ timeout: 15000 }).catch(() => {});
    check((await s.page.getByTestId("dashboard-link").count()) === 1, `${name} round trip: and the person is still signed in`);
    // The browser's own Back button.
    await s.page.goBack();
    await s.page.waitForURL(/\/dashboard/, { timeout: 20000 }).catch(() => {});
    await s.page.goForward();
    await s.page.getByLabel(/^Headline/).waitFor({ timeout: 30000 });
    await s.page.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value === "Senior Accountant, round trip"), null, { timeout: 10000 }).catch(() => {});
    check((await s.page.getByLabel(/^Headline/).inputValue()) === "Senior Accountant, round trip", `${name} round trip: the browser's Back and Forward keep the draft too`);
    await s.ctx.close();
  }

  // 4. The other pages: the link beside the balance, and the nav on the credits page.
  {
    const s = await open(viewport, { balance: 24000 });
    for (const [path, label] of [["/jd-match", "JD Match"], ["/cover-letter", "cover letter"], ["/linkedin-message", "recruiter message"]]) {
      await s.page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
      await s.page.getByTestId("credits-pill").waitFor({ timeout: 30000 }).catch(() => {});
      const h = await s.page.locator("header").first().evaluate((el) => ({ link: el.querySelector('[data-testid="dashboard-link"]')?.innerText.trim() ?? null, pill: el.querySelector('[data-testid="credits-pill"]')?.innerText.replace(/\s+/g, " ").trim() ?? null, pills: el.querySelectorAll('[data-testid="credits-pill"]').length, over: el.scrollWidth - el.clientWidth }));
      check(h.link === "My dashboard" && /24,000 credits/.test(h.pill ?? "") && h.pills === 1 && h.over <= 0, `${name} ${label}: "My dashboard" beside the balance pill, once each, no overflow`, h);
      await noSideScroll(s.page, `${name} ${label} nav`);
    }
    await s.page.goto(`${BASE}/credits`, { waitUntil: "domcontentloaded" });
    await s.page.getByTestId("app-nav").waitFor({ timeout: 30000 });
    await s.page.getByTestId("credits-pill").waitFor({ timeout: 15000 }).catch(() => {});
    const cur = await s.page.getByTestId("app-nav").locator("[aria-current=page]").innerText();
    check(cur === "Credits" && (await s.page.getByTestId("app-nav").locator('[data-nav="dashboard"]').getAttribute("href")) === "/dashboard" && (await s.page.getByTestId("credits-pill").count()) === 1, `${name} credits page: the same nav with "Credits" marked, the dashboard one tap away, the pill kept`);
    await headerShot(s.page, `nav-credits-${name}`);
    await s.ctx.close();
  }

  // 5. A visitor: the builder and the checker are exactly as they were.
  {
    const s = await open(viewport, { signedIn: false });
    for (const path of ["/builder", "/resume-checker"]) {
      await s.page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
      await s.page.waitForTimeout(1500);
      check((await s.page.getByTestId("dashboard-link").count()) === 0 && (await s.page.getByTestId("credits-pill").count()) === 0 && (await s.page.getByTestId("app-nav").count()) === 0, `${name} signed out, ${path}: no dashboard link, no pill, no nav`);
    }
    await s.page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
    await s.page.getByLabel(/^First name/).waitFor({ timeout: 30000 });
    await headerShot(s.page, `nav-builder-signed-out-${name}`);
    await s.ctx.close();
  }
}

// ── After a download, and the price in JD Match's introduction ─────────
async function afterDownload(viewport, name) {
  const download = async (page) => {
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    const btn = page.getByRole("button", { name: /Download CV as PDF|Download my CV/ }).first();
    await btn.waitFor({ timeout: 30000 });
    const got = page.waitForEvent("download", { timeout: 90000 }).catch(() => null);
    await btn.click();
    await page.getByRole("button", { name: /Export anyway|Download anyway/ }).first().click({ timeout: 4000 }).catch(() => {});
    const file = await got;
    await page.locator("[data-download-support-card]").waitFor({ timeout: 30000 });
    return file;
  };

  // Signed in.
  {
    const s = await open(viewport, { balance: 24000 });
    const file = await download(s.page);
    check(file !== null && /\.pdf$/.test(file?.suggestedFilename() ?? ""), `${name} after download, signed in: the PDF downloaded first`);
    const card = s.page.locator("[data-download-support-card]");
    const row = card.locator("[data-dashboard-row]");
    await row.waitFor({ timeout: 10000 }).catch(() => {});
    const got = await card.evaluate((el) => {
      const kids = [...el.children];
      const r = el.querySelector("[data-dashboard-row]");
      const a = r?.querySelector("a");
      return {
        rows: kids.map((k) => (k.hasAttribute("data-dashboard-row") ? "dashboard" : k.hasAttribute("data-next-step-row") ? "next" : k.hasAttribute("data-follow-row") ? "follow" : k.querySelector('[aria-label="Dismiss"]') ? "sentence" : "ask")),
        text: r?.innerText.replace(/\s+/g, " ").trim() ?? null,
        href: a?.getAttribute("href") ?? null,
        h: a ? Math.round(a.getBoundingClientRect().height) : 0,
        cardText: el.innerText,
        over: el.scrollWidth - el.clientWidth,
        ordered: (() => { const q = (sel) => el.querySelector(sel); const seq = [q('[data-testid="share-row"]'), q("[data-dashboard-row]"), q("[data-support-line]"), el.lastElementChild].filter((n, i) => n || i !== 2); return seq.every(Boolean) && seq.slice(1).every((n, i) => seq[i].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) && q('[data-testid="share-row"]').nextElementSibling === q("[data-dashboard-row]"); })(),
        dash: el.querySelectorAll("[data-dashboard-row]").length,
        line: Boolean(el.querySelector("[data-support-line]")),
      };
    });
    check(got.rows.length === (got.line ? 3 : 2) && got.ordered && got.dash === 1, `${name} after download: share actions, the dashboard row directly under them, the support line, then the one row for this export`, got.rows);
    check(got.text === "Keeping track of where you applied? Go to my dashboard" && got.href === "/dashboard" && got.h >= 44, `${name} after download: "Go to my dashboard", a full-size link`, got);
    check(!/credit|\d{1,3},\d{3}/i.test(got.cardText) && (await s.page.getByTestId("credits-pill").count()) === 0, `${name} after download: no balance and no word about credits on the card`, got.cardText.replace(/\s+/g, " ").slice(0, 200));
    check(got.over <= 0, `${name} after download: the card does not overflow`);
    await noSideScroll(s.page, `${name} after download`);
    await axe(s.page, `${name} after download`, "[data-download-support-card]");
    if (process.env.SMOKE_SHOTS) await card.screenshot({ path: `${process.env.SMOKE_SHOTS.replace(/\\/g, "/")}/after-download-signed-in-${name}.png` });
    // The builder saves on a delay; let its own last write land before reading "before".
    await s.page.waitForTimeout(2500);
    const cv = await storedCv(s.page);
    await row.locator("a").click();
    await s.page.waitForURL(/\/dashboard/, { timeout: 20000 });
    await s.page.locator("[data-balance]").waitFor({ timeout: 15000 });
    await s.page.waitForFunction(() => document.querySelector("[data-balance]")?.textContent === "24,000", null, { timeout: 10000 }).catch(() => {});
    const afterCv = await storedCv(s.page);
    check((await s.page.locator("[data-balance]").innerText()) === "24,000" && afterCv === cv, `${name} after download: the row leads to the dashboard, signed in, the CV untouched`, [await s.page.locator("[data-balance]").innerText(), afterCv === cv, afterCv.length, cv.length]);
    // A second download: still one row of the rotation, still the dashboard row last.
    await download(s.page);
    const again = await s.page.locator("[data-download-support-card]").evaluate((el) => ({ kids: el.children.length, line: Boolean(el.querySelector("[data-support-line]")), dash: el.querySelectorAll("[data-dashboard-row]").length, under: el.querySelector('[data-testid="share-row"]')?.nextElementSibling?.hasAttribute("data-dashboard-row") ?? false }));
    check(again.kids === (again.line ? 3 : 2) && again.dash === 1 && again.under, `${name} after a second download: one ask row as before, the dashboard row still under the share actions`, again);
    await s.ctx.close();
  }

  // A visitor: the card is what it was.
  {
    const s = await open(viewport, { signedIn: false });
    const file = await download(s.page);
    const card = s.page.locator("[data-download-support-card]");
    await s.page.waitForTimeout(800);
    const kids = await card.evaluate((el) => el.children.length - (el.querySelector("[data-support-line]") ? 1 : 0));
    check(file !== null && (await card.locator("[data-dashboard-row]").count()) === 0 && kids === 2 && !/dashboard/i.test(await card.innerText()), `${name} after download, signed out: the card is the share actions, a line if there is one, and one row; no dashboard`, kids);
    if (process.env.SMOKE_SHOTS) await card.screenshot({ path: `${process.env.SMOKE_SHOTS.replace(/\\/g, "/")}/after-download-signed-out-${name}.png` });
    await s.ctx.close();
  }

  // JD Match's introduction.
  {
    const s = await open(viewport, { signedIn: false, trial: true });
    await s.page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
    const line = s.page.getByTestId("tailor-price-line");
    await line.waitFor({ timeout: 30000 });
    const t = (await line.innerText()).replace(/\s+/g, " ");
    check(t === "Matching your CV to the ad is free. Your first AI-tailored CV is free; after that, tailoring uses 1,000 Karak Credits a time (see credits (opens in a new tab) ). Building your CV and downloading it stay free, with or without credits.", `${name} JD Match intro: the price of tailoring, the free first one, and what stays free`, t);
    check((await line.locator("a").getAttribute("href")) === "/credits" && !/AED|%|was |get hired|guarantee|hurry/i.test(t), `${name} JD Match intro: a link to the credits page; no offer, no promise, no urgency`);
    await noSideScroll(s.page, `${name} JD Match intro`);
    if (process.env.SMOKE_SHOTS) await line.evaluate((e) => e.parentElement.scrollIntoView()).then(() => s.page.screenshot({ path: `${process.env.SMOKE_SHOTS.replace(/\\/g, "/")}/jd-intro-price-${name}.png`, clip: { x: 0, y: 0, width: Math.min(viewport.width, 760), height: 420 } }));
    await s.ctx.close();
  }
}

// ── The tailor card and the cover letter tool ──────────────────────────
async function tailorCard(viewport, name) {
  const tailorButton = (page) => page.locator("[data-application-pack]").getByRole("button", { name: "Tailor my CV" });

  // 1. The free one, with no account.
  {
    const { ctx, page, state } = await open(viewport, { signedIn: false, trial: true });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="trial"]').waitFor({ timeout: 8000 }).catch(() => {});
    const t = (await page.locator("[data-tailor-cost]").innerText()).replace(/\s+/g, " ");
    check(/Your first tailored CV is free\. After that, tailoring costs 1,000 credits\. Building and downloading your CV is always free\./.test(t), `${name} trial: the free one is offered in words, with what comes after`, t);
    await tailorButton(page).click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
    check(state.tailor.length === 1 && state.tailor[0].action === null && state.tailor[0].ref === null, `${name} trial: the free one sends no credits`, state.tailor);
    await page.waitForTimeout(700);
    const ev = await events(page);
    check(ev.some((e) => e.event === "credits_spent" && e.action === "trial" && e.context === "none"), `${name} trial: credits_spent says "trial"`, ev.filter((e) => e.event.startsWith("credits")));
    await ctx.close();
  }

  // 1b. Nothing to re-word: nothing is taken, and the page says so.
  {
    const { ctx, page, state } = await open(viewport, { signedIn: true, balance: 3000, tailorNothing: true });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="choice"]').waitFor({ timeout: 8000 }).catch(() => {});
    await tailorButton(page).click();
    const card = page.locator('[data-application-pack="nothing"]');
    await card.waitFor({ timeout: 10000 });
    check(/This check used no credits\./.test(await card.innerText()) && state.balance === 3000, `${name} nothing to change: it says that no credits were used`, await card.innerText());
    check(!(await events(page)).some((e) => e.event === "credits_spent"), `${name} nothing to change: no credits_spent event`);
    await shot(page, `nothing-to-change-${name}`);
    await ctx.close();
  }

  // 1c. Signed in and bought in the other tab; this one still thinks nobody is there.
  {
    const { ctx, page, state } = await open(viewport, { signedIn: false, trial: false });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="signed-out"]').waitFor({ timeout: 8000 });
    state.signedIn = true;
    state.balance = 3000;
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const choice = page.locator('[data-tailor-cost="choice"]');
    await choice.waitFor({ timeout: 8000 }).catch(() => {});
    check((await choice.count()) === 1 && /You have 3,000 credits/.test(await choice.innerText()), `${name} other tab: back on this page, the credits are here with no reload`);
    await tailorButton(page).click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 }).catch(() => {});
    check(state.tailor[0]?.action === "tailor" && state.balance === 2000, `${name} other tab: and the tailoring is paid with them`, state.tailor);
    check((await page.getByTestId("credits-pill").count()) === 1, `${name} other tab: the header shows the signed-in balance too`);
    await ctx.close();
  }

  // 2. Not enough credits.
  {
    const { ctx, page, state } = await open(viewport, { balance: 300 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="short"]').waitFor({ timeout: 8000 }).catch(() => {});
    const cost = page.locator("[data-tailor-cost]");
    const costText = (await cost.innerText()).replace(/\s+/g, " ");
    check(
      /You have 300 credits\./.test(costText) && /Tailored CV: 1,000 credits/.test(costText) && /Full job pack: 1,200 credits, adds a cover letter and a recruiter message that do not count against your free daily ones/.test(costText),
      `${name} short: the balance and both prices are shown before the button`,
      costText,
    );
    check(/That is 700 more than you have\. Top up \(opens in a new tab\) ?\. Your CV and its downloads stay free either way\./.test(costText), `${name} short: it says how many are missing, and that the CV stays free`, costText);
    check((await cost.getByRole("link", { name: "Top up" }).getAttribute("href")) === "/credits", `${name} short: Top up leads to the credits page`);
    check(await tailorButton(page).isEnabled(), `${name} short: the button is not disabled; the server decides`);
    await tailorButton(page).click();
    const alert = page.locator("[data-application-pack] [role=alert]");
    await alert.waitFor({ timeout: 8000 });
    check((await alert.locator("p").innerText()) === "This costs 1,000 credits. You have 300. Nothing was charged. Your CV and its downloads stay free.", `${name} short: the refusal says the price, the balance, and that nothing was charged`, await alert.innerText());
    check((await alert.locator("[data-pack-credits-link]").getAttribute("href")) === "/credits", `${name} short: with a link to the credits page`);
    check(state.tailor[0].action === "tailor" && /^[a-f0-9]{32}$/.test(state.tailor[0].ref ?? ""), `${name} short: the request names the action and an id, never a price`, state.tailor[0]);
    check(state.balance === 300, `${name} short: the balance is unchanged`);
    await page.locator("[data-application-pack]").scrollIntoViewIfNeeded();
    await shot(page, `insufficient-${name}`);
    await axe(page, `${name} short`, "[data-application-pack]");
    await noSideScroll(page, `${name} short`);

    // THE FREE DOWNLOAD STILL WORKS.
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    const builderDl = page.getByRole("button", { name: /Download CV as PDF|Download my CV/ }).first();
    await builderDl.waitFor({ timeout: 30000 });
    const body = await page.locator("body").innerText();
    check((await builderDl.isEnabled()) && !/credits/i.test(body), `${name} short: the builder's download is enabled and the builder does not mention credits`);
    const got = page.waitForEvent("download", { timeout: 90000 }).catch(() => null);
    await builderDl.click();
    const anyway = page.getByRole("button", { name: /Export anyway|Download anyway/ });
    await anyway.first().click({ timeout: 4000 }).catch(() => {});
    const file = await got;
    check(file !== null && /\.pdf$/.test(file?.suggestedFilename() ?? ""), `${name} short: THE PDF DOWNLOADS with 300 credits and a refused tailoring`, file?.suggestedFilename());
    const ev = await events(page);
    check(ev.some((e) => e.event === "cv_export"), `${name} short: and the download is counted as any other`);
    await ctx.close();
  }

  // 3. Signed out, the free one used.
  {
    const { ctx, page } = await open(viewport, { signedIn: false, trial: false });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="signed-out"]').waitFor({ timeout: 8000 }).catch(() => {});
    const t = (await page.locator("[data-tailor-cost]").innerText()).replace(/\s+/g, " ");
    check(/Tailoring costs 1,000 credits \(your free one is used\)\. See credits and sign in \(opens in a new tab\) ?\. Building and downloading your CV is always free\./.test(t), `${name} signed out: the price and the way on are said before the button`, t);
    await tailorButton(page).click();
    const alert = page.locator("[data-application-pack] [role=alert] p");
    await alert.waitFor({ timeout: 8000 });
    check(/This costs 1,000 credits\. Nothing was charged\. Your CV and its downloads stay free\./.test(await alert.innerText()), `${name} signed out: the refusal is plain`, await alert.innerText());
    const ev = await events(page);
    check(ev.some((e) => e.event === "credits_refused" && e.action === "tailor" && e.outcome === "top_up"), `${name} signed out: credits_refused is sent`, ev.filter((e) => e.event.startsWith("credits")));
    await ctx.close();
  }

  // 4. Enough credits: a job pack, then its cover letter.
  {
    const { ctx, page, state } = await open(viewport, { balance: 3000 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await analyse(page);
    await page.locator('[data-tailor-cost="choice"]').waitFor({ timeout: 8000 }).catch(() => {});
    check(await page.getByRole("radio", { name: /Tailored CV: 1,000 credits/ }).isChecked(), `${name} paid: the plain tailoring is the choice until the person picks the pack`);
    await page.locator("[data-application-pack]").scrollIntoViewIfNeeded();
    await shot(page, `tailor-choice-${name}`);
    await page.getByRole("radio", { name: /Full job pack: 1,200 credits/ }).check();
    await tailorButton(page).click();
    await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
    check(state.tailor[0].action === "job_pack" && state.balance === 1800, `${name} paid: the pack is asked for and charged once`, [state.tailor, state.balance]);
    const packRef = await page.evaluate(() => JSON.parse(sessionStorage.getItem("makemycv:credits-pack") ?? "null")?.ref ?? null);
    check(packRef !== null && packRef === state.tailor[0].ref, `${name} paid: the tab remembers the pack by its id only`);
    await page.waitForTimeout(700);
    const ev = await events(page);
    check(ev.some((e) => e.event === "credits_spent" && e.action === "job_pack" && e.context === "1000_to_4999"), `${name} paid: credits_spent carries the action and a balance band`, ev.filter((e) => e.event.startsWith("credits")));
    check(!JSON.stringify(ev).includes("1800") && !JSON.stringify(ev).includes(packRef), `${name} paid: never the balance or the id`);

    await page.goto(`${BASE}/cover-letter`, { waitUntil: "domcontentloaded" });
    await (await fillLetterForm(page)).click();
    await page.getByRole("region", { name: "Your cover letter" }).waitFor({ timeout: 10000 });
    check(state.letters[0].pack === packRef && state.letters[0].action === null && state.balance === 1800, `${name} paid: the pack's cover letter is covered, at no further charge`, state.letters[0]);
    await ctx.close();
  }

  // 5. The cover letter tool: free as before; credits only as an extra.
  {
    const { ctx, page, state } = await open(viewport, { balance: 3000 });
    await page.goto(`${BASE}/cover-letter`, { waitUntil: "domcontentloaded" });
    const write = await fillLetterForm(page);
    const toolText = await page.evaluate(() => {
      const copy = document.body.cloneNode(true);
      copy.querySelectorAll('[data-testid="credits-pill"]').forEach((e) => e.remove());
      return copy.textContent;
    });
    check((await page.locator("[data-use-credits]").count()) === 0 && !/credits/i.test(toolText), `${name} letter: the free tool itself does not mention credits (only the balance in the header does, for someone signed in)`);
    await write.click();
    await page.getByRole("region", { name: "Your cover letter" }).waitFor({ timeout: 10000 });
    check(state.letters[0].action === null && state.letters[0].pack === null && state.balance === 3000, `${name} letter: A FREE LETTER IS STILL FREE, signed in with credits`, state.letters[0]);
    state.letterFreeUsed = true;
    await write.click();
    const use = page.locator('[data-use-credits="cover_letter"]');
    await use.waitFor({ timeout: 8000 });
    state.letterFreeUsed = false;
    state.letterBurst = true;
    await write.click();
    await page.getByText("That was too many at once. Wait a minute, then try again.").waitFor({ timeout: 8000 }).catch(() => {});
    check((await page.getByText("That was too many at once.").count()) === 1 && (await page.locator("[data-use-credits]").count()) === 0, `${name} letter: too many at once is a wait, and credits are not offered for it`);
    state.letterBurst = false;
    state.letterFreeUsed = true;
    await write.click();
    await page.locator("[data-use-credits]").waitFor({ timeout: 8000 });
    check((await page.getByText("You've used your cover letters for now.").count()) === 1, `${name} letter: the allowance message is the one it always was`);
    const offer = use.getByRole("button", { name: "Write this letter now for 300 credits" });
    await offer.waitFor({ timeout: 8000 }).catch(() => {});
    check((await offer.count()) === 1 && /Your free ones come back by themselves\./.test(await use.innerText()), `${name} letter: under it, the option to use credits, and a line that the free ones return`, await use.innerText());
    check((await offer.evaluate((e) => e.getBoundingClientRect().height)) >= 44, `${name} letter: the option is a full-size button`);
    await use.scrollIntoViewIfNeeded();
    await shot(page, `letter-use-credits-${name}`);
    await offer.click();
    await page.waitForFunction(() => !document.querySelector("[data-use-credits]"), null, { timeout: 10000 }).catch(() => {});
    check(state.letters.at(-1).action === "cover_letter" && /^[a-f0-9]{32}$/.test(state.letters.at(-1).ref ?? "") && state.balance === 2700, `${name} letter: one tap, one charge of the listed price`, [state.letters.at(-1), state.balance]);
    await ctx.close();
  }
}

// ── Switched off ───────────────────────────────────────────────────────
// ── The main CV is never overwritten from JD Match (owner's decision 7) ────
// With Karak Credits on, Accept all keeps a CV for this job. The CV in the
// builder is read from the browser's storage before, after and after Undo:
// the same text every time, byte for byte.
async function masterCv(viewport, name) {
  const { ctx, page } = await open(viewport, { signedIn: false, trial: true });
  await page.reload({ waitUntil: "domcontentloaded" });
  await analyse(page);
  const intro = (await page.locator("[data-accept-intro]").first().innerText().catch(() => "")).replace(/\s+/g, " ");
  check(intro === "which saves them as your CV for this job. Your main CV in the builder is not changed (and Undo removes that version again).", `${name} main CV: the introduction says where Accept all saves`, intro);
  const dl = (await page.locator("[data-accept-download]").first().innerText().catch(() => "")).replace(/\s+/g, " ");
  check(dl === "Download for this job gives you the version on the right as a file: your main CV with the changes you kept for this job.", `${name} main CV: "Download for this job" is described as what it is`, dl);
  await page.locator("[data-application-pack]").getByRole("button", { name: "Tailor my CV" }).click();
  await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
  const under = (await page.locator('[data-application-pack="plan"]').innerText()).replace(/\s+/g, " ");
  check(under.includes("Accepting saves a CV for this job. Your main CV in the builder is not changed.") && !/updates the CV in your builder/.test(under), `${name} main CV: the plan says the same`);
  // The builder saves on a delay: let its own last write land before reading "before".
  await page.waitForTimeout(2500);
  const before = await storedCv(page);
  const appsBefore = await page.evaluate(() => window.localStorage.getItem("makemycv:applications"));
  await page.locator('button:has-text("Accept all"):visible').first().click();
  const saved = page.locator("[data-accept-saved]").first();
  await saved.waitFor({ timeout: 10000 }).catch(() => {});
  check((await saved.innerText().catch(() => "")) === "Saved as your CV for this job. Your main CV in the builder is unchanged.", `${name} main CV: the notice after Accept all says so`);
  await page.waitForTimeout(2500); // longer than the builder's save delay
  const after = await storedCv(page);
  check(before !== null && after === before, `${name} main CV: THE BUILDER'S CV IS BYTE-IDENTICAL after Accept all`, [before?.length, after?.length]);
  const apps = await page.evaluate(() => JSON.parse(window.localStorage.getItem("makemycv:applications") || "null"));
  const list = Array.isArray(apps) ? apps : (apps?.items ?? apps?.list ?? apps?.applications ?? []);
  check(list.length === 1 && JSON.stringify(list[0].cv) !== JSON.stringify(JSON.parse(before).data ?? JSON.parse(before)), `${name} main CV: the version for this job is kept as a saved application, and it is not the main CV`, list.length);
  const packText = (await page.locator("[data-application-pack]").innerText()).replace(/\s+/g, " ");
  check(/saved in your CV for this job\. Your main CV in the builder is unchanged\./.test(packText), `${name} main CV: the pack card says where the changes went`, packText.slice(0, 160));
  // The page still shows the version: the preview is this job's CV, not the main one.
  const noteText = (await page.locator("[data-accept-saved]").first().locator("xpath=..").innerText()).replace(/\s+/g, " ");
  check(/Its match with this job (is still|went from) \d+/.test(noteText) && /Undo removes this version\. Your main CV was not touched either way\./.test(noteText), `${name} main CV: the match score either side, and what Undo does`, noteText.slice(0, 220));
  await shot(page, `main-cv-accepted-${name}`);
  // Undo: the version and its saved application go; the builder's CV is still the same text.
  await page.getByTestId("jd-undo-accept").first().click();
  await page.waitForTimeout(2500);
  const undone = await storedCv(page);
  const appsAfterUndo = await page.evaluate(() => window.localStorage.getItem("makemycv:applications"));
  check(undone === before, `${name} main CV: BYTE-IDENTICAL after Undo as well`);
  const left = (() => { try { const v = JSON.parse(appsAfterUndo || "null"); const l = Array.isArray(v) ? v : (v?.items ?? v?.list ?? v?.applications ?? []); return l.length; } catch { return -1; } })();
  check(left === 0 || appsAfterUndo === appsBefore, `${name} main CV: Undo removes the saved application it made (exact)`, appsAfterUndo?.slice(0, 80));
  // And in the builder itself: the same CV, with a working download.
  await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Download CV as PDF|Download my CV/ }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  check((await storedCv(page)) === before, `${name} main CV: opening the builder afterwards finds the CV as it was`);
  await ctx.close();
}

async function off(viewport, name) {
  const { ctx, page, state } = await open(viewport, { balance: 3000, trial: true });
  const res = await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  check(res.status() === 404, `${name} off: /dashboard answers 404`, String(res.status()));
  await ctx.unroute("**/api/account/applications/tracking");
  const codes = await page.evaluate(async () => [
    (await fetch("/api/account/applications/tracking")).status,
    (await fetch("/api/account/applications/tracking", { method: "PUT", headers: { "content-type": "application/json" }, body: "{}" })).status,
  ]);
  check(codes.every((c) => c === 404), `${name} off: the tracking route answers 404`, codes);
  const adminOff = await page.evaluate(async () => [(await fetch("/api/admin/refunds")).status, (await fetch("/admin/refunds")).status]);
  check(adminOff.every((c) => c === 404), `${name} off: the refunds list and its route answer 404`, adminOff);
  await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
  await analyse(page);
  check((await page.locator("[data-tailor-cost]").count()) === 0, `${name} off: the tailor card has no cost line`);
  for (const path of ["/builder", "/resume-checker"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    check((await page.getByTestId("dashboard-link").count()) === 0 && (await page.getByTestId("app-nav").count()) === 0, `${name} off: ${path} has no dashboard link, signed in or not`);
  }
  await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
  await page.locator("header").first().waitFor({ timeout: 20000 });
  check((await page.getByTestId("dashboard-link").count()) === 0, `${name} off: JD Match has no dashboard link`);
  check((await page.getByTestId("tailor-price-line").count()) === 0, `${name} off: JD Match's introduction names no price`);
  {
    await page.goto(`${BASE}/builder?step=review`, { waitUntil: "domcontentloaded" });
    const btn = page.getByRole("button", { name: /Download CV as PDF|Download my CV/ }).first();
    await btn.waitFor({ timeout: 30000 });
    const got = page.waitForEvent("download", { timeout: 90000 }).catch(() => null);
    await btn.click();
    await page.getByRole("button", { name: /Export anyway|Download anyway/ }).first().click({ timeout: 4000 }).catch(() => {});
    const file = await got;
    const card = page.locator("[data-download-support-card]");
    await card.waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
    check(file !== null && (await card.locator("[data-dashboard-row]").count()) === 0 && (await card.evaluate((el) => el.children.length - (el.querySelector("[data-support-line]") ? 1 : 0))) === 2, `${name} off: the card after a download has no dashboard row, signed in or not`);
    await page.goto(`${BASE}/jd-match`, { waitUntil: "domcontentloaded" });
    await page.locator("header").first().waitFor({ timeout: 20000 });
  }
  await analyse(page); // back to where the checks below expect to be: a match done, the pack card showing
  await ctx.unroute("**/api/credits/activity");
  check((await page.getByTestId("credits-pill").count()) === 0 && (await page.evaluate(async () => (await fetch("/api/credits/activity")).status)) === 404, `${name} off: no balance in the header, and the real activity route answers 404`);
  check(!/credits/i.test(await page.locator("[data-application-pack]").innerText()), `${name} off: and does not mention credits`);
  await ctx.unroute("**/api/tailor");
  const sent = [];
  await ctx.route("**/api/tailor", (r) => {
    sent.push(Object.keys(r.request().headers()).filter((k) => k.startsWith("x-credits")));
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(PLAN_REPLY) });
  });
  await page.locator("[data-application-pack]").getByRole("button", { name: "Tailor my CV" }).click();
  await page.locator('[data-application-pack="plan"]').waitFor({ timeout: 10000 });
  check(sent.length === 1 && sent[0].length === 0, `${name} off: the tailoring request carries no credits header`, sent);
  await page.goto(`${BASE}/cover-letter`, { waitUntil: "domcontentloaded" });
  state.letterFreeUsed = true;
  await (await fillLetterForm(page)).click();
  await page.getByText("You've used your cover letters for now.").waitFor({ timeout: 8000 });
  check((await page.locator("[data-use-credits]").count()) === 0 && state.letters.at(-1).pack === null && state.letters.at(-1).action === null, `${name} off: the cover letter's limit message has no credits option and the request no header`);
  const ev = await events(page);
  check(!ev.some((e) => /^credits_|^dashboard_|^pricing_|^checkout_/.test(e.event)), `${name} off: no credits event is sent`);
  await ctx.close();
}

for (const [viewport, size] of [[{ width: 1280, height: 900 }, "laptop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const part of OFF ? [off] : [dashboard, paused, deleteQuestion, adminList, adminFind, pricing, payStates, headerPill, navigation, afterDownload, tailorCard, masterCv]) {
    try {
      await part(viewport, size);
    } catch (err) {
      check(false, `${size} ${part.name} ran to the end`, String(err).split("\n").slice(0, 4).join(" | "));
    }
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} FAILED:\n- ${failures.join("\n- ")}` : "\nAll gates checks passed.");
process.exit(failures.length ? 1 : 0);
