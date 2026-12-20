// The scanned CVs of the import accuracy corpus (5C checks, 2026-12-20).
//
// A scan is a picture of a page inside a PDF: no text layer, so the import
// can only read it by OCR. These five are made here, from made-up people
// already in the corpus, so each has an answer key and a text twin to
// compare with:
//
//   scan-clean          a flatbed scan of the "clean" CV
//   scan-photo          the same page photographed on a desk: turned 2.4
//                       degrees, sheared, unevenly lit, a little out of focus
//   scan-two-column     a flatbed scan of the two-column CV (tinted sidebar)
//   scan-low-contrast   the "clean" CV as a faded photocopy: grey on grey
//   scan-arabic-name    the "arabic-name" CV: an Arabic name line above the
//                       Latin one (the English model cannot read Arabic)
//
// Chrome draws each page (Playwright, the system Chrome), sharp ages it, and
// the JPEG goes into a one-page PDF. The files are committed; run this again
// only to change one (`node scripts/make-scan-fixtures.mjs`), then
// `npm run check:ocr` to read them again.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "__fixtures__", "import-accuracy");
const read = (f) => fs.readFileSync(path.join(DIR, f), "utf8");
const html = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/* ── pages ─────────────────────────────────────────────────────────────── */

const CSS = `
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 794px; height: 1123px; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 14.5px; line-height: 1.45; color: var(--ink, #111); background: var(--paper, #fff); }
  .page { padding: 64px 70px; }
  h1 { font-size: 30px; line-height: 1.2; }
  h1.ar { font-family: "Segoe UI", Tahoma, Arial, sans-serif; direction: rtl; text-align: left; }
  h2 { font-size: 14.5px; letter-spacing: 0.4px; margin: 18px 0 5px; padding-bottom: 3px; border-bottom: 1px solid var(--ink, #111); }
  li { margin-left: 18px; }
  .gap { height: 9px; }
`;

/** A corpus text file as a plain one-column page. */
function onePage(name, vars = "") {
  const lines = read(`${name}.txt`).split(/\r?\n/);
  let first = true;
  const body = lines
    .map((l) => {
      if (!l.trim()) return '<div class="gap"></div>';
      if (first) {
        first = false;
        const arabic = /[\u0600-\u06FF]/.test(l);
        return `<h1${arabic ? ' class="ar"' : ""}>${html(l)}</h1>`;
      }
      if (/^[\u0600-\u06FF]/.test(l) === false && /^[A-Z][A-Za-z .'-]+$/.test(l) && lines.indexOf(l) === 1 && /[\u0600-\u06FF]/.test(lines[0])) {
        return `<h1>${html(l)}</h1>`; // the Latin name under the Arabic one
      }
      if (/^[A-Z][A-Z &]+$/.test(l.trim())) return `<h2>${html(l)}</h2>`;
      if (l.startsWith("• ")) return `<ul><li>${html(l.slice(2))}</li></ul>`;
      return `<p>${html(l)}</p>`;
    })
    .join("\n");
  return `<!doctype html><meta charset="utf-8"><style>${CSS} :root{${vars}}</style><div class="page">${body}</div>`;
}

/** The two-column CV (same words as two-column-pdf.pdf), with a tinted sidebar. */
function twoColumnPage() {
  const side = [
    ["CONTACT", ["imran.sheikh@example.test", "+971 52 444 5566", "Abu Dhabi, UAE"]],
    ["SKILLS", ["AutoCAD", "Primavera P6", "Quantity take-off", "Site supervision"]],
    ["LANGUAGES", ["English", "Urdu", "Hindi"]],
    ["DETAILS", ["Nationality: Indian", "Visa: Employment visa", "Notice: 60 days"]],
  ];
  const main = [
    ["PROFILE", ["Civil engineer with seven years on residential towers and road works in Dubai and Abu Dhabi."]],
    ["EXPERIENCE", [
      "Site Engineer", "Al Noor Contracting LLC", "Feb 2021 - Present",
      "- Supervised concrete works on a 32-floor tower", "- Checked shop drawings against IFC drawings",
      "", "Junior Site Engineer", "Gulf Bridge Builders", "Aug 2017 - Jan 2021",
      "- Prepared daily site reports for the consultant",
    ]],
    ["EDUCATION", ["B.Tech Civil Engineering", "Anna University", "2013 - 2017"]],
  ];
  const col = (blocks) =>
    blocks.map(([h, ls]) => `<h2>${h}</h2>` + ls.map((l) => (l ? `<p>${html(l)}</p>` : '<div class="gap"></div>')).join("")).join("");
  return `<!doctype html><meta charset="utf-8"><style>${CSS}
    .top { padding: 56px 60px 18px; } .top p { font-size: 16px; }
    .cols { display: flex; height: 960px; }
    .side { width: 250px; padding: 6px 22px 0 60px; background: #e8edf2; font-size: 13px; }
    .main { flex: 1; padding: 6px 60px 0 30px; }
  </style><div class="top"><h1>Imran Sheikh</h1><p>Site Engineer</p></div>
  <div class="cols"><div class="side">${col(side)}</div><div class="main">${col(main)}</div></div>`;
}

/* ── ageing ────────────────────────────────────────────────────────────── */

/** A flatbed scan: grey, 200 dpi, a touch soft, a little sensor noise. */
async function flatbed(png, { blur = 0.4, quality = 72, noise = 6 } = {}) {
  const base = await sharp(png).resize({ width: 1654 }).greyscale().blur(blur).toBuffer({ resolveWithObject: true });
  return grain(base.data, base.info, noise, quality);
}

async function grain(data, info, sigma, quality) {
  const speckle = await sharp({
    create: { width: info.width, height: info.height, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma } },
  }).greyscale().png().toBuffer();
  return sharp(data, info.format === "raw" ? { raw: info } : undefined)
    .composite([{ input: speckle, blend: "soft-light" }])
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
}

/** A phone photo of the printed page lying on a desk. */
async function photo(png) {
  const desk = "#5f5347";
  const page = await sharp(png).resize({ width: 1500 }).toBuffer();
  const turned = await sharp(page)
    .rotate(2.4, { background: desk })
    .affine([[1, 0.035], [0.012, 1]], { background: desk })
    .extend({ top: 70, bottom: 90, left: 60, right: 80, background: desk })
    .png()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = turned.info;
  // Light from the top left, a soft shadow of the phone across the lower right.
  const light = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9b2a6"/></linearGradient>
        <radialGradient id="s" cx="0.82" cy="0.78" r="0.42"><stop offset="0" stop-color="#8d8a86"/><stop offset="1" stop-color="#ffffff"/></radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#s)" opacity="0.55"/>
    </svg>`,
  );
  const lit = await sharp(turned.data).composite([{ input: light, blend: "multiply" }]).blur(0.9).png().toBuffer({ resolveWithObject: true });
  return grain(lit.data, lit.info, 10, 58);
}

/* ── a one-page PDF holding one JPEG ───────────────────────────────────── */

async function pdfOfJpeg(jpeg) {
  const { width, height, channels } = await sharp(jpeg).metadata();
  // 200 pixels to the inch, as a scanner would report it.
  const w = Math.round((width * 72) / 200);
  const h = Math.round((height * 72) / 200);
  const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q\n`;
  const head = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  ];
  const parts = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "latin1")];
  const offsets = [];
  let size = parts[0].length;
  const push = (b) => { parts.push(b); size += b.length; };
  const obj = (n, body) => { offsets[n] = size; push(Buffer.from(`${n} 0 obj\n${body}\nendobj\n`, "latin1")); };
  head.forEach((b, i) => obj(i + 1, b));
  offsets[4] = size;
  push(Buffer.from(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /${channels === 1 ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, "latin1"));
  push(jpeg);
  push(Buffer.from("\nendstream\nendobj\n", "latin1"));
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}endstream`);
  const xref = size;
  let tail = `xref\n0 6\n0000000000 65535 f \n`;
  for (let n = 1; n <= 5; n++) tail += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  tail += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  push(Buffer.from(tail, "latin1"));
  return Buffer.concat(parts);
}

/* ── make them ─────────────────────────────────────────────────────────── */

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const ctx = await browser.newContext({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2.5 });
const tab = await ctx.newPage();
async function shot(markup) {
  await tab.setContent(markup, { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  return tab.screenshot({ type: "png" });
}

const FADED = "--ink:#8f8f8f;--paper:#dedbd3;";
const jobs = [
  ["scan-clean", "clean", "A flatbed scan of the clean CV (200 dpi, grey).", async () => flatbed(await shot(onePage("clean")))],
  ["scan-photo", "clean", "The clean CV printed and photographed on a desk: turned, sheared, unevenly lit, slightly out of focus.", async () => photo(await shot(onePage("clean")))],
  ["scan-two-column", "two-column", "A flatbed scan of the two-column CV, with a tinted sidebar.", async () => flatbed(await shot(twoColumnPage()))],
  ["scan-low-contrast", "clean", "The clean CV as a faded photocopy: mid-grey letters on grey paper, soft.", async () => flatbed(await shot(onePage("clean", FADED)), { blur: 0.8, quality: 55, noise: 12 })],
  ["scan-arabic-name", "arabic-name", "A flatbed scan of the CV with an Arabic name line above the Latin one. The English model cannot read the Arabic line.", async () => flatbed(await shot(onePage("arabic-name")))],
];
for (const [name, twin, note, make] of jobs) {
  const jpeg = await make();
  const pdf = await pdfOfJpeg(jpeg);
  fs.writeFileSync(path.join(DIR, `${name}.pdf`), pdf);
  const truth = JSON.parse(read(`${twin}.truth.json`));
  fs.writeFileSync(path.join(DIR, `${name}.truth.json`), JSON.stringify({ note, viaOcr: true, twin, fields: truth.fields }, null, 2) + "\n");
  console.log(`wrote ${name}.pdf (${Math.round(pdf.length / 1024)} KB)`);
}
await browser.close();
