import { createHash, timingSafeEqual } from "node:crypto";
import { KARAK_CREDITS_ON } from "@/lib/config/karakCredits";
import { json, notFound } from "@/lib/server/accountHttp";
import { logCreditsError, runPaymentCheck } from "@/lib/server/creditsHttp";
import { supabaseConfigured } from "@/lib/server/supabase";

/**
 * The daily payment check (lib/server/paymentCheck.ts), called by the host
 * once a day at 04:00 UTC, 08:00 in Dubai (vercel.json). The host sends
 * CRON_SECRET as a Bearer token; without it, or with no secret set, this is a
 * 404 like any address that does not exist.
 *
 * A run that is not whole (the check failed, or its email did not go out)
 * answers 500, so the host's list of runs shows it as failed. The host does
 * not try again: the next day's run takes everything this one missed.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function GET(request: Request) {
  if (!KARAK_CREDITS_ON) return notFound();
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16) return notFound();
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) return notFound();
  if (!supabaseConfigured()) return json({ error: "unavailable" }, 503);
  try {
    const { ran, mailed, problems } = await runPaymentCheck();
    if (!ran) return json({ ran: false });
    // The number only: what the problems are goes to the owner's inbox.
    return json({ ran, mailed, problems: problems.length }, mailed ? 200 : 500);
  } catch {
    logCreditsError("api/cron/payments", "check_failed");
    return json({ error: "server_error" }, 500);
  }
}
