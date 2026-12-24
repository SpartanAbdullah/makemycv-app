// Where a tip may be asked for (owner, 24 Dec 2026): after a download in the
// builder, in a footer and on the site's About page. Nowhere else.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { KOFI_URL, SUPPORT_LABEL, SUPPORT_NOTE, TIP_PLACES } from "./tip";

const root = process.cwd();
const files = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [`${dir}/${e.name}`] : []));
const code = (f: string) => fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const all = ["app", "components", "hooks", "lib"].flatMap(files);

test("the words: what a tip covers, that free stays free, and no invented supporters", () => {
  assert.equal(SUPPORT_LABEL, "Support the free builder");
  assert.equal(SUPPORT_NOTE, "Tips help cover hosting and AI. Free stays free.");
  assert.equal(KOFI_URL, "https://ko-fi.com/makemycv_ae");
  assert.deepEqual([...TIP_PLACES], ["post_export", "footer", "about"]);
});

test("the link stands in the download card and in two footers, and nowhere else in the app", () => {
  const uses = all.flatMap((f) => [...code(f).matchAll(/<SupportLink\b[^>]*?place="(\w+)"/g)].map((m) => `${f} ${m[1]}`)).sort();
  assert.deepEqual(uses, [
    "app/resume-checker/report/[reportId]/page.tsx footer",
    "components/builder/BuilderShell.tsx footer",
    "components/builder/DownloadSupportCard.tsx post_export",
  ]);
  const importers = all.filter((f) => /from "[^"]*\/SupportLink"/.test(code(f))).sort();
  assert.deepEqual(importers, uses.map((u) => u.split(" ")[0]), "whatever name it is imported under");
});

test("no other file asks: not at an AI limit, not on /pro, /credits or the dashboard, and nothing opens the old pop-up", () => {
  const allowed = new Set(["lib/support/tip.ts", "components/support/SupportLink.tsx", "components/TipJar.tsx", "components/TipJarModal.tsx", "components/KofiIcon.tsx"]);
  for (const f of all.filter((x) => !allowed.has(x))) {
    assert.doesNotMatch(code(f), /ko-?fi|supportUrl|Support MakeMyCV|makemycv\.ae\/support|tip_click|TipJar|buy us a/i, f);
  }
});

/** Everything a buyer reads: before, at and after a payment, on the dashboard, and by email. */
const BUYER = [...["app/credits", "app/dashboard", "app/pro", "components/credits", "components/dashboard", "components/account", "components/pro", "lib/credits", "lib/dashboard", "lib/payments", "lib/pro"].flatMap(files), "components/nav/AppNav.tsx", "lib/server/checkout.ts", "lib/server/creditsHttp.ts", "lib/server/paymentAlerts.ts", "lib/server/spendGate.ts"];
const SOUNDS_LIKE_A_TIP = /\bback(?:s|ing|ed|ers?)\s+(?:us|MakeMyCV|the)\b|\bsupport(?:s|ing|ers?|ed)?\s+(?:us|MakeMyCV|the|our)\b|\bdonat|\bcontribution|\bgenerous\b|\b(?:a|your|the)\s+tips?\b|thank(?:s| you) for (?!paying)|\b(?:your|kind) support\b|\bhelp(?:s|ing)?\s+(?:us|cover|keep|pay)\b|\bkeep(?:s|ing)?\s[^.<"`]{0,30}\bfree\b|free stays free/i;

test("a pack is a purchase: nothing a buyer reads sounds like a tip", () => {
  for (const said of ["Thank you for backing MakeMyCV: it helps", "keep the builder free for everyone", "Thanks for supporting us", "your tip helps", "Every pack supports the free builder.", "Your purchase backs MakeMyCV.", "Your purchase helps keep the builder free.", "Your support keeps the builder free.", "You're helping us keep MakeMyCV free", "Your pack helps cover hosting and AI", "everything free stays free"]) assert.match(said, SOUNDS_LIKE_A_TIP, said);
  for (const said of ["Your CV and its downloads stay free.", "Payment received for your Job Hunter pack.", "Keep or skip each change", "The CV builder and your downloads never need credits."]) assert.doesNotMatch(said, SOUNDS_LIKE_A_TIP, said);
  for (const f of BUYER) assert.doesNotMatch(code(f).replace(/&apos;/g, "'").replace(/\s+/g, " "), SOUNDS_LIKE_A_TIP, f);
  const mail = code("lib/server/email.ts");
  assert.doesNotMatch(mail.slice(mail.indexOf("signInCodeEmail"), mail.indexOf("confirmEmail")), SOUNDS_LIKE_A_TIP, "the sign-in email a buyer gets");
});

test("JD Match, where Pro does its work, asks for no tip, and the card with the tip has no Pro row", () => {
  assert.match(code("components/jdmatch/JdMatchPanel.tsx"), /recordCvExport\([^;]*, false\)\);/);
  assert.match(code("components/builder/BuilderShell.tsx"), /recordCvExport\([^;]*, true\);/);
  assert.match(code("components/builder/DownloadSupportCard.tsx"), /sentence !== "support" && <ProCard id="post_download"/);
});
