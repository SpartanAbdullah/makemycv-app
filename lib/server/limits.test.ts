import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { BURST_MESSAGE, burstWait } from "./burstWait";
import { checkRateLimit, type RateLimitWindows } from "./rateLimit";
import { spendCapResponse, takePackCall } from "./spendGuard";

const read = (...p: string[]) => fs.readFileSync(path.join(process.cwd(), ...p), "utf8").replace(/\r\n/g, "\n");
const says = (success: boolean) => ({ limit: async () => ({ success, reset: Date.now() + 30_000 }) });
const windows = (burst: boolean, daily: boolean) => ({ burst: says(burst), daily: says(daily) }) as unknown as RateLimitWindows;

describe("which limit refused (Karak Credits, 22 Dec 2026)", () => {
  test("seconds apart and the day's allowance are told apart", async () => {
    assert.deepEqual(await checkRateLimit("203.0.113.7", windows(true, true)), { allowed: true });
    const burst = await checkRateLimit("203.0.113.7", windows(false, true));
    const daily = await checkRateLimit("203.0.113.7", windows(true, false));
    assert.deepEqual([burst.allowed, burst.window, daily.allowed, daily.window], [false, "burst", false, "daily"]);
  });
  test("NOBODY IS OFFERED TO PAY FOR A WAIT OF A MINUTE: the answer says wait, sells nothing, and the pages do not open the offer", async () => {
    const res = burstWait(12.2);
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual([res.status, res.headers.get("Retry-After"), body], [429, "13", { error: "rate_limited", wait: true, message: BURST_MESSAGE, retryAfter: 13 }]);
    assert.doesNotMatch(BURST_MESSAGE, /credit|pay|free|used/i);
    for (const route of ["cover-letter", "linkedin-message", "tailor", "fix-rewrite"]) {
      const src = read("app", "api", route, "route.ts");
      assert.match(src, /if \(!throttle\.allowed && KARAK_CREDITS_ON && throttle\.window === "burst"\) return burstWait\(/, `${route}: with the switch off the answer is what it was`);
    }
    for (const hook of ["useCoverLetter", "useLinkedinMessage"]) {
      const src = read("hooks", `${hook}.ts`);
      const wait = src.indexOf("res.status === 429 && data?.wait");
      assert.ok(wait > 0 && wait < src.indexOf('code: "RATE_LIMITED",\n          message'), hook);
      assert.match(src.slice(wait, wait + 160), /code: "OTHER"/, hook);
    }
    assert.match(read("hooks", "useFixRewrite.ts"), /res\.status === 429 && data\?\.wait && data\.message\) return \{ kind: "error"/);
  });
});

describe("the daily ceiling on tailorings", () => {
  test("paid ones have a budget of their own, so a busy day of free ones cannot refuse a buyer", async () => {
    // No store here: the per-instance buckets answer, and they are two.
    const warn = console.warn;
    console.warn = () => {};
    try {
      let free = 0;
      while ((await takePackCall(false)).allowed) free += 1;
      assert.ok(free > 0 && free < 100);
      assert.equal((await takePackCall(true)).allowed, true);
    } finally {
      console.warn = warn;
    }
    const src = read("lib", "server", "spendGuard.ts");
    assert.ok(src.includes('aiGuard:${paid ? "packPaid" : "pack"}:') && src.includes("AI_PACK_PAID_DAILY_CAP"));
  });
  test("a buyer who meets the ceiling is told nothing was charged, and not that a free tool is busy", async () => {
    const error = console.error;
    console.error = () => {};
    try {
      const paid = (await spendCapResponse(60, true).json()) as { error: string };
      const free = (await spendCapResponse(60).json()) as { error: string };
      assert.match(paid.error, /Nothing was charged/);
      assert.doesNotMatch(paid.error, /free|Ko-fi/i);
      assert.match(free.error, /^Our free AI tools are in unusually high demand/);
      assert.doesNotMatch(JSON.stringify(free), /tip|Ko-fi|support/i, "no tip is asked for at a limit");
    } finally {
      console.error = error;
    }
  });
});
