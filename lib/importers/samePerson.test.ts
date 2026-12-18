import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { comparePerson, nameWords } from "./samePerson";

// Every person here is made up.
const testa = {
  firstName: "Testa",
  lastName: "Madeup",
  email: "testa.madeup@example.com",
  phone: "+971 50 000 0000",
  linkedin: "linkedin.com/in/testa-madeup-example",
};
const other = {
  firstName: "Other",
  lastName: "Person",
  email: "other.person@example.com",
  phone: "+971 55 111 1111",
};

const verdict = (a: object, b: object) => comparePerson(a, b).verdict;

describe("comparePerson: same person keeps today's default", () => {
  it("the same name and email", () => {
    assert.equal(verdict(testa, { ...testa }), "same");
  });
  it("the same name with a new email and phone (people change them)", () => {
    assert.equal(verdict(testa, { ...testa, email: "t.madeup@example.org", phone: "+971 52 222 2222" }), "same");
  });
  it("a first name typed, then the full CV imported", () => {
    assert.equal(verdict({ firstName: "Testa" }, testa), "same");
  });
  it("a middle name or initial on one side", () => {
    assert.equal(verdict(testa, { firstName: "Testa Q.", lastName: "Madeup" }), "same");
    assert.equal(verdict(testa, { firstName: "Testa", lastName: "Sample Madeup" }), "same");
  });
  it("case, accents and a title do not matter", () => {
    assert.equal(verdict({ firstName: "José", lastName: "Peña" }, { firstName: "MR JOSE", lastName: "PENA" }), "same");
  });
  it("spelling variants of one name", () => {
    assert.equal(verdict({ firstName: "Mohammed", lastName: "Sampleson" }, { firstName: "Muhammad", lastName: "Sampleson" }), "same");
    assert.equal(verdict({ firstName: "Abdullah", lastName: "Sampleson" }, { firstName: "Abdallah", lastName: "Sampleson" }), "same");
  });
  it("no name on the saved CV, but the same email", () => {
    assert.equal(verdict({ email: "Testa.Madeup@Example.com " }, testa), "same");
  });
  it("one phone number written three ways", () => {
    assert.equal(verdict({ phone: "050 000 0000" }, { phone: "+971 50 000 0000" }), "same");
    assert.equal(verdict({ phone: "00971500000000" }, { phone: "+971-50-000-0000" }), "same");
  });
  it("a shared first name settled by a shared contact detail", () => {
    assert.equal(
      verdict({ firstName: "Mohammed", lastName: "Ali", email: "m@example.com" }, { firstName: "Mohammed", lastName: "Khan", email: "m@example.com" }),
      "same",
    );
  });
  it("an Arabic name on both sides", () => {
    assert.equal(verdict({ firstName: "ليلى", lastName: "حداد" }, { firstName: "ليلى", lastName: "حداد" }), "same");
  });
});

describe("comparePerson: clearly a different person", () => {
  it("a different name and a different email", () => {
    assert.equal(verdict(testa, other), "different");
  });
  it("a different name and a different phone, no emails", () => {
    assert.equal(
      verdict({ firstName: "Testa", lastName: "Madeup", phone: "0500000000" }, { firstName: "Other", lastName: "Person", phone: "0551111111" }),
      "different",
    );
  });
  it("reports both names for the sentence on screen", () => {
    const c = comparePerson(testa, other);
    assert.equal(c.savedName, "Testa Madeup");
    assert.equal(c.importedName, "Other Person");
  });
});

describe("comparePerson: unsure asks, it never guesses 'different'", () => {
  it("a different name with nothing else to compare (the file's name may be misread)", () => {
    assert.equal(verdict({ firstName: "Testa", lastName: "Madeup" }, { firstName: "Other", lastName: "Person" }), "unsure");
    assert.equal(verdict(testa, { firstName: "Customer Service", lastName: "Officer" }), "unsure");
  });
  it("a different name but the same email (a typing centre's address, or a misread name)", () => {
    assert.equal(verdict(testa, { ...other, email: testa.email }), "unsure");
  });
  it("a shared first name and nothing that settles it", () => {
    assert.equal(verdict({ firstName: "Mohammed", lastName: "Ali" }, { firstName: "Mohammed", lastName: "Khan" }), "unsure");
    assert.equal(
      verdict({ firstName: "Mohammed", lastName: "Ali", email: "a@example.com" }, { firstName: "Mohammed", lastName: "Khan", email: "k@example.com" }),
      "unsure",
    );
  });
  it("only an email saved, and the file has another email", () => {
    assert.equal(verdict({ email: "only.email@example.com" }, testa), "unsure");
  });
  it("nothing on the saved CV says whose it is", () => {
    assert.equal(verdict({}, testa), "unsure");
  });
  it("the file has no name or contact details (a draft from a description)", () => {
    assert.equal(verdict(testa, {}), "unsure");
  });
  it("short names are not folded: Ali is not Ola", () => {
    assert.notEqual(verdict({ firstName: "Ali" }, { firstName: "Ola" }), "same");
  });
});

describe("nameWords", () => {
  it("drops titles and single letters", () => {
    assert.deepEqual(nameWords("Dr. Testa Q.", "Madeup"), nameWords("Testa", "Madeup"));
  });
});

describe("the import review uses the verdict and deletes nothing before the button", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "components/import/MappingReview.tsx"), "utf8");
  it("reads comparePerson once, from the saved CV and the file as mapped", () => {
    assert.match(src, /comparePerson\(/);
  });
  it("starts with no option chosen when unsure, and the button waits for one", () => {
    assert.match(src, /person\.verdict === "unsure"\s*\?\s*null/);
    assert.match(src, /disabled=\{sectionCount === 0 \|\| mode === null\}/);
  });
  it("both options are always drawn when there is a saved CV", () => {
    assert.match(src, /value="merge"/);
    assert.match(src, /value="replace"/);
  });
  it("the review itself never writes to the store or to storage", () => {
    assert.doesNotMatch(src, /localStorage|\.setData\(|\.reset\(|importJson\(|updateSection\(/);
  });
  it("the verdict is not sent to analytics", () => {
    assert.doesNotMatch(src, /track\(|dataLayer/);
  });
});
