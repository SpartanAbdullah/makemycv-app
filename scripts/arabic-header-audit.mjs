// Arabic name / header audit (2026-12-21). Opens each template's preview with
// the made-up Arabic personas and measures the header: is the name inside the
// page, is anything cut off or overlapping, which of the four UAE details
// (visa, availability, licence, nationality) are printed, and how the page is
// read out (lang / dir). Pictures of every header go to --shots.
//
//   next start, then: node scripts/arabic-header-audit.mjs <base> <out.json> --shots=<dir>

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const [base, out, ...rest] = process.argv.slice(2);
const shots = rest.find((a) => a.startsWith("--shots="))?.slice(8);
if (shots) fs.mkdirSync(shots, { recursive: true });
const TEMPLATES = ["classic", "ats-clean", "modern", "professional", "professional-photo", "executive", "exec-split", "corp-sidebar", "gulf-standard", "banner", "chronicle", "harvard", "onyx", "sandstone"];
const PERSONAS = ["arabic-name", "urdu-name", "bilingual"];

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const ctx = await browser.newContext({ viewport: { width: 1100, height: 1400 } });
const page = await ctx.newPage();
const rows = [];
for (const t of TEMPLATES) {
  for (const p of PERSONAS) {
    const res = await page.goto(`${base}/preview/${t}?persona=${p}`, { waitUntil: "commit", timeout: 30000 }).catch(() => null);
    await page.locator(".cv-bidi, .cv-print").first().waitFor({ timeout: 15000 }).catch(() => {});
    if (!res || res.status() !== 200) {
      rows.push({ template: t, persona: p, error: `status ${res?.status()}` });
      continue;
    }
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const cv = document.querySelector(".cv-bidi") ?? document.querySelector(".cv-print");
      if (!cv) return { error: "no CV root" };
      const pr = cv.getBoundingClientRect();
      const hasArabic = (s) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s);
      const texts = [];
      const walker = document.createTreeWalker(cv, NodeFilter.SHOW_TEXT);
      const outside = [];
      const clipped = [];
      let n;
      while ((n = walker.nextNode())) {
        const s = n.textContent.trim();
        if (!s) continue;
        const el = n.parentElement;
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        if (r.width === 0) continue;
        texts.push(s);
        if (r.top - pr.top < 420) {
          if (r.left < pr.left - 1 || r.right > pr.right + 1) outside.push(s.slice(0, 40));
          const er = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if ((cs.overflow !== "visible" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1) clipped.push(s.slice(0, 40));
          if (r.right > er.right + 2 && cs.overflow === "hidden") clipped.push(s.slice(0, 40));
        }
      }
      // The name: the largest text in the top of the page.
      let name = null;
      for (const el of cv.querySelectorAll("h1, h2, [class*='name'], div, span, p")) {
        const r = el.getBoundingClientRect();
        if (r.top - pr.top > 300 || !el.textContent.trim() || el.children.length > 2) continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (!name || size > name.size) name = { size, text: el.textContent.trim().slice(0, 60), dir: getComputedStyle(el).direction, align: getComputedStyle(el).textAlign, font: getComputedStyle(el).fontFamily.split(",")[0], left: Math.round(r.left - pr.left), right: Math.round(pr.right - r.right), lines: Math.round(r.height / (parseFloat(getComputedStyle(el).lineHeight) || size * 1.2)) };
      }
      const all = texts.join(" \n ");
      return {
        name,
        arabicInName: name ? hasArabic(name.text) : false,
        outside,
        clipped: [...new Set(clipped)],
        prints: {
          visa: /visa|residen|تأشيرة|إقامة/i.test(all),
          availability: /availab|notice|immediate|متاح|إشعار/i.test(all),
          licence: /licen[cs]e|رخصة/i.test(all),
          nationality: /nationality|الجنسية/i.test(all),
        },
        lang: cv.getAttribute("lang") ?? cv.closest("[lang]")?.getAttribute("lang") ?? "",
        dir: cv.getAttribute("dir") ?? getComputedStyle(cv).direction,
        replacement: /\uFFFD|□/.test(all),
      };
    });
    rows.push({ template: t, persona: p, ...m });
    if (shots) await page.screenshot({ path: path.join(shots, `${t}-${p}.png`), clip: { x: 0, y: 0, width: 1100, height: 520 } }).catch(() => {});
  }
}
await browser.close();
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(`${rows.length} headers -> ${out}`);
for (const r of rows) {
  const flags = [r.error, r.outside?.length ? `outside:${r.outside.length}` : "", r.clipped?.length ? `clipped:${r.clipped.length}` : "", r.replacement ? "missing-glyph" : "", r.name && r.name.lines > 2 ? `name-lines:${r.name.lines}` : ""].filter(Boolean);
  if (flags.length) console.log(`${r.template.padEnd(18)} ${r.persona.padEnd(12)} ${flags.join(" ")} ${JSON.stringify((r.outside ?? []).concat(r.clipped ?? []).slice(0, 3))}`);
}
