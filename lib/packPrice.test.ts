import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PACK_PRICES } from "./config/packPricing";
import {
  PACK_COUNT_KEY,
  PACK_PRICE_KEY,
  countPackShown,
  packPriceLabel,
  packPriceStage,
  parsePackCount,
  parsePackPriceAnswer,
  readPackCount,
  readPackPriceRaw,
  serializePackCount,
  serializePackPriceAnswer,
  stageAfterChoice,
  storePackPriceAnswer,
  type PackPriceChoice,
} from "./packPrice";

const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), "utf8");

function installStorage(refuse = false): Map<string, string> {
  const map = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (refuse) throw new Error("QuotaExceededError");
      map.set(k, String(v));
    },
    removeItem: (k: string) => void map.delete(k),
  };
  return map;
}

afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe("the price list", () => {
  test("is the two bundles agreed for the test, in one place", () => {
    assert.deepEqual(PACK_PRICES, [
      { id: "three", packs: 3, aed: 19 },
      { id: "ten", packs: 10, aed: 49 },
    ]);
  });

  test("a button's words are built from it", () => {
    assert.deepEqual(PACK_PRICES.map(packPriceLabel), ["3 packs · AED 19", "10 packs · AED 49"]);
    assert.equal(packPriceLabel({ packs: 1, aed: 7 }), "1 pack · AED 7");
  });
});

describe("the plan count", () => {
  test("round-trips through storage", () => {
    assert.equal(parsePackCount(serializePackCount(0)), 0);
    assert.equal(parsePackCount(serializePackCount(3)), 3);
  });

  test("an unreadable record is discarded, not guessed", () => {
    for (const raw of [null, "", "not json", "2", "null", '{"count":2}', '{"v":2,"count":2}', '{"v":1,"count":-1}', '{"v":1,"count":1.5}', '{"v":1,"count":"2"}']) {
      assert.equal(parsePackCount(raw), 0, String(raw));
    }
  });

  test("each plan shown adds one", () => {
    const map = installStorage();
    assert.equal(readPackCount(), 0);
    assert.equal(countPackShown(), 1);
    assert.equal(countPackShown(), 2);
    assert.equal(readPackCount(), 2);
    assert.equal(map.get(PACK_COUNT_KEY), '{"v":1,"count":2}');
  });

  test("blocked or missing storage never throws", () => {
    assert.equal(readPackCount(), 0);
    assert.doesNotThrow(() => countPackShown());
    installStorage(true);
    assert.doesNotThrow(() => countPackShown());
    assert.equal(readPackCount(), 0);
  });
});

describe("the answer", () => {
  const CHOICES: PackPriceChoice[] = ["three", "ten", "none"];

  test("each of the three answers survives a round trip", () => {
    for (const choice of CHOICES) {
      assert.equal(parsePackPriceAnswer(serializePackPriceAnswer(choice)), choice);
    }
  });

  test("anything that is not our record reads as never answered", () => {
    for (const raw of [null, "", "not json", "null", '"three"', '{"choice":"three"}', '{"v":2,"choice":"three"}', '{"v":1,"choice":"twenty"}', '{"v":1,"choice":3}', '{"v":1}']) {
      assert.equal(parsePackPriceAnswer(raw), null, String(raw));
    }
  });

  test("is stored under its own key and read back as text", () => {
    const map = installStorage();
    assert.equal(readPackPriceRaw(), "");
    storePackPriceAnswer("ten");
    assert.equal(map.get(PACK_PRICE_KEY), '{"v":1,"choice":"ten"}');
    assert.equal(parsePackPriceAnswer(readPackPriceRaw()), "ten");
  });

  test("blocked or missing storage never throws", () => {
    assert.doesNotThrow(() => storePackPriceAnswer("none"));
    assert.equal(readPackPriceRaw(), "");
    installStorage(true);
    assert.doesNotThrow(() => storePackPriceAnswer("none"));
  });
});

describe("when the question is asked", () => {
  const base = { on: true, count: 1, answered: false, thanking: false };

  test("the first pack is never interrupted", () => {
    assert.equal(packPriceStage({ ...base, count: 0 }), "offer");
  });

  test("a browser that has been shown a plan and has not answered is asked", () => {
    assert.equal(packPriceStage(base), "ask");
    assert.equal(packPriceStage({ ...base, count: 7 }), "ask");
  });

  test("a browser that answered is never asked again", () => {
    assert.equal(packPriceStage({ ...base, answered: true }), "offer");
    assert.equal(packPriceStage({ ...base, count: 30, answered: true }), "offer");
  });

  test("right after an answer the offer is back, with the thanks", () => {
    assert.equal(packPriceStage({ ...base, answered: true, thanking: true }), "thanks");
  });

  test("with the test off nothing is ever asked, whatever is stored", () => {
    for (const count of [0, 1, 50]) {
      for (const answered of [false, true]) {
        for (const thanking of [false, true]) {
          assert.equal(packPriceStage({ on: false, count, answered, thanking }), "offer");
        }
      }
    }
  });
});

describe("after an answer", () => {
  test("any of the three answers moves the question on to the thanks", () => {
    for (const choice of ["three", "ten", "none"]) {
      assert.equal(stageAfterChoice("ask", choice), "thanks");
    }
  });

  test("an answer given to anything but the question is ignored", () => {
    assert.equal(stageAfterChoice("offer", "three"), null);
    assert.equal(stageAfterChoice("thanks", "ten"), null);
  });

  test("something that is not one of the choices is ignored", () => {
    for (const choice of ["", "twenty", "would_buy", null, undefined, 3]) {
      assert.equal(stageAfterChoice("ask", choice), null, String(choice));
    }
  });
});

// The question asks about something that is not for sale. These guards keep
// it honest: it must say so, it must show the agreed figures and no others,
// and it must not be able to take a payment, a contact detail or a click to
// anywhere.
describe("the question stays an honest question (source contract)", () => {
  const prompt = read("components", "jdmatch", "PackPricePrompt.tsx");
  const hook = read("hooks", "usePackPrice.ts");

  test("it says the credits are not on sale and that nothing is charged", () => {
    assert.match(prompt, /not on\s+sale/i);
    assert.match(prompt, /nothing is charged/);
    assert.match(prompt, /packs stay free for now/i);
    assert.match(prompt, /Your first pack was free/);
    assert.match(prompt, /Thanks, that helps us decide\. Packs stay free for now\./);
  });

  test("the figures come from the price list, never from the component", () => {
    assert.match(prompt, /import \{ PACK_PRICES \} from "..\/..\/lib\/config\/packPricing"/);
    assert.match(prompt, /PACK_PRICES\.map\(/);
    assert.match(prompt, /\{packPriceLabel\(price\)\}/);
    for (const { packs, aed } of PACK_PRICES) {
      assert.doesNotMatch(prompt, new RegExp(`\\b${aed}\\b`), `AED ${aed} is typed into the component`);
      assert.doesNotMatch(prompt, new RegExp(`\\b${packs} packs?\\b`), `"${packs} packs" is typed into the component`);
    }
    assert.doesNotMatch(prompt, /AED\s*\d/);
    // …and nowhere else in the page's code either.
    for (const file of [
      ["components", "jdmatch", "ApplicationPack.tsx"],
      ["components", "jdmatch", "JdMatchPanel.tsx"],
      ["hooks", "usePackPrice.ts"],
    ]) {
      assert.doesNotMatch(read(...file), /AED\s*\d/, `${file.join("/")} types a price`);
    }
  });

  test("no link, no form, no field and no network call", () => {
    assert.doesNotMatch(prompt, /<a\s|<Link\s|href=|window\.location|router\./);
    assert.doesNotMatch(prompt, /<input|<form|<textarea|<select|fetch\(/);
    assert.doesNotMatch(hook, /fetch\(|href=|window\.location/);
  });

  test("three answers, and each is counted as an enum", () => {
    assert.match(hook, /track\("pack_price_choice", \{ outcome: choice \}\)/);
    assert.match(prompt, /trackOncePerSession\("mmcv_pp_view", "pack_price_view"\)/);
    assert.match(prompt, /onChoice\(price\.id\)/);
    assert.match(prompt, /onChoice\("none"\)/);
    assert.match(prompt, /threshold: 0\.5/);
    assert.match(read("lib", "analytics.ts"), /"outcome"/);
  });

  test("off unless NEXT_PUBLIC_PACK_PRICE_TEST is exactly 1, and only with the pack on", () => {
    assert.match(
      read("lib", "config", "packPriceTest.ts"),
      /export const PACK_PRICE_TEST_ON = process\.env\.NEXT_PUBLIC_PACK_PRICE_TEST === "1";/,
    );
    assert.match(hook, /const ON = PACK_PRICE_TEST_ON && APPLICATION_PACK_ON && !PACK_PRICE_RETIRED;/);
    // Retired with the MakeMyCV Pro campaign: /pro states other packs and prices.
    assert.match(read("lib", "config", "packPriceTest.ts"), /export const PACK_PRICE_RETIRED: boolean = true;/);
    // With the test off, neither record is read for gating.
    assert.match(hook, /useClientValue\(ON \? readPackCount : zero, 0\)/);
    assert.match(hook, /useClientValue\(ON \? readPackPriceRaw : nothing, SSR_PENDING\)/);
  });

  test("the question stands in place of the offer, so no request can be made before an answer", () => {
    const pack = read("components", "jdmatch", "ApplicationPack.tsx");
    // The idle card returns the question before it ever renders its button.
    const idle = pack.slice(pack.lastIndexOf("if (props.priceQuestion)"));
    assert.ok(idle.indexOf("return (") < idle.indexOf("onClick={props.onStart}"));
    assert.equal((pack.match(/props\.priceQuestion/g) ?? []).length, 2);
    const panel = read("components", "jdmatch", "JdMatchPanel.tsx");
    assert.match(panel, /priceQuestion=\{\s*packPrice\.stage === "ask" \? <PackPriceQuestion onChoice=\{packPrice\.choose\} \/> : null\s*\}/);
  });
});
