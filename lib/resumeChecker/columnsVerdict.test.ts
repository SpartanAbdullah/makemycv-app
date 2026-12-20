/**
 * The checker's two-column note (lib/resumeChecker/columnsVerdict.ts) and the
 * promise that the checker reads a file the way the builder import does.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import path from "node:path";

import { columnsVerdict } from "./columnsVerdict";

const root = path.join(__dirname, "..", "..");
const read = (...p: string[]) => fs.readFileSync(path.join(root, ...p), "utf8");

describe("columnsVerdict", () => {
  const tidy = read("__fixtures__", "import-accuracy", "clean.txt");
  const woven = read("__fixtures__", "import-accuracy", "two-column.txt");

  test("a one-column file gets no note", () => {
    assert.equal(columnsVerdict("none", tidy), undefined);
  });

  test("columns read one after the other say so", () => {
    assert.equal(columnsVerdict("split", tidy), "split");
  });

  test("columns the reader was not sure of are called mixed, like the import's warning", () => {
    assert.equal(columnsVerdict("unsure", tidy), "mixed");
  });

  test("text that looks woven is called mixed whatever the reader said", () => {
    assert.equal(columnsVerdict("none", woven), "mixed");
    assert.equal(columnsVerdict("split", woven), "mixed");
  });
});

describe("the checker reads a file the way the import does", () => {
  const dropzone = read("components", "resume-checker", "UploadDropzone.tsx");

  test("the dropzone passes the column options to both readers", () => {
    assert.match(dropzone, /extractPdfTextInBrowserDetailed\(file, \{ columns: true \}\)/);
    assert.match(dropzone, /extractDocxTextInBrowser\(file, \{\s*layout: true/);
  });

  test("the verdict goes to the panel and is never an analytics parameter", () => {
    assert.match(dropzone, /columns: columnsVerdict\(columnsRead, rawText\)/);
    for (const line of dropzone.split(/\r?\n/)) {
      if (/track[A-Z]\w*\(/.test(line)) assert.doesNotMatch(line, /columns/i, line);
    }
  });

  test("nothing new is sent to the route: the body is the text and the file name", () => {
    assert.match(dropzone, /body: JSON\.stringify\(\{ rawText, fileName: file\.name \}\)/);
  });
});
