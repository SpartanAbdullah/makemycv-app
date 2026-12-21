// The OCR checks for scanned CVs (5C, 2026-12-20). Local only: the switch
// NEXT_PUBLIC_OCR_IMPORT stays off in production.
//
// Reads the five scans in __fixtures__/import-accuracy/ (scan-*.pdf, made by
// scripts/make-scan-fixtures.mjs) with the product's own OCR code, in a real
// Chrome, and reports what the switch-on decision needs:
//
//   text      what was read, written to scan-*.ocr.txt beside each scan, so
//             `npm run accuracy:import` can score the fields without a browser
//   download  every file the browser asked for, its size as sent, and proof
//             that nothing was asked of another origin
//   time      loading the reader and reading one page, on this computer and
//             again with the tab held to a quarter of one processor core.
//             Chrome's own "CPU 4x slowdown" does not reach a worker, and
//             the OCR runs in one, so the tab's process is pinned to one
//             core and three busy programs are pinned beside it (Windows
//             only). A loop timed in a worker before and after says how
//             much slower the tab really ran.
//   memory    the peak size of the tab's process while a page is read
//
// No server: Chrome is given each file from disk under a made-up origin, at
// the same addresses the app serves them from (/ocr/...). The code under
// test is the compiled lib/importers/ocr.ts and ocrBrowser.ts, unchanged.
//
// What this cannot show: a real phone (less memory, heat, a different
// browser), and the builder's own screens around the reader, which
// `SMOKE_OCR=1 npm run smoke:import` checks against a running build.
//
// Usage: npm run check:ocr        (WRITE=0 to leave the .ocr.txt files alone)

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { spawn, spawnSync } from "node:child_process";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(root, "__fixtures__", "import-accuracy");
const ORIGIN = "http://ocr.test";
const SCANS = fs.readdirSync(DIR).filter((f) => /^scan-.*\.pdf$/.test(f)).map((f) => f.replace(/\.pdf$/, "")).sort();
const WRITE = process.env.WRITE !== "0";
const VERSION = JSON.parse(fs.readFileSync(path.join(root, "node_modules/tesseract.js/package.json"), "utf8")).version;

const built = (f) => fs.readFileSync(path.join(root, ".test-build", "importers", f), "utf8");
const cjs = ["importErrors", "ocr", "ocrBrowser"]
  .map((m) => `${JSON.stringify("./" + m)}: function (module, exports, require) {\n${built(m + ".js")}\n}`)
  .join(",\n");
const HARNESS = `<!doctype html><meta charset="utf-8"><title>ocr check</title>
<script src="/tesseract.min.js"></script>
<script>
  var process = { env: {} };
  var mods = {${cjs}};
  var cache = {};
  function req(n) {
    if (n === "tesseract.js") return window.Tesseract;
    if (cache[n]) return cache[n].exports;
    var m = (cache[n] = { exports: {} });
    mods[n](m, m.exports, req);
    return m.exports;
  }
  window.ocr = req("./ocr");
  window.ocrBrowser = req("./ocrBrowser");
</script>
<script type="module">
  import * as pdfjs from "/pdfjs/pdf.mjs";
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.mjs";
  window.pdfjs = pdfjs;
  window.ready = true;
</script>`;

/** Address -> file on disk. The /ocr/ addresses are the app's own. */
function fileFor(pathname) {
  if (pathname === "/tesseract.min.js") return path.join(root, "node_modules/tesseract.js/dist/tesseract.min.js");
  if (pathname.startsWith("/pdfjs/")) return path.join(root, "node_modules/pdfjs-dist/build", pathname.slice(7));
  const core = `/ocr/tesseract-${VERSION}/`;
  if (pathname === `${core}worker.min.js`) return path.join(root, "node_modules/tesseract.js/dist/worker.min.js");
  if (pathname.startsWith(core)) return path.join(root, "node_modules/tesseract.js-core", pathname.slice(core.length));
  if (pathname.startsWith("/ocr/lang/")) return path.join(root, "public", pathname);
  if (pathname.startsWith("/fixtures/")) return path.join(DIR, pathname.slice(10));
  return null;
}
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".gz": "application/gzip", ".pdf": "application/pdf" };

/** Peak working set of the given processes, sampled by one PowerShell loop. */
function watchMemory(pids) {
  const peak = new Map();
  if (process.platform !== "win32" || pids.length === 0) return { peak, stop() {}, mark() {} };
  const ps = spawn("powershell", ["-NoProfile", "-Command",
    `while ($true) { Get-Process -Id ${pids.join(",")} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.WorkingSet64)" }; Start-Sleep -Milliseconds 200 }`]);
  let total = 0;
  const last = new Map();
  ps.stdout.on("data", (b) => {
    for (const line of String(b).split(/\r?\n/)) {
      const [id, ws] = line.trim().split(" ").map(Number);
      if (!id || !ws) continue;
      last.set(id, ws);
      total = Math.max(total, [...last.values()].reduce((a, v) => a + v, 0));
    }
  });
  return {
    peak,
    now: () => [...last.values()].reduce((a, v) => a + v, 0),
    take() { const t = total; total = 0; return t; },
    stop() { ps.kill(); },
  };
}

async function run(profile, rate) {
  const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  const results = [];
  for (const name of SCANS) {
    // A new context each time: nothing cached, as on a first scan.
    const context = await browser.newContext();
    const page = await context.newPage();
    const requests = [];
    const offOrigin = [];
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== ORIGIN) {
        offOrigin.push(url.origin);
        return route.abort();
      }
      if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: HARNESS });
      const file = fileFor(url.pathname);
      if (!file || !fs.existsSync(file)) {
        requests.push({ path: url.pathname, missing: true });
        return route.fulfill({ status: 404, body: "" });
      }
      const body = fs.readFileSync(file);
      requests.push({ path: url.pathname, raw: body.length, body });
      return route.fulfill({ contentType: TYPES[path.extname(file)] ?? "application/octet-stream", body });
    });

    await page.goto(`${ORIGIN}/`);
    await page.waitForFunction(() => window.ready === true);

    const info = await (await browser.newBrowserCDPSession()).send("SystemInfo.getProcessInfo").catch(() => ({ processInfo: [] }));
    const renderers = info.processInfo.filter((p) => p.type === "renderer").map((p) => p.id);
    const mem = watchMemory(renderers);
    await new Promise((r) => setTimeout(r, 1500));
    const idle = mem.now?.() ?? 0;
    mem.take?.();

    // A fixed loop in a worker: how fast this tab runs, before and after it is held back.
    const loop = () =>
      page.evaluate(() => new Promise((done) => {
        const src = "onmessage=()=>{const t=performance.now();let x=0;for(let i=0;i<3e8;i++)x+=i%7;postMessage(performance.now()-t)}";
        const w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
        w.onmessage = (e) => { w.terminate(); done(e.data); };
        w.postMessage(1);
      }));
    const free = await loop();
    const hogs = [];
    let slowdown = 1;
    if (rate > 1 && process.platform === "win32") {
      const pin = (ids) => spawnSync("powershell", ["-NoProfile", "-Command", `${ids.map((id) => `(Get-Process -Id ${id}).ProcessorAffinity = 1`).join("; ")}`]);
      for (let k = 0; k < rate - 1; k++) hogs.push(spawn(process.execPath, ["-e", "for(;;){}"], { stdio: "ignore" }));
      pin([...renderers, ...hogs.map((h) => h.pid)]);
      slowdown = (await loop()) / free;
    }

    const out = await page.evaluate(async (file) => {
      const data = await (await fetch(`/fixtures/${file}.pdf`)).arrayBuffer();
      const t0 = performance.now();
      let firstPage = 0;
      try {
        const r = await window.ocr.runOcrFallback(data, {
          recognise: (d, ctx) => window.ocrBrowser.recognisePdfPages(window.pdfjs, d, ctx),
          onProgress: (p) => { if (p.page === 1) firstPage = performance.now(); },
        });
        const end = performance.now();
        return { ok: true, text: r.text, confidence: r.confidence, pagesRead: r.pagesRead, loadMs: firstPage - t0, pageMs: (end - firstPage) / r.pagesRead };
      } catch (e) {
        return { ok: false, outcome: e && e.ocrOutcome, kind: e && e.kind, ms: performance.now() - t0 };
      }
    }, name);
    await new Promise((r) => setTimeout(r, 400));
    const peak = mem.take?.() ?? 0;
    mem.stop();
    for (const h of hogs) h.kill();

    results.push({ name, ...out, idleMb: idle / 1048576, peakMb: peak / 1048576, requests, offOrigin, slowdown });
    await context.close();
  }
  await browser.close();
  return { profile, rate, results };
}

const mb = (n) => (n / 1048576).toFixed(2);
const laptop = await run("this computer", 1);
const phone = await run("the tab held to a quarter of one core", 4);

// What was read, for the accuracy table.
if (WRITE) {
  for (const r of laptop.results) {
    const file = path.join(DIR, `${r.name}.ocr.txt`);
    if (r.ok) fs.writeFileSync(file, r.text + "\n");
    else if (fs.existsSync(file)) fs.rmSync(file);
  }
}

// Downloads: the first scan of a visit.
const first = laptop.results[0];
const assets = first.requests.filter((q) => !q.missing && !q.path.startsWith("/fixtures/") && !q.path.startsWith("/pdfjs/"));
console.log("\nWhat the browser downloads for a first scan (pdf.js is already loaded for any PDF import)\n");
console.log("| File | As stored | As sent (brotli; the language data is already gzipped) |");
console.log("|---|---:|---:|");
let sent = 0;
for (const q of assets) {
  const wire = q.path.endsWith(".gz") ? q.raw : zlib.brotliCompressSync(q.body).length;
  sent += wire;
  console.log(`| ${q.path} | ${mb(q.raw)} MB | ${mb(wire)} MB |`);
}
console.log(`| **total** | ${mb(assets.reduce((a, q) => a + q.raw, 0))} MB | ${mb(sent)} MB |`);
for (const [label, mbps] of [["slow 4G, 1.6 Mbit/s", 1.6], ["4G, 9 Mbit/s", 9]]) {
  console.log(`Download at ${label}: about ${Math.round((sent * 8) / (mbps * 1e6))} s (worked out from the size, not measured)`);
}
const missing = [...laptop.results, ...phone.results].flatMap((r) => r.requests.filter((q) => q.missing).map((q) => q.path));
const off = [...laptop.results, ...phone.results].flatMap((r) => r.offOrigin);
console.log(`Requests to another origin: ${off.length}${off.length ? " " + [...new Set(off)].join(", ") : ""}`);
if (missing.length) console.log(`Asked for and not found: ${[...new Set(missing)].join(", ")}`);

for (const set of [laptop, phone]) {
  console.log(`\nReading one page: ${set.profile}\n`);
  console.log("| Scan | Outcome | Confidence | Load the reader | Read the page | Tab memory idle | Tab memory peak |");
  console.log("|---|---|---:|---:|---:|---:|---:|");
  for (const r of set.results) {
    console.log(r.ok
      ? `| ${r.name} | read | ${r.confidence.toFixed(0)} | ${(r.loadMs / 1000).toFixed(1)} s | ${(r.pageMs / 1000).toFixed(1)} s | ${r.idleMb.toFixed(0)} MB | ${r.peakMb.toFixed(0)} MB |`
      : `| ${r.name} | not read (${r.outcome ?? r.kind}) | | | ${(r.ms / 1000).toFixed(1)} s in all | ${r.idleMb.toFixed(0)} MB | ${r.peakMb.toFixed(0)} MB |`);
  }
  if (set.rate > 1) console.log(`Measured slowdown of a worker in the tab, per scan: ${set.results.map((r) => r.slowdown.toFixed(1) + "x").join(", ")}`);
  else console.log(`This computer: ${os.cpus()[0].model.trim()}, ${os.cpus().length} threads, ${(os.totalmem() / 2 ** 30).toFixed(0)} GB`);
}
if (off.length) process.exit(1);
