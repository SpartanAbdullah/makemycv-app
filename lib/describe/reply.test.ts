/**
 * Tests for the reply reader of "describe yourself in plain words"
 * (lib/describe/reply.ts): the three kinds of reply, and that a draft holds
 * nothing the person did not type, whatever the model wrote.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import { readDescribeReply, type DescribeReply } from "./reply";
import { DRAFT_LIMITS } from "./prompt";
import { hasUsableContent, mapParsedToCv } from "../importers/fieldMapper";

const SOURCE =
  "My name is Sana Khan, living in Sharjah. i am working in carefour dubai as cashier since march 2021, handling " +
  "cash and customers every day and closing the till. before that i was sales girl in lulu sharjah 2018 to 2020, " +
  "helped customers and arranged the shelves. B.Com from kerala university 2017. i know ms excel and tally. " +
  "speak fluent english, hindi and basic arabic. i have uae driving license. on husband visa, can join " +
  "immediately. i am from india.";

const message = (body: unknown, stop = "end_turn") => ({
  stop_reason: stop,
  content: [{ type: "text", text: typeof body === "string" ? body : JSON.stringify(body) }],
});

const HONEST = {
  name: "Sana Khan",
  location: "Sharjah",
  summary: "Cashier at Carrefour in Dubai, handling cash and customers.",
  experience: [
    {
      role: "Cashier", company: "Carrefour", location: "Dubai", startDate: "March 2021", endDate: "Present",
      isCurrent: true, bullets: ["Handle cash and customers every day.", "Close the till."],
    },
    {
      role: "Sales Girl", company: "Lulu", location: "Sharjah", startDate: "2018", endDate: "2020",
      isCurrent: false, bullets: ["Helped customers and arranged the shelves."],
    },
  ],
  education: [{ degree: "B.Com", field: null, school: "Kerala University", startDate: null, endDate: "2017" }],
  skills: ["MS Excel", "Tally", "Cash handling"],
  languages: [
    { name: "English", level: "fluent" },
    { name: "Hindi", level: null },
    { name: "Arabic", level: "elementary" },
  ],
  certifications: [],
  nationality: "Indian",
  visaStatus: "Husband visa",
  availability: "Immediately",
  drivingLicense: "UAE driving licence",
};

const draft = (reply: DescribeReply) => {
  assert.equal(reply.kind, "draft");
  return reply as Extract<DescribeReply, { kind: "draft" }>;
};

describe("the three kinds of reply", () => {
  test("a refusal is declined", () => {
    assert.deepEqual(readDescribeReply(message("", "refusal"), SOURCE), { kind: "declined" });
  });

  test("prose, a cut-off object or some other object is unusable", () => {
    for (const body of ["Here is your CV:", '{"experience": [{"role": "Cash', { answer: 42 }]) {
      assert.deepEqual(readDescribeReply(message(body), SOURCE), { kind: "unusable" });
    }
    assert.deepEqual(readDescribeReply(null, SOURCE), { kind: "unusable" });
  });

  test("a fenced object is still read", () => {
    assert.equal(readDescribeReply(message("```json\n" + JSON.stringify(HONEST) + "\n```"), SOURCE).kind, "draft");
  });

  test("empty lists are an honest nothing-to-draft", () => {
    const empty = { ...HONEST, experience: [], education: [], skills: [] };
    assert.deepEqual(readDescribeReply(message(empty), SOURCE), { kind: "declined" });
  });

  test("a draft whose every piece was invented is declined, not shown empty", () => {
    const invented = {
      experience: [{ role: "Finance Director", company: "Emirates NBD", bullets: ["Led a team of 40 analysts."] }],
      education: [{ degree: "MBA", school: "Harvard" }],
      skills: ["SAP", "IFRS"],
    };
    assert.deepEqual(readDescribeReply(message(invented), SOURCE), { kind: "declined" });
  });
});

describe("an honest draft goes through whole", () => {
  const { parsed, dropped } = draft(readDescribeReply(message(HONEST), SOURCE));

  test("nothing is dropped", () => {
    assert.equal(dropped.total, 0);
    assert.deepEqual(parsed.viaDescription, { dropped: 0 });
  });

  test("the person, their jobs, course, skills and languages", () => {
    assert.deepEqual(parsed.contact, { name: "Sana Khan", location: "Sharjah" });
    assert.equal(parsed.summary, HONEST.summary);
    assert.deepEqual(parsed.experience, [
      {
        role: "Cashier", company: "Carrefour", location: "Dubai", startDate: "March 2021", endDate: "",
        isCurrent: true, bullets: ["Handle cash and customers every day.", "Close the till."],
      },
      {
        role: "Sales Girl", company: "Lulu", location: "Sharjah", startDate: "2018", endDate: "2020",
        isCurrent: false, bullets: ["Helped customers and arranged the shelves."],
      },
    ]);
    assert.deepEqual(parsed.education, [
      { degree: "B.Com", school: "Kerala University", field: "", startDate: "", endDate: "2017" },
    ]);
    assert.deepEqual(parsed.skills, ["MS Excel", "Tally", "Cash handling"]);
    assert.deepEqual(parsed.languages, ["English", "Hindi", "Arabic"]);
    assert.deepEqual(parsed.languageDetails, [
      { name: "English", level: "fluent" },
      { name: "Hindi" },
      { name: "Arabic", level: "elementary" },
    ]);
    assert.deepEqual(parsed.uae, {
      nationality: "Indian", visaStatus: "Husband visa", availability: "Immediately",
      drivingLicense: "UAE driving licence",
    });
  });

  test("it never carries an email address, a phone number, a link or a date of birth", () => {
    assert.deepEqual(Object.keys(parsed.contact ?? {}).sort(), ["location", "name"]);
    assert.equal(parsed.uae?.dateOfBirth, undefined);
  });

  test("the import review can use it as it is", () => {
    const cv = mapParsedToCv(parsed);
    assert.equal(hasUsableContent(cv), true);
    assert.equal(cv.personal?.firstName, "Sana");
    assert.equal(cv.personal?.headline, "Cashier");
    assert.equal(cv.experience?.length, 2);
  });
});

describe("what the model adds is dropped, never repaired", () => {
  const read = (change: Record<string, unknown>) => draft(readDescribeReply(message({ ...HONEST, ...change }), SOURCE));
  const job = (change: Record<string, unknown>) => read({ experience: [{ ...HONEST.experience[0], ...change }] });

  test("an improved job title or a longer employer name leaves the field empty", () => {
    const { parsed, dropped } = job({ role: "Senior Cashier", company: "Carrefour Hypermarket LLC" });
    assert.equal(dropped.entries, 1, "with neither, the job itself is not shown");
    assert.equal(parsed.experience, undefined);

    const kept = job({ role: "Cashier", company: "Carrefour Hypermarket" });
    assert.equal(kept.parsed.experience?.[0].company, "");
    assert.equal(kept.parsed.experience?.[0].role, "Cashier");
    assert.equal(kept.dropped.names, 1);
  });

  test("a month the person did not type is never added to a date (2026-12-20)", () => {
    // The checker's old prompt turned a bare year into a January. Here the
    // model sorts and the code keeps only dates made of the person's own
    // words, so an added month empties the date instead of printing it.
    for (const invented of ["January 2021", "Jan 2021", "2021-01", "01/2021"]) {
      const { parsed } = job({ startDate: invented, endDate: "Present", isCurrent: true });
      assert.equal(parsed.experience?.[0].startDate, "", invented);
    }
    const years = draft(readDescribeReply(message(HONEST), SOURCE)).parsed;
    assert.equal(years.experience?.[1].startDate, "2018");
    assert.equal(years.experience?.[1].endDate, "2020");
    assert.equal(years.education?.[0].endDate, "2017");
  });

  test("a date that was worked out is left empty", () => {
    const { parsed } = job({ startDate: "March 2021", endDate: "December 2024", isCurrent: false });
    assert.equal(parsed.experience?.[0].startDate, "March 2021");
    assert.equal(parsed.experience?.[0].endDate, "");
  });

  test("bullets: a figure, a tool, a claim, an unknown name and unmentioned duties all go", () => {
    const { parsed, dropped } = job({
      bullets: [
        "Handle cash and customers every day.",
        "Handle cash for 300 customers every day.",
        "Handle cash and customers using SAP.",
        "Manage cash and customers every day.",
        "Handle cash and customers at Mall of the Emirates.",
        "Process refunds and resolve complaints.",
        "Handle cash for {{number}} customers and {{number}} tills.",
      ],
    });
    assert.deepEqual(parsed.experience?.[0].bullets, ["Handle cash and customers every day."]);
    assert.deepEqual(
      { ...dropped.prose },
      { tooLong: 0, numbers: 1, products: 1, credentials: 0, strongerClaim: 1, names: 1, ungrounded: 1, placeholders: 1 },
    );
    assert.equal(dropped.total, 6);
    assert.deepEqual(parsed.viaDescription, { dropped: 6 });
  });

  test("a job with no surviving bullet keeps its card and gets an empty line to type in", () => {
    const { parsed } = job({ bullets: ["Process refunds and resolve complaints."] });
    assert.equal("bullets" in (parsed.experience?.[0] ?? {}), false);
    assert.deepEqual(mapParsedToCv(parsed).experience?.[0].bullets, [""]);
  });

  test("one blank per bullet is allowed, written the one way the builder knows", () => {
    const { parsed } = job({ bullets: ["Handle cash for [X] customers every day."] });
    assert.deepEqual(parsed.experience?.[0].bullets, ["Handle cash for {{number}} customers every day."]);
  });

  test("the summary takes no blank, no praise and no figure", () => {
    assert.equal(read({ summary: "Cashier with {{number}} years at Carrefour." }).parsed.summary, undefined);
    assert.equal(read({ summary: "Cashier with 4 years at Carrefour in Dubai." }).parsed.summary, undefined);
    assert.equal(read({ summary: "Proven cashier with strong cash handling at Carrefour." }).parsed.summary, undefined);
  });

  test("skills they did not name, and duplicates", () => {
    const { parsed } = read({ skills: ["Tally", "tally", "Customer Service", "SAP", "MS Excel", "Point of Sale"] });
    assert.deepEqual(parsed.skills, ["Tally", "MS Excel"]);
  });

  test("a language they do not mention goes; the level kept is the one they wrote, or none", () => {
    const { parsed } = read({
      languages: [
        { name: "English", level: "native" },
        { name: "Malayalam", level: "native" },
        { name: "Hindi", level: "fluent" },
        { name: "Arabic", level: "basic" },
      ],
    });
    assert.deepEqual(parsed.languageDetails, [
      // They wrote "fluent english": the model's "native" is not taken.
      { name: "English", level: "fluent" },
      { name: "Hindi" },
      { name: "Arabic", level: "elementary" },
    ]);
  });

  test("a level is never added to a language the model gave without one", () => {
    const { parsed } = read({ languages: [{ name: "English", level: null }, "Arabic"] });
    assert.deepEqual(parsed.languageDetails, [{ name: "English" }, { name: "Arabic" }]);
  });

  test("a certificate, a degree or a school they did not write", () => {
    const { parsed } = read({
      certifications: [{ name: "NEBOSH IGC", issuer: "NEBOSH", date: "2020" }],
      education: [
        { degree: "Bachelor of Commerce", school: "Kerala University", endDate: "2017" },
        { degree: "MBA", school: "Amity" },
      ],
    });
    assert.equal(parsed.certifications, undefined);
    assert.deepEqual(parsed.education, [
      { degree: "", school: "Kerala University", field: "", startDate: "", endDate: "2017" },
    ]);
  });

  test("a job is current only when the person says they still work", () => {
    const past = "worked in lulu sharjah as sales girl 2018 to 2020, helped customers and arranged the shelves there";
    const reply = readDescribeReply(
      message({ experience: [{ role: "Sales Girl", company: "Lulu", endDate: "Present", isCurrent: true }], education: [], skills: [] }),
      past,
    );
    assert.equal(draft(reply).parsed.experience?.[0].isCurrent, false);
  });

  test("with two jobs, the past one is not current because the other is", () => {
    // SOURCE says "i am working in carefour ... before that i was sales girl in lulu".
    const swapped = {
      ...HONEST,
      experience: [
        { ...HONEST.experience[0], endDate: "2024", isCurrent: false },
        { ...HONEST.experience[1], endDate: "Present", isCurrent: true },
      ],
    };
    const jobs = draft(readDescribeReply(message(swapped), SOURCE)).parsed.experience ?? [];
    assert.equal(jobs[1].company, "Lulu");
    assert.equal(jobs[1].isCurrent, false);
    assert.equal(jobs[1].endDate, "");
    assert.equal(jobs[0].isCurrent, false);

    const honest = draft(readDescribeReply(message(HONEST), SOURCE)).parsed.experience ?? [];
    assert.deepEqual(honest.map((j) => j.isCurrent), [true, false]);
    assert.equal(honest[0].endDate, "");
    assert.equal(honest[1].endDate, "2020");
  });

  test("a driving licence, a visa or a nationality they did not mention", () => {
    const plain = "worked in lulu sharjah as sales girl 2018 to 2020, helped customers and arranged the shelves there";
    const reply = draft(
      readDescribeReply(
        message({
          experience: [{ role: "Sales Girl", company: "Lulu" }], education: [], skills: [],
          nationality: "Indian", visaStatus: "Visit visa", availability: "Immediately", drivingLicense: "UAE licence",
        }),
        plain,
      ),
    );
    assert.equal(reply.parsed.uae, undefined);
  });

  test("where the school was is not the person's nationality", () => {
    const typed =
      "working as delivery driver for sample foods dubai since january 2022, delivering orders on bike. " +
      "12th pass from india. own visa.";
    const reply = draft(
      readDescribeReply(
        message({
          experience: [{ role: "Delivery driver", company: "Sample Foods", isCurrent: true, bullets: [] }],
          education: [{ degree: "12th pass" }], skills: [],
          nationality: "India", visaStatus: "Own visa",
        }),
        typed,
      ),
    );
    assert.deepEqual(reply.parsed.uae, { visaStatus: "Own visa" });
    assert.equal(reply.dropped.total, 1);
  });

  test("the driving licence is listed once, in its own field", () => {
    const { parsed } = read({
      certifications: [{ name: "UAE driving license", issuer: null, date: null }],
    });
    assert.equal(parsed.uae?.drivingLicense, "UAE driving licence");
    assert.equal(parsed.certifications, undefined);
  });

  test("an employer is not taken for the person's name, and a name they did not type is not theirs", () => {
    assert.equal(read({ name: "Carrefour" }).parsed.contact?.name, undefined);
    assert.equal(read({ name: "Ahmed Ali" }).parsed.contact?.name, undefined);
  });

  test("lists are cut to the limits", () => {
    const many = Array.from({ length: 30 }, () => HONEST.experience[1]);
    const bullets = Array.from({ length: 12 }, (_, i) => `Helped customers and arranged the shelves${".".repeat(i + 1)}`);
    const { parsed } = read({ experience: [{ ...HONEST.experience[1], bullets }, ...many] });
    assert.equal(parsed.experience?.length, DRAFT_LIMITS.roles);
    assert.equal(parsed.experience?.[0].bullets?.length, DRAFT_LIMITS.bullets);
  });

  test("what a full list cuts off is counted, apart from what the checks removed", () => {
    const many = Array.from({ length: DRAFT_LIMITS.roles + 2 }, () => HONEST.experience[1]);
    const bullets = Array.from(
      { length: DRAFT_LIMITS.bullets + 3 },
      (_, i) => `Helped customers and arranged the shelves${".".repeat(i + 1)}`,
    );
    const reply = read({ experience: [{ ...HONEST.experience[1], bullets }, ...many] });
    // Three jobs past the limit (one more than `many` adds) and three bullets.
    assert.equal(reply.dropped.cut, 3 + 3);
    assert.equal(reply.dropped.total, 0, "nothing was wrong with them");
    assert.deepEqual(reply.parsed.viaDescription, { dropped: 0, cut: 6 });
    // With nothing cut the field is not there at all.
    assert.deepEqual(read({}).parsed.viaDescription, { dropped: 0 });
  });

  test("a course the person did not finish is left out and counted, not printed as a degree", () => {
    const typed =
      "I work as a waiter at Blue Lane Cafe in Ajman. I finished high school in 2014. " +
      "After that I joined diploma in hotel management but did not complete it.";
    const body = {
      experience: [{ role: "Waiter", company: "Blue Lane Cafe", location: "Ajman", isCurrent: false, bullets: [] }],
      education: [
        { degree: "Diploma in hotel management", field: "", school: "", startDate: "", endDate: "" },
        { degree: "High school", field: "", school: "", startDate: "", endDate: "2014" },
      ],
    };
    const reply = draft(readDescribeReply(message(body), typed));
    assert.deepEqual(reply.parsed.education?.map((e) => e.degree), ["High school"]);
    assert.equal(reply.dropped.entries, 1);
    assert.equal(reply.dropped.total, 1);
    // Said in the person's own words, it stays.
    const said = { ...body, education: [{ ...body.education[0], degree: "Diploma in hotel management not complete" }] };
    assert.deepEqual(
      draft(readDescribeReply(message(said), typed)).parsed.education?.map((e) => e.degree),
      ["Diploma in hotel management not complete"],
    );
  });

  test("values of the wrong type are ignored, not thrown on", () => {
    const { parsed } = read({
      name: 7, summary: ["x"], skills: "Tally", languages: ["Hindi", 4, null],
      experience: [null, "x", { role: ["Cashier"], company: "Carrefour", bullets: "Handle cash" }],
      certifications: {}, nationality: {}, drivingLicense: 1,
    });
    assert.deepEqual(parsed.experience, [
      { role: "", company: "Carrefour", location: "", startDate: "", endDate: "", isCurrent: false },
    ]);
    assert.deepEqual(parsed.languages, ["Hindi"]);
    assert.equal(parsed.skills, undefined);
  });
});
