import { test, describe } from "node:test";
import { strict as assert } from "node:assert";

import fs from "node:fs";
import path from "node:path";

import {
  RATING_LIMITS,
  RATING_SURFACES,
  RATING_TAGS,
  chipsFor,
  countLiked,
  parseRatingFollowUp,
  parseRatingSubmit,
  parseRatingTags,
  tagsForStars,
} from "./rating";
import { parseSubscribe, CONSENT_TEXT_VERSION } from "./subscribe";

describe("parseRatingSubmit", () => {
  test("accepts 1–5 on a known surface, rejects everything else", () => {
    assert.deepEqual(parseRatingSubmit({ stars: 5, surface: "post_export" }), { stars: 5, surface: "post_export" });
    assert.deepEqual(parseRatingSubmit({ stars: "3", surface: "post_checker" }), { stars: 3, surface: "post_checker" });
    assert.equal(parseRatingSubmit({ stars: 0, surface: "post_export" }), null);
    assert.equal(parseRatingSubmit({ stars: 6, surface: "post_export" }), null);
    assert.equal(parseRatingSubmit({ stars: 4.5, surface: "post_export" }), null);
    assert.equal(parseRatingSubmit({ stars: 4, surface: "homepage" }), null);
    assert.equal(parseRatingSubmit(null), null);
  });
});

describe("parseRatingFollowUp", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  const token = "abcdefghijklmnopqrstuvwx";
  test("clips the line and name, requires id + token and something to save", () => {
    const q = parseRatingFollowUp({ id, token, quote: " a ".repeat(300), quoteConsent: true, displayName: "Sara", displayRole: "Nurse" });
    assert.ok(q);
    assert.equal(q.quote.length <= RATING_LIMITS.quote, true);
    assert.equal(q.quoteConsent, true);
    assert.equal(q.displayName, "Sara");
    assert.equal(q.tags, null);
    assert.equal(parseRatingFollowUp({ id, token, quote: "" }), null);
    assert.equal(parseRatingFollowUp({ id, token }), null);
    assert.equal(parseRatingFollowUp({ id: "nope", token, quote: "x" }), null);
    assert.equal(parseRatingFollowUp({ id, token: "short", quote: "x" }), null);
  });
  test("consent is only true when literally true", () => {
    assert.equal(parseRatingFollowUp({ id, token, quote: "x", quoteConsent: "yes" })?.quoteConsent, false);
  });
  test("reasons alone are enough, and an empty list is a real answer", () => {
    assert.deepEqual(parseRatingFollowUp({ id, token, tags: ["like_easy", "like_free"] })?.tags, ["like_easy", "like_free"]);
    // un-tapping everything must be storable
    assert.deepEqual(parseRatingFollowUp({ id, token, tags: [] })?.tags, []);
    // not a list: treated as not sent
    assert.equal(parseRatingFollowUp({ id, token, tags: "like_easy" }), null);
  });
});

describe("rating reasons", () => {
  test("only known ids are kept, each once, at most the limit", () => {
    assert.deepEqual(parseRatingTags(["like_easy", "like_easy", "nope", 7, null, "fix_slow"]), ["like_easy", "fix_slow"]);
    assert.equal(parseRatingTags(Object.keys(RATING_TAGS))?.length, RATING_LIMITS.tags);
    assert.equal(parseRatingTags(undefined), null);
    // an object key that is not a reason must not pass as one
    assert.deepEqual(parseRatingTags(["toString", "constructor", "__proto__"]), []);
  });
  test("a reason is kept only on the side its score belongs to", () => {
    assert.deepEqual(tagsForStars(["like_easy", "fix_slow"], 5), ["like_easy"]);
    assert.deepEqual(tagsForStars(["like_easy", "fix_slow"], 4), ["like_easy"]);
    assert.deepEqual(tagsForStars(["like_easy", "fix_slow"], 3), ["fix_slow"]);
    assert.deepEqual(tagsForStars(["like_easy", "fix_slow"], 1), ["fix_slow"]);
  });
  test("every screen offers chips for both sides, all of them known and on the right side", () => {
    for (const surface of RATING_SURFACES) {
      for (const stars of [1, 2, 3, 4, 5]) {
        const chips = chipsFor(surface, stars);
        assert.ok(chips.length >= 3 && chips.length <= 6, `${surface} ${stars}`);
        for (const c of chips) {
          assert.equal(c.label, RATING_TAGS[c.id]);
          assert.ok(c.id.startsWith(stars >= 4 ? "like_" : "fix_"), `${surface} ${stars} ${c.id}`);
        }
      }
    }
  });
  test("every id says which side it is on", () => {
    for (const id of Object.keys(RATING_TAGS)) assert.match(id, /^(like|fix)_[a-z]+$/);
  });
});

describe("countLiked", () => {
  test("counts reasons from happy ratings only, most common first", () => {
    const { liked, from } = countLiked([
      { stars: 5, tags: ["like_easy", "like_free"] },
      { stars: 4, tags: ["like_easy"] },
      { stars: 5, tags: [] },
      { stars: 5 },
      { stars: 5, tags: null },
      // a low score and a wrong-side id count for nothing
      { stars: 2, tags: ["like_easy", "fix_slow"] },
      { stars: 5, tags: ["fix_slow", "made_up"] },
    ]);
    assert.equal(from, 2);
    assert.deepEqual(liked, [
      { id: "like_easy", label: "Easy to use", count: 2 },
      { id: "like_free", label: "It's free", count: 1 },
    ]);
  });
  test("no reasons yet is an empty list, not an error", () => {
    assert.deepEqual(countLiked([{ stars: 5 }, { stars: 1 }]), { liked: [], from: 0 });
  });
});

describe("the rating routes (source contract)", () => {
  const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8");
  test("a typed line spends the token, reasons do not", () => {
    const route = read("app", "api", "rating", "route.ts");
    assert.match(route, /if \(req\.quote\) \{[\s\S]*?patch\.edit_token_hash = null;/);
    assert.match(route, /patch\.tags = tagsForStars\(req\.tags, row\.stars\)/);
    // only a happy rating can be marked quotable
    assert.match(route, /const quotable = req\.quoteConsent && row\.stars >= 4;/);
  });
  test("a typed line is still saved by a database without the reasons column", () => {
    const route = read("app", "api", "rating", "route.ts");
    assert.match(route, /catch \(err\) \{[\s\S]*?delete rest\.tags;[\s\S]*?sbPatch\("ratings", `id=eq\.\$\{req\.id\}`, rest, "id"\)/);
  });
  test("the summary survives a database without the reasons column", () => {
    const route = read("app", "api", "ratings", "summary", "route.ts");
    assert.match(route, /select=stars,tags/);
    assert.match(route, /catch[\s\S]*?"select=stars&order/);
  });
});

describe("parseSubscribe", () => {
  test("normalises the address and defaults the source", () => {
    assert.deepEqual(parseSubscribe({ email: "  Sara@Example.COM " }), { email: "sara@example.com", source: "blog" });
    assert.deepEqual(parseSubscribe({ email: "a@b.co", source: "post_export" }), { email: "a@b.co", source: "post_export" });
    assert.equal(parseSubscribe({ email: "not an email" }), null);
    assert.equal(parseSubscribe({ email: "a@b" }), null);
    assert.equal(parseSubscribe({}), null);
  });
  test("consent text is versioned", () => {
    assert.match(CONSENT_TEXT_VERSION, /^\d{4}-\d{2}-\d{2}$/);
  });
});
