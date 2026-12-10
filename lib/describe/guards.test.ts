/**
 * Tests for the checks behind "describe yourself in plain words"
 * (lib/describe/guards.ts): a name is made of the person's own words, and a
 * sentence adds nothing they did not say.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import {
  isOwnName,
  isOwnWord,
  currentRoles,
  mentionsCurrentJob,
  mentionsDrivingLicence,
  proseProblem,
  readSource,
  statesLevel,
  statesNationality,
  unfinishedStudies,
} from "./guards";

const source = readSource(
  "i am working in carefour dubai as cashier since march 2021, handling cash and customers every day and " +
    "closing the till. before that i was sales boy in lulu sharjah 2018 to 2020, helped customers and arranged " +
    "the shelves. B.Com from kerala university 2017. i know ms excel and tally. speak fluent english, hindi and " +
    "basic arabic. i have uae driving license. on husband visa, can join immediately. i am from india.",
);

describe("names are the person's own words", () => {
  test("spelling and capitals may be fixed", () => {
    for (const name of ["Carrefour", "Cashier", "Sales Boy", "Lulu", "Kerala University", "MS Excel", "Tally", "Dubai"]) {
      assert.equal(isOwnName(name, source), true, name);
    }
  });

  test("a word they did not type may not ride along", () => {
    for (const name of [
      "Carrefour UAE Group", "Lulu Hypermarket", "Sales Associate", "Senior Cashier", "Bachelor of Commerce",
      "Customer Service", "SAP", "University of Calicut", "Abu Dhabi",
    ]) {
      assert.equal(isOwnName(name, source), false, name);
    }
  });

  test("an abbreviation is the same with or without its dots", () => {
    assert.equal(isOwnName("BCom", source), true);
    assert.equal(isOwnName("B.Com", source), true);
    assert.equal(isOwnName("MBA", source), false);
  });

  test("dates: the same figures, months in either form, never a different year", () => {
    assert.equal(isOwnName("March 2021", source), true);
    assert.equal(isOwnName("Mar 2021", source), true);
    assert.equal(isOwnName("2018", source), true);
    assert.equal(isOwnName("2019", source), false);
    assert.equal(isOwnName("April 2021", source), false);
    assert.equal(isOwnName("03/2021", source), false, "a month they wrote as a word is not a number");
  });

  test("another form of their word is theirs; a near miss on a short word or a figure is not", () => {
    assert.equal(isOwnWord("handled", source), true);
    assert.equal(isOwnWord("customer", source), true);
    assert.equal(isOwnWord("Indian", source), true);
    assert.equal(isOwnWord("immediate", source), true);
    assert.equal(isOwnWord("cashiers", source), true);
    assert.equal(isOwnWord("tills", source), true);
    assert.equal(isOwnWord("sale", source), true);
    assert.equal(isOwnWord("tall", source), false);
    assert.equal(isOwnWord("2022", source), false);
  });

  test("a shorter or longer form of their word, and an irregular past", () => {
    const s = readSource("did internship in marketing, was giving medications and taking orders, studied civil engineer course");
    assert.equal(isOwnName("Intern", s), true);
    assert.equal(isOwnName("Civil Engineering", s), true);
    assert.equal(isOwnWord("gave", s), true);
    assert.equal(isOwnWord("took", s), true);
    assert.equal(isOwnWord("sold", s), false);
    assert.equal(proseProblem("Gave medications.", s, 200), null);
    assert.equal(proseProblem("Carried out marketing work.", s, 200), null);
    assert.equal(proseProblem("Carried out audits.", s, 200), "ungrounded");
  });

  test("an empty name, or one of joining words only, is not a name", () => {
    assert.equal(isOwnName("", source), false);
    assert.equal(isOwnName("of the", source), false);
  });
});

describe("sentences add nothing", () => {
  const ok = (text: string) => assert.equal(proseProblem(text, source, 200), null, text);
  const bad = (text: string, why: string) => assert.equal(proseProblem(text, source, 200), why, text);

  test("their own work in correct English passes", () => {
    ok("Handled cash and customers every day.");
    ok("Closed the till.");
    ok("Helped customers and arranged the shelves.");
    ok("Handle cash and serve customers every day at Carrefour, Dubai.");
    ok("Handled cash for {{number}} customers every day.");
  });

  test("a figure they did not give", () => {
    bad("Handled cash for 200 customers every day.", "numbers");
    bad("Handled cash and customers for three years.", "numbers");
  });

  test("a tool they did not name", () => {
    bad("Handled cash and customers using SAP.", "products");
  });

  test("a licence or certificate they did not mention", () => {
    bad("Certified cashier handling cash and customers.", "credentials");
  });

  test("a word that puts them in charge, or claims a result or a level", () => {
    bad("Managed cash and customers every day.", "strongerClaim");
    bad("Improved the closing of the till.", "strongerClaim");
    bad("Senior cashier handling cash and customers.", "strongerClaim");
  });

  test("a capitalised name they did not type, wherever it stands", () => {
    bad("Handled cash and customers at Carrefour Mirdif.", "names");
    bad("Handled cash and customers on the POS till.", "names");
  });

  test("duties they never mentioned", () => {
    bad("Processed refunds and resolved complaints.", "ungrounded");
    bad("Maintained stock records and prepared reports.", "ungrounded");
  });

  test("too long for its place", () => {
    assert.equal(proseProblem("Handled cash and customers every day.", source, 10), "tooLong");
  });
});

describe("small facts", () => {
  test("a level is kept only when it stands beside that language", () => {
    assert.equal(statesLevel("English", "fluent", source), true);
    assert.equal(statesLevel("Arabic", "elementary", source), true);
    assert.equal(statesLevel("Hindi", "native", source), false);
    assert.equal(statesLevel("French", "fluent", source), false);
  });

  test("a pair joined by 'and' shares its level; a comma list does not", () => {
    const pair = readSource("English and Hindi fluent, Arabic basic. Also fluent in Urdu and Punjabi.");
    assert.equal(statesLevel("English", "fluent", pair), true);
    assert.equal(statesLevel("Hindi", "fluent", pair), true);
    assert.equal(statesLevel("Arabic", "elementary", pair), true);
    assert.equal(statesLevel("Arabic", "fluent", pair), false);
    assert.equal(statesLevel("Urdu", "fluent", pair), true);
    assert.equal(statesLevel("Punjabi", "fluent", pair), true);
    const commas = readSource("native Hindi, English, Tamil and basic Arabic");
    assert.equal(statesLevel("English", "native", commas), false);
    assert.equal(statesLevel("Tamil", "elementary", commas), false);
  });

  test("a current job needs the person to say so", () => {
    assert.equal(mentionsCurrentJob(source), true);
    assert.equal(mentionsCurrentJob(readSource("worked in lulu 2018 to 2020 as sales boy")), false);
  });

  test("with two jobs, 'current' belongs to the one the person ties it to", () => {
    const apollo = { role: "Staff Nurse", company: "Apollo Hospital" };
    const aster = { role: "Staff Nurse", company: "Aster Clinic" };
    for (const typed of [
      "I was a staff nurse at Apollo Hospital for 3 years, now a staff nurse at Aster Clinic in Dubai.",
      "i worked 3 years in apollo hospital as staff nurse then now i am working in aster clinic dubai since 2021",
      "Currently working at Aster Clinic as staff nurse and before I was 3 years in Apollo Hospital",
      "Staff nurse, Aster Clinic, 2021 till date. Staff nurse, Apollo Hospital, 2017 to 2020.",
    ]) {
      assert.deepEqual(currentRoles([apollo, aster], readSource(typed)), [false, true], typed);
      assert.deepEqual(currentRoles([aster, apollo], readSource(typed)), [true, false], typed);
    }
  });

  test("two jobs at one employer are told apart by the title", () => {
    const typed = "worked as cashier in lulu sharjah for 2 years, now working as supervisor in lulu";
    const roles = [
      { role: "Cashier", company: "Lulu" },
      { role: "Supervisor", company: "Lulu" },
    ];
    assert.deepEqual(currentRoles(roles, readSource(typed)), [false, true]);
  });

  test("a statement that names two jobs, or none, makes neither current", () => {
    const apollo = { role: "Nurse", company: "Apollo" };
    const aster = { role: "Nurse", company: "Aster" };
    const both = "since 2015 nurse at Apollo / Aster";
    assert.deepEqual(currentRoles([apollo, aster], readSource(both)), [false, false]);
    const none = "Nurse at Apollo 2015 to 2018. Nurse at Aster from 2019. I am still there.";
    assert.deepEqual(currentRoles([apollo, aster], readSource(none)), [false, false]);
    const past = "Nurse at Apollo 2015 to 2018. Nurse at Aster 2019 to 2022.";
    assert.deepEqual(currentRoles([apollo, aster], readSource(past)), [false, false]);
  });

  test("one job in the draft: saying so anywhere is enough", () => {
    const only = [{ role: "Delivery driver", company: "Sample Foods" }];
    assert.deepEqual(currentRoles(only, readSource("delivery driver for sample foods. i am still there.")), [true]);
    assert.deepEqual(currentRoles(only, readSource("delivery driver for sample foods 2019 to 2021")), [false]);
  });

  test("a driving licence needs the person to mention one", () => {
    assert.equal(mentionsDrivingLicence(source), true);
    assert.equal(mentionsDrivingLicence(readSource("i have a trade licence and i drive")), false);
    assert.equal(mentionsDrivingLicence(readSource("I have light vehicle license UAE")), true);
    assert.equal(mentionsDrivingLicence(readSource("heavy licence holder")), true);
    assert.equal(mentionsDrivingLicence(readSource("DOH license and BLS")), false);
  });

  test("a nationality needs the person to say it about themselves", () => {
    assert.equal(statesNationality("Indian", source), true); // "i am from india"
    assert.equal(statesNationality("Filipino", readSource("I am Filipino, staff nurse in Abu Dhabi")), true);
    assert.equal(statesNationality("Nepali", readSource("im nepali working as security guard")), true);
    assert.equal(statesNationality("Pakistani", readSource("driver, pakistani national, 5 years in dubai")), true);
    assert.equal(statesNationality("Indian", readSource("Nationality: Indian. Accountant.")), true);
    // A country that is in the text for another reason is not a nationality.
    assert.equal(statesNationality("India", readSource("delivery driver in dubai. 12th pass from india.")), false);
    assert.equal(statesNationality("Indian", readSource("cook in an indian restaurant in deira")), false);
    assert.equal(statesNationality("Saudi", readSource("worked on projects in dubai and saudi")), false);
  });

  test("the word 'national' elsewhere in the text is not the person's nationality", () => {
    for (const typed of [
      "accountant at Indian National Bank in Mumbai for 4 years",
      "teller at National Bank of Fujairah. studied in india.",
      "worked for emirates national oil company, before that 2 years in an indian school",
      "passport section clerk at the indian consulate",
    ]) {
      assert.equal(statesNationality("Indian", readSource(typed)), false, typed);
      assert.equal(statesNationality("India", readSource(typed)), false, typed);
    }
    for (const typed of [
      "Indian national with 6 years in sales",
      "indian national, accountant at National Bank of Fujairah",
      "my nationality is indian",
      "Nationality - Indian",
      "indian passport holder, on visit visa",
      "citizen of India, working in Dubai",
      "accountant, 6 years. indian citizen.",
    ]) {
      assert.equal(statesNationality("Indian", readSource(typed)), true, typed);
    }
  });
});

describe("a course the person did not finish is not a degree", () => {
  const bcom = { degree: "BCom", field: "", school: "Kerala University" };
  const diploma = { degree: "Diploma in hotel management", field: "", school: "" };
  const school = { degree: "High school", field: "", school: "" };

  test("the words that say so, in the sentence that names the course", () => {
    for (const typed of [
      "I started BCom in Kerala University but did not finish it.",
      "bcom from kerala university, didnt complete",
      "I joined BCom at Kerala University and dropped out after second year",
      "BCom, Kerala University (incomplete)",
      "i could not complete my bcom because of family problems",
      "BCom from Kerala University, left after first year.",
      "I failed BCom final year",
    ]) {
      assert.deepEqual(unfinishedStudies([bcom], readSource(typed)), [true], typed);
    }
  });

  test("a finished course is left alone, also beside words about something else", () => {
    for (const typed of [
      "BCom from Kerala University 2017.",
      "I completed BCom from Kerala University in 2017.",
      "I finished BCom in 2017. I did not complete my probation at the first job.",
      "Passed BCom from Kerala University with first class",
      "BCom, Kerala University. Dropped parcels for Aramex for two years.",
    ]) {
      assert.deepEqual(unfinishedStudies([bcom], readSource(typed)), [false], typed);
    }
  });

  test("with two courses, only the one the words are tied to", () => {
    for (const typed of [
      "I finished high school in 2014, then joined diploma in hotel management but did not complete it.",
      "High school 2014. Diploma in hotel management, dropped out.",
      "did not finish the diploma in hotel management, before that high school in 2014",
    ]) {
      assert.deepEqual(unfinishedStudies([school, diploma], readSource(typed)), [false, true], typed);
      assert.deepEqual(unfinishedStudies([diploma, school], readSource(typed)), [true, false], typed);
    }
  });

  test("a degree that says so itself prints what the person said", () => {
    const fail = { degree: "12th fail", field: "", school: "" };
    assert.deepEqual(unfinishedStudies([fail], readSource("12th fail from india, hindi and english")), [false]);
    const open = { degree: "BCom not completed", field: "", school: "" };
    assert.deepEqual(unfinishedStudies([open], readSource("BCom not completed, Kerala University")), [false]);
  });
});
