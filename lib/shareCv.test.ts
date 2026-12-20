import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import {
  COVER_NOTE,
  EMAIL_CV_NOT_AVAILABLE,
  EMAIL_MY_CV_ON,
  RECRUITER_MESSAGE,
  SHARE_ACTIONS,
  canShareFile,
  emailCvToMe,
  mailtoUrl,
  shareMessage,
  whatsappUrl,
} from "./shareCv";
import { forgetExport, forgetForChecker, handToChecker, lastExport, peekForChecker, rememberExport } from "./lastExport";
import { useCvStore } from "./store/cvStore";

const src = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");

describe("the share links carry the file's name and nothing else of the CV", () => {
  const name = "CV_Sana_Ali.pdf";

  test("one short line", () => {
    assert.equal(shareMessage(name), "Hello, please find my CV attached: CV_Sana_Ali.pdf");
  });

  test("WhatsApp: only the text, no phone number chosen for the person", () => {
    const u = new URL(whatsappUrl(name));
    assert.equal(u.origin + u.pathname, "https://wa.me/");
    assert.deepEqual([...u.searchParams.keys()], ["text"]);
    assert.equal(u.searchParams.get("text"), shareMessage(name));
  });

  test("email: a draft with no recipient, a subject and the same line", () => {
    const u = mailtoUrl(name);
    assert.ok(u.startsWith("mailto:?"));
    const q = new URLSearchParams(u.slice("mailto:?".length));
    assert.deepEqual([...q.keys()].sort(), ["body", "subject"]);
    assert.equal(q.get("body"), shareMessage(name));
  });

  test("a name with spaces or Arabic letters survives the link", () => {
    const odd = "CV_نور_الهاشمي.pdf";
    assert.equal(new URL(whatsappUrl(odd)).searchParams.get("text"), shareMessage(odd));
  });

  test("the ready-made notes leave blanks, carry no figure and no CV detail", () => {
    for (const t of [RECRUITER_MESSAGE, COVER_NOTE]) {
      assert.match(t, /\[job title\]/);
      assert.doesNotMatch(t, /\d/);
      assert.doesNotMatch(t, /\{\{|__/);
    }
    assert.match(COVER_NOTE, /\[your name\]/);
  });

  test("the row is built from these and reads nothing else of the CV", () => {
    const row = src("components", "builder", "ShareRow.tsx");
    assert.doesNotMatch(row, /useCvStore|personal\.|data\.personal/);
    assert.doesNotMatch(row, /fetch\(/);
    // Every tap is counted as a word from the list, at the post-export location.
    for (const m of row.matchAll(/count\("([a-z_]+)"\)/g)) assert.ok((SHARE_ACTIONS as readonly string[]).includes(m[1]), m[1]);
    assert.match(row, /cta_location: "post_export"/);
  });
});

describe("sharing the file itself", () => {
  const file = { name: "CV.pdf" } as File;

  test("only where the browser says it can share files", () => {
    assert.equal(canShareFile(file, undefined), false);
    assert.equal(canShareFile(file, { share: async () => {}, canShare: () => true } as never), true);
    assert.equal(canShareFile(file, { share: async () => {}, canShare: () => false } as never), false);
    assert.equal(canShareFile(file, { share: async () => {} } as never), false);
    assert.equal(canShareFile(file, { share: async () => {}, canShare: () => { throw new Error("no"); } } as never), false);
  });
});

describe("the card after a download leads with the file", () => {
  const card = src("components", "builder", "DownloadSupportCard.tsx");

  test("the share row is drawn before the support line and before the one ask", () => {
    const share = card.indexOf("<ShareRow");
    const support = card.indexOf("data-support-line");
    const ask = card.indexOf('{ask === "next" ?');
    assert.ok(share > 0 && support > share && ask > support, JSON.stringify({ share, support, ask }));
  });

  test("the download itself is never held back for any of it", () => {
    assert.doesNotMatch(src("components", "builder", "ShareRow.tsx"), /paywall|isPro|coupon/i);
    assert.doesNotMatch(card, /paywall/i);
  });
});

describe("the file kept in memory", () => {
  test("is remembered after an export, and forgotten by Start a new CV", () => {
    rememberExport({ blob: new Blob(["x"]), filename: "CV.pdf", kind: "pdf" });
    handToChecker({ name: "CV.pdf" } as File);
    assert.equal(lastExport()?.filename, "CV.pdf");
    assert.equal(peekForChecker()?.name, "CV.pdf");
    useCvStore.getState().reset();
    assert.equal(lastExport(), null);
    assert.equal(peekForChecker(), null);
    forgetExport();
    forgetForChecker();
  });

  test("it is never written to storage and never sent by the file that holds it", () => {
    const f = src("lib", "lastExport.ts");
    assert.doesNotMatch(f, /localStorage|sessionStorage|indexedDB|fetch\(/);
  });

  test("both CV exports remember their file; a backup and a cover letter do not", () => {
    assert.match(src("hooks", "useDownloadCV.ts"), /rememberExport\(\{ blob, filename, kind: "pdf" \}\)/);
    assert.match(src("lib", "utils", "docxExport.ts"), /rememberExport\(\{ blob, filename, kind: "docx" \}\)/);
    assert.doesNotMatch(src("lib", "utils", "download.ts"), /rememberExport/);
    assert.doesNotMatch(src("lib", "coverLetter", "docx.ts"), /rememberExport/);
  });
});

describe("Check this CV", () => {
  test("the Review step hands a file over and sends nothing itself", () => {
    const review = src("components", "builder", "steps", "ReviewStep.tsx");
    assert.match(review, /handToChecker\(new File\(\[blob\], filename/);
    assert.match(review, /router\.push\("\/resume-checker"\)/);
    assert.doesNotMatch(review, /api\/resume-checker/);
  });

  test("the checker waits for a press before it reads the file", () => {
    const zone = src("components", "resume-checker", "UploadDropzone.tsx");
    assert.match(zone, /useState<File \| null>\(\(\) => peekForChecker\(\)\)/);
    // submit(file) for a handed file only inside the button's onClick.
    const block = zone.slice(zone.indexOf('data-testid="checker-handed-cv"'), zone.indexOf("Use another file"));
    assert.match(block, /onClick=\{\(\) => \{[\s\S]*submit\(file\)/);
    assert.match(block, /sends that text to our AI service/);
    assert.doesNotMatch(zone, /useEffect\([^)]*peekForChecker/);
  });
});

describe("Email me this CV", () => {
  test("off unless switched on, and it never pretends to send", async () => {
    assert.equal(EMAIL_MY_CV_ON, false);
    assert.deepEqual(await emailCvToMe(), { ok: false, reason: "not_available" });
    assert.match(EMAIL_CV_NOT_AVAILABLE, /nothing was sent/);
    assert.doesNotMatch(src("lib", "shareCv.ts"), /fetch\(/);
    // No route exists that could receive a CV file.
    assert.equal(fs.existsSync(path.join(process.cwd(), "app", "api", "email-cv")), false);
  });
});
