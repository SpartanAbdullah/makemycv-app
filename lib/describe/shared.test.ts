/**
 * Tests for what "describe yourself in plain words" sends (lib/describe/
 * shared.ts): contact details never leave the browser, dates are not taken
 * for phone numbers, and the sentence above the button says what happens.
 */
import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import {
  DESCRIBE_DISCLOSURE,
  DESCRIBE_LIMITS,
  describeProblem,
  isMostlyLatin,
  parseDescribeRequest,
  stripContact,
} from "./shared";

const TEXT =
  "My name is Sana. I worked at Carrefour in Dubai as cashier from 2019 to 2022, handling cash and customers. " +
  "Before that sales girl in Lulu 2017 - 2019. BCom from Kerala University 2016. I speak Hindi, English and Malayalam.";

describe("stripContact", () => {
  test("email addresses, phone numbers and links are removed and handed back", () => {
    const { text, contact, removed } = stripContact(
      `${TEXT} Email sana.k@example.com, mobile +971 50 123 4567, linkedin.com/in/sana-k and www.sana.example.com.`,
    );
    assert.doesNotMatch(text, /@|example\.com|linkedin|123 4567|\+971/);
    assert.deepEqual(contact, {
      email: "sana.k@example.com",
      phone: "+971 50 123 4567",
      linkedin: "linkedin.com/in/sana-k",
      website: "www.sana.example.com",
    });
    assert.equal(removed, 4);
    assert.match(text, /Carrefour in Dubai as cashier from 2019 to 2022/);
  });

  test("every common way of writing a phone number", () => {
    for (const phone of [
      "0501234567", "050 123 4567", "050-123-4567", "+971501234567", "00971 50 123 4567",
      "+91 98765 43210", "9876543210", "(050) 123 4567", "+971 (0)50 123 4567",
    ]) {
      const { text, contact } = stripContact(`Call me on ${phone} any time, I worked as a driver.`);
      assert.doesNotMatch(text, /\d{4}/, phone);
      assert.ok(contact.phone, phone);
    }
  });

  test("dates, years and amounts are not phone numbers", () => {
    for (const kept of [
      "from 2018 - 2020 in Lulu",
      "2015 2018 at the hotel",
      "05 2019 - 08 2021",
      "3 years, 2 months",
      "salary 4500 AED and 30 days notice",
      "handled 120 customers a day in 2021",
      "from 01/03/2018 to 30/06/2020",
    ]) {
      const { text, removed } = stripContact(`I worked ${kept}.`);
      assert.equal(removed, 0, kept);
      assert.equal(text, `I worked ${kept}.`);
    }
  });

  test("only the first of each kind is kept for the contact fields; all are removed", () => {
    const { text, contact, removed } = stripContact("a@example.com b@example.com 0501234567 0559876543");
    assert.equal(contact.email, "a@example.com");
    assert.equal(contact.phone, "0501234567");
    assert.equal(removed, 4);
    assert.equal(text, "");
  });

  test("spacing is tidied and line breaks survive", () => {
    assert.equal(stripContact("one   two\r\n\r\n\r\n\r\nthree\tfour").text, "one two\n\nthree four");
  });
});

describe("what may be sent", () => {
  test("too short is said before anything is sent", () => {
    assert.equal(describeProblem("I am a cashier."), "too_short");
    assert.equal(describeProblem(TEXT), null);
  });

  test("text that is not in Latin letters is turned away, a few foreign words are not", () => {
    assert.equal(isMostlyLatin("عملت محاسبا في دبي لمدة خمس سنوات في شركة تجارية"), false);
    assert.equal(describeProblem("عملت محاسبا في دبي لمدة خمس سنوات في شركة تجارية كبيرة جدا هناك"), "not_english");
    assert.equal(isMostlyLatin(`${TEXT} (محاسب)`), true);
  });
});

describe("parseDescribeRequest", () => {
  test("a body that is not a description is refused", () => {
    for (const body of [null, undefined, "text", 5, [], {}, { text: 5 }, { text: null }]) {
      assert.equal(parseDescribeRequest(body), null);
    }
  });

  test("the server cleans the text again, whoever sent it", () => {
    const req = parseDescribeRequest({ text: `${TEXT} sana.k@example.com 0501234567 https://example.com/cv` });
    assert.ok(req && typeof req === "object");
    assert.doesNotMatch(req.text, /@|0501234567|https?:/);
    assert.deepEqual(Object.keys(req), ["text"], "nothing but the text goes on to the model");
  });

  test("the text is clipped to the cap before anything else", () => {
    const req = parseDescribeRequest({ text: "worked as a cashier in a shop ".repeat(400) });
    assert.ok(req && typeof req === "object");
    assert.ok(req.text.length <= DESCRIBE_LIMITS.maxChars);
  });

  test("too short and not English come back as reasons, not as requests", () => {
    assert.equal(parseDescribeRequest({ text: "cashier" }), "too_short");
    assert.equal(
      parseDescribeRequest({ text: "عملت محاسبا في دبي لمدة خمس سنوات في شركة تجارية كبيرة جدا هناك" }),
      "not_english",
    );
  });
});

describe("the sentence above the button", () => {
  test("says the text is sent, what is removed first, and that it is not stored", () => {
    assert.match(DESCRIBE_DISCLOSURE, /what you type here is sent securely to our AI provider/);
    assert.match(DESCRIBE_DISCLOSURE, /Email addresses, phone numbers and links are removed in your browser first/);
    assert.match(DESCRIBE_DISCLOSURE, /Not stored by MakeMyCV/);
  });
});
