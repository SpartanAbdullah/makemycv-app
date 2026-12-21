// Import review "trust shell" smoke (5A, 2026-12-20).
//
// Puts three made-up CVs from __fixtures__/import-accuracy/ through the REAL
// builder import at a phone size and checks what the review says about them:
//   clean       nothing is warned about; the banner lists the UAE details
//               that were mapped; an entry and a skill can be moved to
//               another section and put back with Undo.
//   two-column  the two-column warning is first; the text that could not be
//               placed is up beside it with a button that copies all of it.
//   messy       the page title read as a name is marked "Check this" with
//               its reason, and the mark goes when the name is typed.
// And for all three: nothing is wider than the phone, and every analytics
// push of the review is a word from the closed list with no other content.
//
// Usage:
//   npm run build && npx next start -p 3273
//   SMOKE_BASE=http://localhost:3273 npm run smoke:review
//   SMOKE_SHOTS=<folder> keeps pictures.
//
// Not a `test:*` script (needs a server and a browser).

import { chromium } from "playwright";
import { Document, Packer, Paragraph } from "docx";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.SMOKE_BASE ?? "http://localhost:3000";
const SHOTS = process.env.SMOKE_SHOTS;
const [VW, VH] = (process.env.SMOKE_VIEWPORT ?? "390x844").split("x").map(Number);
const ACTIONS = new Set([
  "flags_shown", "warning_two_columns", "warning_scan", "warning_much_unplaced",
  "warning_sections_not_found", "entry_moved", "move_undone", "unplaced_copied", "columns_read",
]);

let failed = 0;
let passed = 0;
const check = (ok, label, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? ` — ${detail}` : ""}`);
};

// One paragraph per line of the text file, as a Word file.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mmcv-review-"));
async function docxOf(name) {
  const text = fs.readFileSync(path.join(root, "__fixtures__", "import-accuracy", `${name}.txt`), "utf8");
  const doc = new Document({ sections: [{ children: text.split(/\r?\n/).map((l) => new Paragraph(l)) }] });
  const file = path.join(tmp, `${name}.docx`);
  fs.writeFileSync(file, await Packer.toBuffer(doc));
  return file;
}

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

async function open(name) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.route(/googletagmanager|google-analytics|clarity\.ms|sentry|vercel-insights|vercel-scripts/, (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log(`      pageerror: ${e.message.slice(0, 160)}`));
  await page.goto(`${BASE}/builder?step=personal`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Import existing CV|Import my CV/ }).first().waitFor({ timeout: 30000 });
  await page.evaluate(() => { window.dataLayer = []; });
  let fc = null;
  for (let i = 0; i < 6 && !fc; i++) {
    const chooser = page.waitForEvent("filechooser", { timeout: 4000 }).catch(() => null);
    await page.getByRole("button", { name: /Import existing CV|Import my CV/ }).first().click();
    fc = await chooser;
  }
  // A real file of the corpus (5B: a PDF or Word file with positions), or the
  // text file as a Word file.
  const real = [".pdf", ".docx"].map((ext) => path.join(root, "__fixtures__", "import-accuracy", `${name}${ext}`)).find((f) => fs.existsSync(f));
  await fc.setFiles(real ?? (await docxOf(name)));
  const review = page.getByRole("dialog", { name: /Import from/ });
  await review.waitFor({ timeout: 30000 });
  return { ctx, page, review };
}

const shot = async (page, name) => {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const fits = (review) =>
  review.evaluate((el) => [...el.querySelectorAll("*")].every((n) => n.scrollWidth <= n.clientWidth + 1 || getComputedStyle(n).overflowX !== "visible" || n.tagName === "SELECT" || n.tagName === "OPTION"));
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const pushes = (page) => page.evaluate(() => (window.dataLayer ?? []).filter((e) => e && e.event === "import_review_action"));
const count = (review, section) => review.locator(`[data-entry="${section}"]`).count();

// ── clean ────────────────────────────────────────────────────────────────
{
  const { ctx, page, review } = await open("clean");
  check((await review.locator('[data-testid^="import-warning-"]').count()) === 0, "clean: no file warning");
  const banner = (await review.getByTestId("import-uae-found").textContent()) ?? "";
  check(/UAE details found: /.test(banner) && /Visa status: /.test(banner) && /Notice period: /.test(banner) && /Nationality: /.test(banner), "clean: the banner lists the mapped UAE details", banner);
  for (const label of [/^Visa status$/, /notice period/i, /^Nationality$/]) {
    check((await review.getByLabel(label).count()) === 1, `clean: a field for ${label}`);
  }
  check((await review.locator("[data-flagged] li").count()) <= 1, "clean: at most one place marked");
  check(await noSideScroll(page), "clean: nothing wider than the phone");
  await shot(page, "01-clean-top");

  // Move a role to Education, then Undo.
  const exp0 = await count(review, "experience");
  const edu0 = await count(review, "education");
  const firstRole = await review.locator('[data-entry="experience"]').first().getByLabel("Role").inputValue();
  await review.locator('[data-entry="experience"]').first().getByLabel("Move this entry to another section").selectOption("education");
  const undo = review.getByTestId("import-move-undo");
  await undo.waitFor({ timeout: 3000 }).catch(() => {});
  check((await count(review, "experience")) === exp0 - 1 && (await count(review, "education")) === edu0 + 1, "move: the role left Experience and is in Education");
  check(((await undo.textContent()) ?? "").includes(firstRole) && /Education/.test((await undo.textContent()) ?? ""), "move: the notice names what moved and where");
  check((await review.locator('[data-entry="education"]').last().getByLabel("Degree").inputValue()) === firstRole, "move: the title is the qualification's name");
  await undo.scrollIntoViewIfNeeded();
  await shot(page, "02-clean-moved-undo");
  await undo.getByRole("button", { name: "Undo" }).click();
  check((await count(review, "experience")) === exp0 && (await count(review, "education")) === edu0, "undo: both lists are as they were");
  check((await review.locator('[data-entry="experience"]').first().getByLabel("Role").inputValue()) === firstRole, "undo: the role is first again");
  check((await undo.count()) === 0, "undo: the notice is gone");

  // Move a skill to Certifications, then edit: Undo is no longer offered.
  const cert0 = await count(review, "certifications");
  const moveChip = review.getByRole("button", { name: /^Move .+ to another section$/ }).first();
  const chipName = ((await moveChip.getAttribute("aria-label")) ?? "").replace(/^Move | to another section$/g, "");
  await moveChip.click();
  await review.getByTestId("import-chip-move").getByLabel("Move this entry to another section").selectOption("certifications");
  check((await count(review, "certifications")) === cert0 + 1, "chip: the skill is a certification now");
  check((await review.locator('[data-entry="certifications"]').last().getByLabel("Name").inputValue()) === chipName, "chip: its name was kept");
  await review.getByLabel("First name").fill("Farah ");
  check((await undo.count()) === 0, "an edit after a move ends the Undo (it would discard the edit)");

  const sent = await pushes(page);
  check(sent.filter((e) => e.action === "entry_moved").length === 2 && sent.filter((e) => e.action === "move_undone").length === 1, "analytics: two moves and one undo", JSON.stringify(sent.map((e) => e.action)));
  await ctx.close();
}

// ── two columns ──────────────────────────────────────────────────────────
{
  const { ctx, page, review } = await open("two-column");
  const warning = review.getByTestId("import-warning-two_columns");
  check((await warning.count()) === 1, "two-column: the warning is shown");
  const firstBlock = await review.evaluate((el) => el.querySelector('[data-testid^="import-warning-"], [data-flagged], input')?.getAttribute("data-testid") ?? "other");
  check(firstBlock === "import-warning-two_columns", "two-column: it comes before any field", firstBlock);
  check(/two columns/i.test((await warning.textContent()) ?? ""), "two-column: it says what it saw");
  check((await review.locator('[data-entry="experience"] [data-flag-reason="from_two_columns"]').count()) >= 1, "two-column: each role is marked");
  check((await review.getByTestId("import-check-count").count()) === 1, "two-column: the banner counts the marked places");
  // Since 5B "Contact" is a section, so this file leaves nothing unplaced:
  // the copy button is checked on the three-zone page below, which does.
  if ((await review.getByTestId("import-unplaced").count()) === 1) await unplacedCopy(page, review, "two-column");
  check(await noSideScroll(page), "two-column: nothing wider than the phone");
  await shot(page, "03-two-column-warning");
  await review.locator('[data-entry="experience"]').first().scrollIntoViewIfNeeded();
  await shot(page, "04-two-column-entry-flags");
  check((await pushes(page)).some((e) => e.action === "warning_two_columns"), "analytics: the warning is counted");
  await ctx.close();
}

/** Unplaced text under a whole-file warning: up top, and the button copies all of it. */
async function unplacedCopy(page, review, label) {
  const unplaced = review.getByTestId("import-unplaced");
  check((await unplaced.getAttribute("data-prominent")) === "true", `${label}: unplaced text is up beside the warning`);
  const above = await review.evaluate((el) => {
    const u = el.querySelector('[data-testid="import-unplaced"]');
    const firstInput = el.querySelector("input");
    return Boolean(u && firstInput && (u.compareDocumentPosition(firstInput) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  check(above, `${label}: it is above the first field`);
  const text = await unplaced.locator("textarea").inputValue();
  await unplaced.getByRole("button", { name: "Copy this text" }).click();
  await unplaced.getByRole("button", { name: "Copied" }).waitFor({ timeout: 3000 }).catch(() => {});
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  // Windows hands the clipboard back with CRLF line ends.
  check(typeof clip === "string" && clip.replace(/\r\n/g, "\n") === text && text.length > 0, `${label}: the button copies all of the unplaced text`);
  check((await pushes(page)).some((e) => e.action === "unplaced_copied"), "analytics: the copy is counted");
}

// ── messy ────────────────────────────────────────────────────────────────
{
  const { ctx, page, review } = await open("messy");
  const first = review.getByLabel("First name");
  const nameFlag = review.locator('[data-flag-reason="name_is_page_title"]');
  check((await nameFlag.count()) === 1, "messy: the page title read as a name is marked");
  check(/Check this\./.test((await nameFlag.textContent()) ?? "") && /page's title/.test((await nameFlag.textContent()) ?? ""), "messy: with its reason");
  const total = Number((((await review.getByTestId("import-check-count").textContent()) ?? "").match(/\d+/) ?? ["0"])[0]);
  check(total >= 3 && total === (await review.locator("[data-flagged] li").count()), "messy: the banner's count is the number of marks on the screen", String(total));
  await first.scrollIntoViewIfNeeded();
  await shot(page, "05-messy-name-flag");
  await review.locator('[data-entry="experience"]').first().scrollIntoViewIfNeeded();
  await shot(page, "06-messy-entry-flags");
  await first.fill("Grace");
  await review.getByLabel("Last name").fill("Otieno");
  check((await nameFlag.count()) === 0, "messy: the mark goes when the name is typed");
  check(await noSideScroll(page), "messy: nothing wider than the phone");
  check(await fits(review), "messy: nothing spills out of its box");

  const sent = await pushes(page);
  const shown = sent.find((e) => e.action === "flags_shown");
  check(Boolean(shown) && shown.changes === Math.min(total, 99), "analytics: flags_shown carries the count", JSON.stringify(shown));
  const all = await page.evaluate(() => JSON.stringify((window.dataLayer ?? []).filter((e) => e && e.event === "import_review_action")));
  check(sent.every((e) => ACTIONS.has(e.action)), "analytics: every action is on the closed list");
  check(!/Grace|Otieno|CURRICULUM|Bright Call|@|\+971/i.test(all), "analytics: no text of the CV in any push");
  await ctx.close();
}

// ── 5B: columns read as columns ──────────────────────────────────────────
for (const [name, role, company, email] of [
  ["two-column-pdf", "Site Engineer", "Al Noor Contracting LLC", "imran.sheikh@example.test"],
  ["canva-style", "Marketing Executive", null, "hana.yusuf@example.test"],
  ["table-docx", "Accountant", "Harbour Foods Trading LLC", "omar.farouk@example.test"],
  ["textbox-docx", "Staff Nurse", "Al Salam Hospital", "liza.cruz@example.test"],
]) {
  const { ctx, page, review } = await open(name);
  check((await review.getByTestId("import-columns-read").count()) === 1, `${name}: the banner says the columns were read one after the other`);
  check((await review.getByTestId("import-warning-two_columns").count()) === 0, `${name}: no two-column warning`);
  const first = review.locator('[data-entry="experience"]').first();
  check((await first.getByLabel("Role").inputValue()) === role, `${name}: the first role is the job title`, await first.getByLabel("Role").inputValue());
  if (company) check((await first.getByLabel("Company").inputValue()) === company, `${name}: with its employer`, await first.getByLabel("Company").inputValue());
  check((await review.getByLabel("Email").inputValue()) === email, `${name}: the sidebar's email is in the Email field`);
  check((await review.locator('[data-flag-reason="from_two_columns"]').count()) === 0, `${name}: no entry is marked as woven`);
  check(await noSideScroll(page), `${name}: nothing wider than the phone`);
  check((await pushes(page)).some((e) => e.action === "columns_read"), `${name}: analytics counts the column reading`);
  await shot(page, `07-${name}-top`);
  await first.scrollIntoViewIfNeeded();
  await shot(page, `08-${name}-first-role`);
  await ctx.close();
}
{
  const { ctx, page, review } = await open("three-zone");
  check((await review.getByTestId("import-warning-two_columns").count()) === 1, "three-zone: not read by columns, and the warning says so");
  check((await review.getByTestId("import-columns-read").count()) === 0, "three-zone: no claim that the columns were read");
  if ((await review.getByTestId("import-unplaced").count()) === 1) await unplacedCopy(page, review, "three-zone");
  else check(false, "three-zone: there is unplaced text to copy", "none in this build's reading of the file");
  await shot(page, "09-three-zone-warning");
  await ctx.close();
}
{
  const { ctx, review } = await open("dates-right");
  check((await review.locator('[data-testid^="import-warning-"]').count()) === 0 && (await review.getByTestId("import-columns-read").count()) === 0, "dates at the right margin: one column, nothing said");
  check((await review.locator('[data-entry="experience"]').first().getByLabel("Start").inputValue()) === "Apr 2021", "dates at the right margin: the date stayed with its role");
  await ctx.close();
}

await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
