// CTA inventory (CTA pass, 2026-12-20). Reads rendered pages and lists every
// call to action: its words, where it goes and its click id, so a wording
// change can be checked against the ids it must not change.
//
//   node scripts/cta-inventory.mjs <base url> <out.json> [--shots=<dir> --tag=<before|after>] <path> [<path> ...]
//
// A CTA here is anything with a click id (`data-cta-id`), any <button>, and
// any link drawn as a button. Plain text links inside paragraphs are left out.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const [base, out, ...rest] = process.argv.slice(2);
const opt = (n) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const paths = rest.filter((a) => !a.startsWith("--"));
const shots = opt("shots");
const tag = opt("tag") ?? "shot";
if (shots) fs.mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const rows = [];
for (const [width, height, size] of [[1280, 800, "desktop"], [390, 844, "phone"]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600 });
  await ctx.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|clarity\.ms|vercel-insights\.com|sentry\.io|\/_vercel\/insights/, (r) => r.abort());
  const page = await ctx.newPage();
  for (const p of paths) {
    const res = await page.goto(base + p, { waitUntil: "networkidle" }).catch(() => null);
    if (!res) continue;
    await page.waitForTimeout(400);
    if (shots) await page.screenshot({ path: path.join(shots, `${tag}-${size}-${(p.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home")}.png`) });
    const found = await page.evaluate(() => {
      const looksLikeButton = (el) => {
        const c = typeof el.className === "string" ? el.className : "";
        return el.tagName === "BUTTON" || /(^|\s)(cv-btn|btn)|rounded-full|bg-accent|bg-ink|bg-gold/.test(c);
      };
      return [...document.querySelectorAll("a, button")]
        .filter((el) => el.hasAttribute("data-cta-id") || looksLikeButton(el))
        .filter((el) => el.getClientRects().length > 0)
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(),
            label: el.getAttribute("aria-label") ?? "",
            href: el.getAttribute("href") ?? "",
            id: el.getAttribute("data-cta-id") ?? "",
            location: el.getAttribute("data-cta-location") ?? "",
            w: Math.round(r.width),
            overflow: el.scrollWidth > el.clientWidth + 1,
            lines: Math.round(r.height / (parseFloat(getComputedStyle(el).lineHeight) || 20)),
          };
        })
        .filter((x) => x.text || x.label);
    });
    for (const f of found) rows.push({ page: p, size, ...f });
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
const ids = new Set(rows.filter((r) => r.id).map((r) => r.id));
console.log(`${rows.length} rows, ${ids.size} click ids, ${rows.filter((r) => r.overflow).length} overflowing -> ${out}`);
