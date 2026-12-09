import { test } from "node:test";
import assert from "node:assert/strict";
import { breakToFit, fitNameCss, separatorPieces, sizeToFit, textWidthEm, wholeWords } from "./lineBreaks";

test("a run of spaces is answered one space at a time, a word whole", () => {
  assert.deepEqual(wholeWords("  "), [" ", " "]);
  assert.deepEqual(wholeWords("   "), [" ", " ", " "]);
  assert.deepEqual(wholeWords(" "), [" "]);
  assert.deepEqual(wholeWords("state-of-the-art"), ["state-of-the-art"]);
  assert.deepEqual(wholeWords("•"), ["•"]);
});

test("pieces end after . / - _ and start at @, and rebuild the word", () => {
  const cases = [
    "venkataraman.subramaniam@emiratesglobal-engineering.ae",
    "linkedin.com/in/venkataraman-subramaniam-krishnamurthy",
    "Subramaniam-Krishnamurthy",
    "first_last.name@mail.co",
  ];
  for (const word of cases) assert.equal(separatorPieces(word).join(""), word);
  assert.deepEqual(separatorPieces("Subramaniam-Krishnamurthy"), ["Subramaniam-", "Krishnamurthy"]);
  assert.deepEqual(separatorPieces("priya.menon@gmail.com"), ["priya.", "menon", "@gmail.com"]);
});

test("a short piece is never left alone on a line", () => {
  assert.deepEqual(separatorPieces("Al-Mansoori"), ["Al-Mansoori"]);
  assert.deepEqual(separatorPieces("a.b.c.d"), ["a.b.c.d"]);
  assert.deepEqual(separatorPieces("linkedin.com/in/jo"), ["linkedin.", "com/", "in/jo"]);
  for (const piece of separatorPieces("x.y@longdomainname.co.uk")) assert.ok(piece.length >= 4, piece);
});

test("the width estimate is within 4% of the measured width", () => {
  // fontkit, inter-700.ttf: Krishnamurthy 7.33em, Venkataraman 7.11em.
  const k = textWidthEm("Krishnamurthy", "sans", true);
  const v = textWidthEm("Venkataraman", "sans", true);
  assert.ok(Math.abs(k / 7.33 - 1) < 0.04, String(k));
  assert.ok(Math.abs(v / 7.11 - 1) < 0.04, String(v));
  // The serif face is much narrower: instrument-serif-400.ttf, 5.26em.
  const s = textWidthEm("Krishnamurthy", "serif", true);
  assert.ok(Math.abs(s / 5.26 - 1) < 0.04, String(s));
  // inter-400.ttf at 7.5pt: 116.7pt and 138.5pt.
  assert.ok(Math.abs((textWidthEm("khalid.almansoori@example.com") * 7.5) / 116.7 - 1) < 0.04);
  assert.ok(Math.abs((textWidthEm("linkedin.com/in/aisha-rahman-example") * 7.5) / 138.5 - 1) < 0.04);
});

test("a word that fits the column is left whole", () => {
  const cb = breakToFit({ width: 120, size: 7.5 });
  assert.deepEqual(cb("priya.menon@gmail.com"), ["priya.menon@gmail.com"]);
  assert.deepEqual(cb("Email:"), ["Email:"]);
  assert.deepEqual(cb(" "), [" "]);
  assert.deepEqual(cb("  "), [" ", " "]);
  // An address that fits its own line is never split: "Email:" goes above it.
  assert.deepEqual(breakToFit({ width: 120, size: 7.5, slack: 7.5 })("khalid.almansoori@example.com"), ["khalid.almansoori@example.com"]);
});

test("a part that is inside the slack is not cut", () => {
  // "Krishnamurthy" is 121pt at 16.5pt bold in a 120pt column.
  const cb = breakToFit({ width: 120, size: 16.5, bold: true, slack: 7.5 });
  assert.deepEqual(cb("Subramaniam-Krishnamurthy"), ["Subramaniam-", "", "Krishnamurthy"]);
});

test("a string may run into half the padding before it is broken", () => {
  const word = "linkedin.com/in/aisha-rahman-example"; // 138.5pt at 7.5pt
  assert.deepEqual(breakToFit({ width: 135, size: 7.5, slack: 7.5 })(word), [word]);
  assert.ok(breakToFit({ width: 120, size: 7.5, slack: 7.5 })(word).includes(""));
});

test("a word wider than the column may break at a separator, with no hyphen", () => {
  const cb = breakToFit({ width: 120, size: 7.5 });
  const email = "venkataraman.subramaniam@emiratesglobal-engineering.ae";
  const parts = cb(email);
  assert.equal(parts.join(""), email);
  assert.ok(parts.includes(""), "an empty piece marks each place the line may end");
  assert.ok(!parts.some((p) => p === "-"));
  // Never two real pieces in a row: textkit would draw a hyphen between them.
  parts.forEach((p, i) => {
    if (i > 0) assert.ok(p === "" || parts[i - 1] === "", `${parts[i - 1]}|${p}`);
  });
});

test("a part with no separator that is still too wide is cut to fit", () => {
  const o = { width: 120, size: 7.5 };
  const word = "a".repeat(80);
  const parts = breakToFit(o)(word).filter(Boolean);
  assert.equal(parts.join(""), word);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(textWidthEm(p) * o.size <= o.width, p);
});

test("a name keeps its size unless one word is wider than the column", () => {
  const o = { width: 120, size: 16.5, bold: true };
  assert.equal(sizeToFit("Priya", o), 16.5);
  assert.equal(sizeToFit("Al-Mansoori", o), 16.5);
  // Breaks at the hyphen; "Krishnamurthy" alone is 121pt, inside the slack.
  assert.equal(sizeToFit("Subramaniam-Krishnamurthy", { ...o, slack: 7.5 }), 16.5);
  // "Balasubramanian" is not: it is set smaller, to the column itself.
  const long = sizeToFit("Balasubramanian", { ...o, slack: 7.5 });
  assert.ok(long < 16.5 && long > 13, String(long));
  assert.ok(textWidthEm("Balasubramanian", "sans", true) * long <= 120.01);
  // Never below the floor.
  assert.equal(sizeToFit("W".repeat(40), o), 16.5 * 0.7);
});

test("the preview cuts a name mid-word only where the PDF does", () => {
  // Executive's band in px. "Krishnamurthy" is about 1px over 160: inside the
  // slack, so it is printed whole (break-word cut it "Krishnamurth" / "y").
  const o = { width: 160, size: 22, bold: true, slack: 10 };
  assert.deepEqual(fitNameCss("Rajesh Venkataraman Subramaniam-Krishnamurthy", o), {
    fontSize: "22px",
    overflowWrap: "normal",
  });
  assert.deepEqual(fitNameCss("Priya Nair", o), { fontSize: "22px", overflowWrap: "normal" });
  // Set smaller to the column: fits, so still no cut.
  const smaller = fitNameCss("Balasubramanian", o);
  assert.equal(smaller.overflowWrap, "normal");
  assert.ok(parseFloat(smaller.fontSize) < 22);
  // Still too wide at the floor size: cut, as breakToFit cuts it in the PDF.
  assert.deepEqual(fitNameCss("W".repeat(40), o), { fontSize: `${22 * 0.7}px`, overflowWrap: "break-word" });
});
