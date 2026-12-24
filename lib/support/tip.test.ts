// Where a tip may be asked for (owner, 24 Dec 2026): after a download in the
// builder, in a footer and on the site's About page. Nowhere else.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { isPaidPage, KOFI_URL, SUPPORT_LABEL, SUPPORT_NOTE, TIP_PLACES } from "./tip";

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
});

test("no other file asks: not at an AI limit, not on /pro, /credits or the dashboard, and nothing opens the old pop-up", () => {
  const allowed = new Set(["lib/support/tip.ts", "components/support/SupportLink.tsx", "components/TipJar.tsx", "components/TipJarModal.tsx", "components/KofiIcon.tsx"]);
  for (const f of all.filter((x) => !allowed.has(x))) {
    assert.doesNotMatch(code(f), /ko-?fi|supportUrl|Support MakeMyCV|makemycv\.ae\/support|tip_click|TipJar|buy us a/i, f);
  }
});

test("JD Match, where Pro does its work, asks for no tip, and the card with the tip has no Pro row", () => {
  assert.match(code("components/jdmatch/JdMatchPanel.tsx"), /recordCvExport\([^;]*, false\)\);/);
  assert.match(code("components/builder/BuilderShell.tsx"), /recordCvExport\([^;]*, true\);/);
  assert.match(code("components/builder/DownloadSupportCard.tsx"), /sentence !== "support" && <ProCard id="post_download"/);
});

test("the pages that sell something are known by their address", () => {
  for (const p of ["/pro", "/pro/", "/terms", "/refunds", "/human-cv-review", "/human-cv-review/thanks", "/credits", "/dashboard"]) assert.equal(isPaidPage(p), true, p);
  for (const p of ["/", "/about", "/support", "/professional-summary", "/blog/pro", null, undefined]) assert.equal(isPaidPage(p), false, String(p));
});
