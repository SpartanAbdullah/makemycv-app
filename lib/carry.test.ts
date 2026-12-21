/**
 * What a page on www may hand to the builder (6B). See carry.ts.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  CARRY_MESSAGE,
  CARRY_NOTICE,
  CARRY_PARAM,
  CARRY_ROLES,
  CARRY_SITE_ORIGINS,
  applyCarry,
  applyLetter,
  carryToast,
  readCarry,
  readLetterMessage,
  splitName,
} from "./carry";
import { AVAILABILITY_OPTIONS } from "./data/uaeOptions";
import { KEPT_QUERY_KEYS, cleanPageUrl } from "./pageLocation";
import type { CvData, CvExperience } from "./types/cv";

const role = (over: Partial<CvExperience> = {}): CvExperience => ({
  id: "r1", company: "", role: "", location: "", startDate: "", endDate: "", isCurrent: false, bullets: [""], ...over,
});
const cv = (personal: Partial<CvData["personal"]> = {}, experience: CvExperience[] = [role()]): CvData =>
  ({
    personal: { firstName: "", lastName: "", headline: "", email: "", phone: "", location: "", ...personal },
    experience,
  }) as unknown as CvData;

describe("a word in the address", () => {
  it("is read only when it is on a list", () => {
    assert.deepEqual(readCarry("notice_30"), { kind: "availability", value: "30 days notice" });
    assert.deepEqual(readCarry("role_nurse"), { kind: "headline", value: "Nurse" });
    assert.deepEqual(readCarry("city_dubai"), { kind: "location", value: "Dubai, UAE" });
    assert.deepEqual(readCarry("letter"), { kind: "letter" });
  });

  it("anything else is nothing: no free text ever comes in through the address", () => {
    for (const word of [
      "", null, undefined, "notice_45", "notice_", "role_", "role_ceo", "role_Nurse", "city_sharjah",
      "Sana Khan", "role_nurse<script>", "name=Sana", "__proto__", "role___proto__", "constructor", "role_constructor",
    ]) {
      assert.equal(readCarry(word), null, String(word));
    }
  });

  it("every notice period it can carry is one the UAE Essentials step offers", () => {
    for (const value of Object.values(CARRY_NOTICE)) {
      assert.ok((AVAILABILITY_OPTIONS as readonly string[]).includes(value), value);
    }
  });

  it("there are ten example roles, each a job title and nothing more", () => {
    assert.equal(Object.keys(CARRY_ROLES).length, 10);
    for (const [slug, title] of Object.entries(CARRY_ROLES)) {
      assert.match(slug, /^[a-z-]+$/);
      assert.match(title, /^[A-Z][A-Za-z ]+$/);
    }
  });
});

describe("analytics never sees it", () => {
  it("the word is not a kept query key, so the clean address drops it", () => {
    assert.ok(!(KEPT_QUERY_KEYS as readonly string[]).includes(CARRY_PARAM));
    const cleaned = cleanPageUrl("https://app.makemycv.ae/builder?carry=role_nurse&utm_source=x") ?? "";
    assert.ok(!cleaned.includes("carry"), cleaned);
    assert.ok(cleaned.includes("utm_source=x"), cleaned);
  });

  it("the intake fires no analytics event", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "components", "builder", "CarryIntake.tsx"), "utf8");
    assert.doesNotMatch(src, /\btrack\w*\(/);
    assert.doesNotMatch(src, /dataLayer/);
  });
});

describe("a value goes only into an empty field", () => {
  it("availability, headline and city are filled when empty", () => {
    assert.equal(applyCarry(cv(), { kind: "availability", value: "30 days notice" }).personal?.availability, "30 days notice");
    assert.equal(applyCarry(cv(), { kind: "headline", value: "Nurse" }).personal?.headline, "Nurse");
    assert.equal(applyCarry(cv(), { kind: "location", value: "Dubai, UAE" }).personal?.location, "Dubai, UAE");
  });

  it("a field that has something in it is never replaced", () => {
    for (const [personal, carry] of [
      [{ availability: "Immediate" }, { kind: "availability", value: "30 days notice" }],
      [{ headline: "Senior Accountant" }, { kind: "headline", value: "Nurse" }],
      [{ location: "Abu Dhabi, UAE" }, { kind: "location", value: "Dubai, UAE" }],
    ] as const) {
      const result = applyCarry(cv(personal), carry);
      assert.deepEqual(result, { added: [] });
    }
  });

  it("nothing else on the CV is touched", () => {
    const before = cv({ firstName: "Sana", email: "sana@example.test" });
    const result = applyCarry(before, { kind: "headline", value: "Nurse" });
    assert.deepEqual({ ...result.personal, headline: "" }, before.personal);
    assert.equal(result.experience, undefined);
  });
});

describe("the letter's details", () => {
  const message = (details: unknown, over: Record<string, unknown> = {}) => ({ type: CARRY_MESSAGE, v: 1, details, ...over });

  it("only the message this app asks for is read", () => {
    assert.deepEqual(readLetterMessage(message({ fullName: "Sana Khan", jobTitle: "Cashier", company: "Example Market" })), {
      fullName: "Sana Khan", jobTitle: "Cashier", company: "Example Market",
    });
    for (const bad of [
      null, "text", 7, {}, { type: "other", v: 1, details: { fullName: "Sana" } },
      message({ fullName: "Sana" }, { v: 2 }), message(null), message("Sana"), message({}), message({ fullName: 12, jobTitle: {}, company: [] }),
    ]) {
      assert.equal(readLetterMessage(bad), null, JSON.stringify(bad));
    }
  });

  it("each field is cut to 80 characters and filtered like the builder's own field", () => {
    const read = readLetterMessage(message({ fullName: `Sana <b>Khan</b> ${"x".repeat(200)}`, jobTitle: "Cashier 😀", company: "Example\u0000Market" }));
    assert.ok(read);
    assert.ok(read.fullName.length <= 80);
    assert.doesNotMatch(read.fullName, /[<>]/);
    assert.doesNotMatch(read.jobTitle, /😀/);
    assert.doesNotMatch(read.company, /\u0000/);
  });

  it("fields it was not asked for are not carried", () => {
    const read = readLetterMessage(message({ fullName: "Sana Khan", email: "sana@example.test", phone: "0500000000", passport: "X1" }));
    assert.deepEqual(Object.keys(read ?? {}).sort(), ["company", "fullName", "jobTitle"]);
  });

  it("a name is split into first and last", () => {
    assert.deepEqual(splitName("Sana Khan"), { firstName: "Sana", lastName: "Khan" });
    assert.deepEqual(splitName("  Sana  "), { firstName: "Sana", lastName: "" });
    assert.deepEqual(splitName("Mohammed Al Rashidi"), { firstName: "Mohammed", lastName: "Al Rashidi" });
  });

  it("go into an empty CV: the name, and the first role's title and company", () => {
    const result = applyLetter(cv(), { fullName: "Sana Khan", jobTitle: "Cashier", company: "Example Market" });
    assert.equal(result.personal?.firstName, "Sana");
    assert.equal(result.personal?.lastName, "Khan");
    assert.equal(result.experience?.[0].role, "Cashier");
    assert.equal(result.experience?.[0].company, "Example Market");
    assert.deepEqual(result.added, ["name", "job title", "company"]);
  });

  it("a CV with a name keeps it, and a first role with a title or company is left alone", () => {
    const named = applyLetter(cv({ firstName: "Amal" }), { fullName: "Sana Khan", jobTitle: "", company: "" });
    assert.deepEqual(named, { personal: undefined, experience: undefined, added: [] });
    const withRole = applyLetter(cv({}, [role({ company: "Blue Lane" })]), { fullName: "", jobTitle: "Cashier", company: "Example Market" });
    assert.deepEqual(withRole, { personal: undefined, experience: undefined, added: [] });
  });

  it("the other roles are not touched", () => {
    const second = role({ id: "r2", role: "Sales Assistant", company: "Blue Lane" });
    const result = applyLetter(cv({}, [role(), second]), { fullName: "", jobTitle: "Cashier", company: "" });
    assert.deepEqual(result.experience?.[1], second);
    assert.deepEqual(result.added, ["job title"]);
  });
});

describe("where a message is accepted from", () => {
  it("only pages of www, by full origin", () => {
    assert.deepEqual([...CARRY_SITE_ORIGINS], ["https://www.makemycv.ae", "https://makemycv.ae"]);
  });

  it("the intake checks the origin and the opening tab, and never posts to '*'", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "components", "builder", "CarryIntake.tsx"), "utf8");
    assert.match(src, /CARRY_SITE_ORIGINS[^;]*includes\(event\.origin\)/);
    assert.match(src, /event\.source !== opener/);
    assert.doesNotMatch(src, /postMessage\([^)]*["']\*["']/);
    assert.doesNotMatch(src, /document\.cookie|localStorage|sessionStorage/);
  });
});

describe("what the toast says", () => {
  it("names the source and what was added", () => {
    assert.equal(carryToast("the notice calculator", ["availability (30 days notice)"]), "Added from the notice calculator: availability (30 days notice).");
    assert.equal(carryToast("your resignation letter", ["name", "job title", "company"]), "Added from your resignation letter: name, job title and company.");
  });
});
