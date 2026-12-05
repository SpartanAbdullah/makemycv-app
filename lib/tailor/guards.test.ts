/**
 * Tests for the tailoring guards (lib/tailor/guards.ts). Each guard has a
 * case it must stop and a case it must let through.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import {
  checkRewrite,
  credentialTermsIn,
  guardsFailed,
  inventedNumbers,
  lostNumbers,
  numberTokens,
  unbackedCredentials,
} from "./guards";
import { isCredentialTerm } from "../data/domainSkills";

describe("numbers", () => {
  test("a figure the source does not have is found", () => {
    assert.deepEqual(inventedNumbers("Cut month-end close by 3 days.", "Cut the month-end close."), ["3"]);
    assert.deepEqual(inventedNumbers("Managed a team of twelve.", "Managed a team."), ["12"]);
    assert.deepEqual(inventedNumbers("Doubled sales in the region.", "Grew sales in the region."), ["x2"]);
    assert.deepEqual(inventedNumbers("Served hundreds of guests.", "Served guests."), ["hundred"]);
  });

  test("a figure the source has may be kept, in any spelling", () => {
    assert.deepEqual(inventedNumbers("Reconciled 1200 invoices a month.", "Reconciled 1,200 invoices monthly."), []);
    assert.deepEqual(inventedNumbers("Led five engineers.", "Led 5 engineers."), []);
    assert.deepEqual(inventedNumbers("Raised collections by 15 per cent.", "Raised collections by 15%."), []);
    assert.deepEqual(inventedNumbers("Saved AED 2.5 million.", "Saved AED 2.50 million."), []);
  });

  test("a head count does not come back as a percentage", () => {
    assert.deepEqual(inventedNumbers("Improved output by 40%.", "Supervised 40 staff."), ["40%"]);
  });

  test("a placeholder is not a figure, and digits inside a name are not either", () => {
    assert.deepEqual(numberTokens("Managed {{number}} accounts."), []);
    assert.deepEqual(numberTokens("Sold B2B software and M365 licences."), []);
    assert.deepEqual(numberTokens("One of the team."), []);
  });

  test("a figure the original had and the rewrite lost is found", () => {
    assert.deepEqual(lostNumbers("Accountant with 6 years of experience.", "Accountant with experience."), ["6"]);
    assert.deepEqual(lostNumbers("Achieved 118% of the AED 4 million target.", "Beat the AED 4 million target."), ["118%"]);
    assert.deepEqual(lostNumbers("Led five engineers on 2 sites.", "Led 5 engineers across two sites."), []);
  });

  test("years and standards are figures like any other", () => {
    assert.deepEqual(inventedNumbers("Audited to ISO 9001 since 2019.", "Audited the site."), ["9001", "2019"]);
  });
});

describe("credentials", () => {
  test("the patterns come from the bank's own credential list", () => {
    const found = credentialTermsIn("Holds a DHA licence, a PMP and NEBOSH IGC.");
    assert.ok(found.includes("dha"));
    assert.ok(found.includes("dha licence"));
    assert.ok(found.includes("pmp"));
    assert.ok(found.includes("nebosh"));
    for (const term of found) assert.ok(isCredentialTerm(term) || isCredentialTerm(term.replace("licenc", "licens")), term);
  });

  test("a credential the source does not name is found", () => {
    assert.deepEqual(unbackedCredentials("PMP project engineer on fit-out sites.", "Site engineer on fit-out sites."), ["pmp"]);
    assert.ok(unbackedCredentials("Nurse eligible for DHA registration.", "Nurse on a medical ward.").includes("dha"));
  });

  test("naming the regulator is not holding its licence", () => {
    const out = unbackedCredentials("DHA-licensed nurse on a medical ward.", "Prepared the ward for DHA inspection.");
    assert.deepEqual(out, ["licen…"]);
    const named = unbackedCredentials("Nurse with a DHA licence.", "Prepared the ward for DHA inspection.");
    assert.ok(named.includes("dha licence"));
  });

  test("a claim word the source never uses is found, with no credential named", () => {
    assert.deepEqual(unbackedCredentials("Certified accountant in a trading company.", "Accountant in a trading company."), ["certif…"]);
    assert.deepEqual(unbackedCredentials("Chartered accountant.", "Accountant."), ["chartered"]);
  });

  test("a credential the source has may be repeated, in either spelling of licence", () => {
    assert.deepEqual(unbackedCredentials("Registered nurse holding a DHA licence.", "Nurse. DHA License, 2022."), []);
    assert.deepEqual(unbackedCredentials("ACCA-qualified accountant.", "Accountant. Certifications: ACCA"), []);
  });

  test("a short alias is matched as a whole name only", () => {
    assert.deepEqual(credentialTermsIn("Resolved escalations from the PMO and the BLSD desk."), []);
  });
});

describe("checkRewrite", () => {
  const original = "Supervised 3 subcontractor crews on a G+12 tower.";
  const excerpt = `Site Engineer | ${original} | Skills: AutoCAD`;

  test("a clean re-wording passes every guard", () => {
    const finding = checkRewrite("Coordinated 3 subcontractor crews on a G+12 residential tower.", original, excerpt, excerpt);
    assert.deepEqual(guardsFailed(finding), []);
  });

  test("a product the excerpt does not name fails the product guard only", () => {
    const finding = checkRewrite("Planned 3 subcontractor crews on a G+12 tower in Primavera P6.", original, excerpt, excerpt);
    assert.deepEqual(guardsFailed(finding), ["products"]);
  });

  test("a product the excerpt names passes", () => {
    const finding = checkRewrite("Produced AutoCAD shop drawings for 3 subcontractor crews on a G+12 tower.", original, excerpt, excerpt);
    assert.deepEqual(guardsFailed(finding), []);
  });

  test("a rewrite that loses a figure fails the lost-figure guard only", () => {
    const finding = checkRewrite("Supervised subcontractor crews on a G+12 tower.", original, excerpt, excerpt);
    assert.deepEqual(guardsFailed(finding), ["lostNumbers"]);
    assert.deepEqual(finding.lostNumbers, ["3"]);
  });

  test("one rewrite can fail every guard", () => {
    const finding = checkRewrite("PMP-certified engineer who led 40 staff using Revit.", original, excerpt, excerpt);
    assert.deepEqual(guardsFailed(finding), ["numbers", "lostNumbers", "products", "credentials"]);
  });

  test("figures are read from the narrower source, products from the whole excerpt", () => {
    const finding = checkRewrite("Supervised 3 crews using AutoCAD.", "Supervised crews.", "Supervised crews.", excerpt);
    assert.deepEqual(guardsFailed(finding), ["numbers"]);
  });
});
